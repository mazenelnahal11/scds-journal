import { NextResponse } from "next/server";
import { getDownloadUrl } from "@/lib/storage";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const key = searchParams.get("key");

  if (!key) {
    return NextResponse.json({ error: "Missing key parameter" }, { status: 400 });
  }

  try {
    const url = await getDownloadUrl(key);
    return NextResponse.redirect(url);
  } catch (error) {
    console.error("Error generating download link:", error);
    return NextResponse.json(
      { error: "Failed to generate download link" },
      { status: 500 }
    );
  }
}
