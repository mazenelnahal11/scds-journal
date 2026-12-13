import type { PrismaClient } from "@prisma/client";
import { TRPCError } from "@trpc/server";

export type Actor = { id: string; role: string; email?: string };
export type Manuscript = {
  id: string;
  submittedById: string;
  clusterId: string | null;
  deletedAt: Date | null;
};

export async function canEditSubmission(
  db: Pick<PrismaClient, "sectionEditorArea" | "submissionAuthor">,
  actor: Actor,
  submission: Manuscript,
) {
  if (submission.deletedAt || submission.submittedById === actor.id)
    return false;
  if (
    actor.email &&
    (await db.submissionAuthor.count({
      where: { submissionId: submission.id, email: actor.email },
    }))
  )
    return false;
  if (["ADMIN", "EDITOR_IN_CHIEF"].includes(actor.role)) return true;
  if (actor.role !== "SECTION_EDITOR" || !submission.clusterId) return false;
  return !!(await db.sectionEditorArea.findFirst({
    where: { userId: actor.id, clusterId: submission.clusterId },
  }));
}

export async function assertEditorAccess(
  db: Pick<PrismaClient, "sectionEditorArea" | "submissionAuthor">,
  actor: Actor,
  submission: Manuscript,
) {
  if (!(await canEditSubmission(db, actor, submission)))
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You cannot manage this manuscript.",
    });
}

export async function submissionAccess(
  db: Pick<PrismaClient, "sectionEditorArea" | "review" | "submissionAuthor">,
  actor: Actor,
  submission: Manuscript,
) {
  if (submission.deletedAt) return null;
  if (submission.submittedById === actor.id) return "author" as const;
  if (await canEditSubmission(db, actor, submission)) return "editor" as const;
  const assigned = await db.review.findFirst({
    where: {
      submissionId: submission.id,
      reviewerId: actor.id,
      invitationStatus: "ACCEPTED",
    },
  });
  return assigned ? ("reviewer" as const) : null;
}

export const ACTIVE_REVIEW_STATUSES = ["SUBMITTED", "DESK_REVIEW", "IN_REVIEW"];
export function assertTransition(current: string, allowed: readonly string[]) {
  if (!allowed.includes(current))
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `This action is unavailable while the manuscript is ${current.toLowerCase().replaceAll("_", " ")}.`,
    });
}
