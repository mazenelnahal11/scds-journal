import type { PrismaClient } from "@prisma/client";
import { submissionAccess, type Actor } from "./permissions";

export function validFileKey(key: string) {
  return (
    !!key &&
    !key.includes("..") &&
    !key.startsWith("/") &&
    !key.includes("\\") &&
    !/^[a-z]+:\/\//i.test(key)
  );
}

export async function canDownloadPrivateFile(
  db: Pick<
    PrismaClient,
    "submission" | "review" | "sectionEditorArea" | "submissionAuthor"
  >,
  actor: Actor,
  key: string,
) {
  const submission = await db.submission.findFirst({
    where: {
      deletedAt: null,
      OR: [
        { manuscriptUrl: key },
        { coverLetterUrl: key },
        {
          revisions: {
            some: { OR: [{ manuscriptUrl: key }, { responseLetterUrl: key }] },
          },
        },
      ],
    },
    include: { revisions: true },
  });
  if (!submission) return false;
  if (!key.startsWith(`submissions/${submission.id}/`)) return false;
  const access = await submissionAccess(db, actor, submission);
  const isManuscript =
    submission.manuscriptUrl === key ||
    submission.revisions.some(
      (r) => r.manuscriptUrl === key && key.includes("/versions/"),
    );
  return !!access && (access !== "reviewer" || isManuscript);
}
