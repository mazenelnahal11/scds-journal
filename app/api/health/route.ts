import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { configurationErrors } from "@/lib/environment";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    if (configurationErrors(process.env).length)
      throw new Error("Configuration incomplete");
    await db.$queryRaw`SELECT 1 AS healthy`;
    return NextResponse.json(
      { status: "ready" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { status: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
