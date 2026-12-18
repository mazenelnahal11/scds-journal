import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ status: "running" }, { headers: { "Cache-Control": "no-store" } });
}
