import { NextResponse } from "next/server";
import { processPendingEmails } from "@/lib/email";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new NextResponse("Unauthorized", { status: 401 });
  try { return NextResponse.json(await processPendingEmails(), { headers: { "Cache-Control": "no-store" } }); }
  catch { return NextResponse.json({ error: "Email queue temporarily unavailable" }, { status: 503 }); }
}
