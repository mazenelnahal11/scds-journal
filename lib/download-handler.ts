import { NextRequest, NextResponse } from "next/server";
import type { PrismaClient } from "@prisma/client";
import { validFileKey, canDownloadPrivateFile } from "./downloads";
type Dependencies = {
  db: Pick<
    PrismaClient,
    | "article"
    | "user"
    | "submission"
    | "review"
    | "sectionEditorArea"
    | "submissionAuthor"
  >;
  getSession: () => Promise<{ user: { id: string } } | null>;
  sign: (key: string) => Promise<string>;
};
export function createDownloadHandler({ db, getSession, sign }: Dependencies) {
  return async (request: NextRequest) => {
    const key = request.nextUrl.searchParams.get("key");
    if (!key || key.includes("..") || key.startsWith("/") || key.includes("\\"))
      return NextResponse.json({ error: "Invalid file key" }, { status: 400 });
    try {
      const article = await db.article.findFirst({
        where: {
          pdfUrl: key,
          submission: { status: "PUBLISHED", deletedAt: null },
        },
      });
      if (!validFileKey(key) && !(article && /^https:\/\//i.test(key)))
        return NextResponse.json(
          { error: "Invalid file key" },
          { status: 400 },
        );
      if (!article) {
        const session = await getSession();
        if (!session?.user)
          return NextResponse.json(
            { error: "Authentication required" },
            { status: 401 },
          );
        const user = await db.user.findUnique({
          where: { id: session.user.id },
        });
        if (
          !user?.isActive ||
          user.deletedAt ||
          !(await canDownloadPrivateFile(db, user, key))
        )
          return NextResponse.json({ error: "Access denied" }, { status: 403 });
      }
      const response = NextResponse.redirect(
        article && /^https:\/\//i.test(key) ? key : await sign(key),
      );
      response.headers.set("Cache-Control", "private, no-store");
      response.headers.set("Referrer-Policy", "no-referrer");
      return response;
    } catch {
      return NextResponse.json(
        { error: "File temporarily unavailable" },
        { status: 503 },
      );
    }
  };
}
