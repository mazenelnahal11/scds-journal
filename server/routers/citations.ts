import { Prisma, type PrismaClient } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { createTRPCRouter, editorProcedure } from "../trpc";
import { assertEditorAccess, type Actor } from "@/lib/permissions";
import { citationInput, summarizeCitationChecks, type CitationInput, type CitationResult } from "@/lib/citation-contract";
import { assessCitation, citationJob, citationServiceHealth, enqueueCitation, extractCitationPdf, retrieveCitationPassages, citationModel, citationRequestHash, citationServiceConfigured, validateCitationResponse, validateStoredCitationResponse } from "@/lib/citation-ai";
import { checkRateLimit } from "@/lib/rate-limit";
import { readManuscriptForAI } from "@/lib/storage";
import { citationMode } from "@/lib/citation-mode";

const liveEditorProcedure = editorProcedure.use(({ next }) => {
  if (citationMode() !== "live") throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Citation auditing is presented as a research concept. Explore the proposed workflow at /research." });
  return next();
});

type EditorContext = { db: PrismaClient; session: { user: Actor } };
async function currentManuscript(ctx: EditorContext, input: Pick<CitationInput, "submissionId" | "manuscriptKey">) {
  const submission = await ctx.db.submission.findUnique({ where: { id: input.submissionId } });
  if (!submission || submission.deletedAt) throw new TRPCError({ code: "NOT_FOUND" });
  await assertEditorAccess(ctx.db, ctx.session.user, submission);
  if (!submission.manuscriptUrl || submission.status === "DRAFT") throw new TRPCError({ code: "BAD_REQUEST", message: "A submitted manuscript is required." });
  if (submission.manuscriptUrl !== input.manuscriptKey) throw new TRPCError({ code: "CONFLICT", message: "Reload the current manuscript version before checking citations." });
  return submission;
}
async function saveCheck(ctx: EditorContext, input: CitationInput, requestHash: string, result: CitationResult) {
  try {
    const row = await ctx.db.$transaction(async (tx) => {
      const current = await tx.submission.findUnique({ where: { id: input.submissionId } });
      if (!current || current.deletedAt || current.manuscriptUrl !== input.manuscriptKey) throw new TRPCError({ code: "CONFLICT", message: "The manuscript changed during the check. Reopen its current version." });
      await assertEditorAccess(tx, ctx.session.user, current);
      return tx.citationCheck.create({ data: {
        submissionId: input.submissionId, manuscriptKey: input.manuscriptKey, requestHash,
        claimText: input.claim, sourceTitle: input.sourceTitle, sourceUrl: input.sourceUrl || null,
        evidenceText: input.evidence, resultJson: JSON.stringify(result), modelId: result.model_id, createdById: ctx.session.user.id,
      } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return { id: row.id, reused: false };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const duplicate = await ctx.db.citationCheck.findUnique({ where: { requestHash } });
      if (duplicate) return { id: duplicate.id, reused: true };
    }
    throw error;
  }
}
const queuedInput = citationInput.extend({ jobId: z.string().regex(/^[a-f0-9]{64}$/) });
const manuscriptInput = z.object({ submissionId: z.string().min(1), manuscriptKey: z.string().min(1).max(1000) });
function documentRateLimit(userId: string) {
  if (checkRateLimit("citation_documents", userId, { maxRequests: 10, windowMs: 60000 }).limited) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Please wait before processing more documents." });
}

export const citationsRouter = createTRPCRouter({
  extractPdf: liveEditorProcedure.input(manuscriptInput.extend({ pdfBase64: z.string().min(8).max(7000000), claim: z.string().min(10).max(2000).optional() })).mutation(async ({ ctx, input }) => {
    await currentManuscript(ctx, input); documentRateLimit(ctx.session.user.id);
    try {
      const result = await extractCitationPdf(input.pdfBase64, input.claim);
      await currentManuscript(ctx, input); return result;
    } catch (error) {
      if (error instanceof TRPCError) throw error;
      throw new TRPCError({ code: "BAD_REQUEST", message: "Use an unencrypted text PDF of up to 5 MB and 100 pages, and check the AI service connection." });
    }
  }),
  extractManuscript: liveEditorProcedure.input(manuscriptInput).mutation(async ({ ctx, input }) => {
    const submission = await currentManuscript(ctx, input); documentRateLimit(ctx.session.user.id);
    try {
      const bytes = await readManuscriptForAI(submission.manuscriptUrl!);
      const result = await extractCitationPdf(Buffer.from(bytes).toString("base64"));
      await currentManuscript(ctx, input); return result;
    } catch (error) {
      if (error instanceof TRPCError) throw error;
      throw new TRPCError({ code: "BAD_REQUEST", message: "The manuscript PDF could not be processed. Check storage and AI-service access, or upload a text PDF of up to 5 MB." });
    }
  }),
  retrievePassages: liveEditorProcedure.input(manuscriptInput.extend({ text: z.string().min(50).max(60000), claim: z.string().min(10).max(2000) })).mutation(async ({ ctx, input }) => {
    await currentManuscript(ctx, input); documentRateLimit(ctx.session.user.id);
    try { return await retrieveCitationPassages(input.text, input.claim); }
    catch { throw new TRPCError({ code: "BAD_GATEWAY", message: "Source-passage retrieval could not complete. Check the AI service connection." }); }
  }),
  serviceStatus: editorProcedure.input(z.object({ submissionId: z.string().min(1) })).query(async ({ ctx, input }) => {
    const submission = await ctx.db.submission.findUnique({ where: { id: input.submissionId } });
    if (!submission || submission.deletedAt) throw new TRPCError({ code: "NOT_FOUND" });
    await assertEditorAccess(ctx.db, ctx.session.user, submission);
    return citationServiceHealth();
  }),
  start: liveEditorProcedure.input(citationInput).mutation(async ({ ctx, input }) => {
    await currentManuscript(ctx, input);
    if (!citationServiceConfigured()) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Configure the citation service connection." });
    const requestHash = citationRequestHash(input, input.manuscriptKey);
    const cached = await ctx.db.citationCheck.findUnique({ where: { requestHash } });
    if (cached) return { savedId: cached.id, jobId: null };
    if (checkRateLimit("citation_checks", ctx.session.user.id, { maxRequests: 20, windowMs: 5 * 60 * 1000 }).limited) throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Please wait before adding more citation checks." });
    try { return { savedId: null, jobId: (await enqueueCitation(input, requestHash)).job_id }; }
    catch { throw new TRPCError({ code: "BAD_GATEWAY", message: "The citation queue is unavailable. Check the model-service connection and try again." }); }
  }),
  jobStatus: liveEditorProcedure.input(queuedInput).mutation(async ({ ctx, input }) => {
    const check = citationInput.parse(input); await currentManuscript(ctx, check);
    try {
      const job = await citationJob(input.jobId, citationRequestHash(check, check.manuscriptKey));
      return { state: job.state, queuePosition: job.queue_position, error: job.error };
    } catch { throw new TRPCError({ code: "BAD_GATEWAY", message: "The check status is temporarily unavailable. Retry to reconnect." }); }
  }),
  finish: liveEditorProcedure.input(queuedInput).mutation(async ({ ctx, input }) => {
    const check = citationInput.parse(input); await currentManuscript(ctx, check);
    const requestHash = citationRequestHash(check, check.manuscriptKey);
    const cached = await ctx.db.citationCheck.findUnique({ where: { requestHash } });
    if (cached) return { id: cached.id, reused: true };
    let result;
    try {
      const job = await citationJob(input.jobId, requestHash);
      if (job.state !== "complete") throw new Error("The check is still processing.");
      result = validateCitationResponse(job.result, requestHash, check.evidence);
      if (result.schema_version !== "2" || (check.explain && result.explanation.method === "not_requested")) throw new Error("Incomplete assessment.");
      if (check.sourceDocumentSha256) result.input_provenance = { document_sha256: check.sourceDocumentSha256, source: "editor_uploaded_pdf" };
    } catch { throw new TRPCError({ code: "BAD_GATEWAY", message: "A complete, verified model result is required before saving this check." }); }
    return saveCheck(ctx, check, requestHash, result);
  }),
  list: editorProcedure.input(z.object({ submissionId: z.string().min(1) })).query(async ({ ctx, input }) => {
    const submission = await ctx.db.submission.findUnique({ where: { id: input.submissionId } });
    if (!submission || submission.deletedAt) throw new TRPCError({ code: "NOT_FOUND" });
    await assertEditorAccess(ctx.db, ctx.session.user, submission);
    const enabled = citationServiceConfigured();
    // Leave the existing journal usable before this optional feature's migration/configuration.
    if (!enabled || !submission.manuscriptUrl) return { enabled, checks: [], unreadableCount: 0, summary: summarizeCitationChecks([], citationModel.confidence_threshold) };
    const stored = await ctx.db.citationCheck.findMany({
      where: { submissionId: submission.id, manuscriptKey: submission.manuscriptUrl }, orderBy: { createdAt: "desc" }, take: 100,
    });
    const seen = new Set<string>(); let unreadableCount = 0;
    const checks = stored.flatMap((row) => {
      try {
        const result = validateStoredCitationResponse(JSON.parse(row.resultJson), row.evidenceText);
        const pair = JSON.stringify([row.claimText, row.evidenceText, row.sourceTitle, row.sourceUrl]);
        if (seen.has(pair)) return [];
        seen.add(pair);
        return [{ ...row, result }];
      }
      catch { unreadableCount++; return []; }
    });
    return { enabled, checks, unreadableCount, summary: summarizeCitationChecks(checks.map((row) => row.result), citationModel.confidence_threshold) };
  }),

  check: liveEditorProcedure.input(citationInput).mutation(async ({ ctx, input }) => {
    const submission = await ctx.db.submission.findUnique({ where: { id: input.submissionId } });
    if (!submission || submission.deletedAt) throw new TRPCError({ code: "NOT_FOUND" });
    await assertEditorAccess(ctx.db, ctx.session.user, submission);
    if (!submission.manuscriptUrl || submission.status === "DRAFT") throw new TRPCError({ code: "BAD_REQUEST", message: "A submitted manuscript is required." });
    if (input.manuscriptKey !== submission.manuscriptUrl) throw new TRPCError({ code: "CONFLICT", message: "The manuscript changed. Reload its current version before checking a claim." });
    if (!citationServiceConfigured()) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Citation checks have not been configured." });
    const manuscriptKey = submission.manuscriptUrl;
    const requestHash = citationRequestHash(input, manuscriptKey);
    const cached = await ctx.db.citationCheck.findUnique({ where: { requestHash } });
    if (cached) return { id: cached.id, reused: true };
    if (checkRateLimit("citation_checks", ctx.session.user.id, { maxRequests: 20, windowMs: 5 * 60 * 1000 }).limited) {
      throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Please wait before checking more citations." });
    }
    let result;
    try { result = await assessCitation(input, requestHash); }
    catch { throw new TRPCError({ code: "BAD_GATEWAY", message: "The citation service could not complete this check. Nothing was recorded; try again after checking the source text or service." }); }
    try {
      const row = await ctx.db.$transaction(async (tx) => {
        const current = await tx.submission.findUnique({ where: { id: submission.id } });
        if (!current || current.deletedAt || current.manuscriptUrl !== manuscriptKey) throw new TRPCError({ code: "CONFLICT", message: "The manuscript changed during the check. Reopen the current version and try again." });
        await assertEditorAccess(tx, ctx.session.user, current);
        return tx.citationCheck.create({ data: {
          submissionId: submission.id, manuscriptKey, requestHash, claimText: input.claim,
          sourceTitle: input.sourceTitle, sourceUrl: input.sourceUrl || null, evidenceText: input.evidence,
          resultJson: JSON.stringify(result), modelId: result.model_id, createdById: ctx.session.user.id,
        } });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      return { id: row.id, reused: false };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const duplicate = await ctx.db.citationCheck.findUnique({ where: { requestHash } });
        if (duplicate) return { id: duplicate.id, reused: true };
      }
      throw error;
    }
  }),
});
