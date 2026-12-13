import { loadEnvConfig } from "@next/env";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
async function main() {
  loadEnvConfig(process.cwd());
  if (process.env.JOURNAL_LOCAL_MODE !== "true") throw new Error("Use the isolated local journal profile.");
  const { db } = await import("../lib/db");
  const { submissionsRouter } = await import("../server/routers/submissions");
  const { localStorageHandler } = await import("../lib/local-storage");
  const { processPendingEmails } = await import("../lib/email");
  const folder = path.join(process.cwd(), ".local-data/demo");
  try {
    const saved = JSON.parse(await readFile(path.join(folder, "submission.json"), "utf8").catch(() => "null"));
    if (saved && await db.submission.findUnique({ where: { id: saved.submissionId } })) {
      console.log(JSON.stringify({ submissionId: saved.submissionId, reused: true })); return;
    }
    const author = await db.user.findUniqueOrThrow({ where: { email: "author@example.invalid" } });
    const cluster = await db.researchCluster.findUniqueOrThrow({ where: { slug: "ai-ml" } });
    const caller = submissionsRouter.createCaller({ db, session: { user: { id: author.id, role: "AUTHOR", name: author.name, email: author.email }, expires: "2099-01-01" } });
    const created = await caller.create({ title: "Citation AI integration example using a public source passage", abstract: "This local integration example exercises manuscript upload, source passage selection, scientific citation verification, model explanations and saved editorial reports using public research data.", keywords: ["citation verification", "trustworthy AI", "evidence retrieval"], articleType: "RESEARCH_ARTICLE", clusterId: cluster.id,
      authors: [{ name: author.name, email: author.email, affiliation: "Local integration example", isCorresponding: true, order: 1 }] });
    const bytes = await readFile(path.join(folder, "manuscript.pdf"));
    const upload = await localStorageHandler(new Request(created.uploadUrl, { method: "PUT", headers: { "Content-Type": "application/pdf" }, body: new Uint8Array(bytes) }));
    if (!upload.ok) throw new Error("Local manuscript upload failed.");
    await caller.confirmUpload({ submissionId: created.submissionId });
    await caller.submit({ submissionId: created.submissionId });
    const submission = await db.submission.findUniqueOrThrow({ where: { id: created.submissionId } });
    if (submission.status !== "SUBMITTED" || !submission.manuscriptUrl?.includes("/versions/")) throw new Error("Submission confirmation failed.");
    await writeFile(path.join(folder, "submission.json"), JSON.stringify({ submissionId: submission.id, manuscriptKey: submission.manuscriptUrl }, null, 2));
    await processPendingEmails();
    console.log(JSON.stringify({ submissionId: submission.id, upload: "passed", immutableManuscript: true, status: submission.status, localMail: "captured" }));
  } finally { await db.$disconnect(); }
}
main().catch(() => { console.error("Local journal workflow validation failed."); process.exitCode = 1; });
