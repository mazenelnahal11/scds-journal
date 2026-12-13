import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { copyFile, mkdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import path from "node:path";
import { localMode } from "./local-mode";

export function localObjectPath(key: string) {
  if (!/^(submissions|articles|avatars)\/[A-Za-z0-9_./-]+$/.test(key) || key.length > 1000 || key.split("/").some((part) => !part || part === "." || part === "..")) throw new Error("Invalid storage key.");
  const root = path.resolve(process.cwd(), ".local-data/storage");
  const result = path.resolve(root, key);
  if (!result.startsWith(root + path.sep)) throw new Error("Invalid storage path.");
  return result;
}
function signingSecret() {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("Configure a storage signing secret.");
  return secret;
}
export function signedStorageUrl(key: string, method: "GET" | "PUT", contentType = "application/pdf") {
  if (!localMode()) throw new Error("Local storage is disabled.");
  localObjectPath(key);
  if (method === "GET") contentType = ({ ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp" } as Record<string, string>)[path.extname(key).toLowerCase()] || contentType;
  const data = Buffer.from(JSON.stringify({ key, method, contentType, expires: Date.now() + 900000 })).toString("base64url");
  const signature = createHmac("sha256", signingSecret()).update(data).digest("base64url");
  return new URL(`/api/local-storage?token=${data}.${signature}`, process.env.NEXT_PUBLIC_APP_URL).toString();
}
function tokenPayload(request: Request) {
  if (!localMode()) throw new Error("Local storage is disabled.");
  const token = new URL(request.url).searchParams.get("token") || "";
  if (token.length > 3000) throw new Error("Invalid storage signature.");
  const [data, signature, extra] = token.split(".");
  if (!data || !signature || extra) throw new Error("Invalid storage signature.");
  const actual = Buffer.from(signature, "base64url");
  const expected = createHmac("sha256", signingSecret()).update(data).digest();
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new Error("Invalid storage signature.");
  const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
  if (typeof payload.key !== "string" || typeof payload.contentType !== "string" || typeof payload.expires !== "number" || payload.expires < Date.now() || payload.method !== request.method) throw new Error("Expired storage signature.");
  return { key: payload.key as string, contentType: payload.contentType as string };
}
export async function readLocalObject(key: string, maximum = 25000000) {
  const target = localObjectPath(key); const info = await stat(target);
  if (info.size > maximum || !info.isFile()) throw new Error("Stored file size limit.");
  return readFile(target);
}
export async function verifyLocalManuscript(key: string) {
  const bytes = await readLocalObject(key);
  if (bytes.length < 5 || bytes.subarray(0, 5).toString() !== "%PDF-") throw new Error("Upload a valid PDF manuscript.");
}
export async function commitLocalManuscript(source: string, target: string) {
  const destination = localObjectPath(target); await mkdir(path.dirname(destination), { recursive: true });
  await copyFile(localObjectPath(source), destination, constants.COPYFILE_EXCL);
  await verifyLocalManuscript(target);
}
export async function deleteLocalObject(key: string) {
  await unlink(localObjectPath(key)).catch((error) => { if (error.code !== "ENOENT") throw error; });
}
export async function localStorageHandler(request: Request) {
  try {
    const payload = tokenPayload(request); const target = localObjectPath(payload.key);
    if (request.method === "GET") {
      const bytes = await readLocalObject(payload.key);
      return new Response(new Uint8Array(bytes), { headers: { "Content-Type": payload.contentType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
    }
    if (request.method !== "PUT") return new Response("Method not allowed", { status: 405 });
    const type = request.headers.get("content-type")?.split(";")[0];
    if (type !== payload.contentType || !["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(type || "")) return new Response("Unsupported file type", { status: 415 });
    const reader = request.body?.getReader(); if (!reader) return new Response("Empty upload", { status: 400 });
    const chunks: Uint8Array[] = []; let length = 0;
    try {
      while (true) {
        const part = await reader.read(); if (part.done) break;
        length += part.value.byteLength;
        if (length > 25000000) return new Response("Upload exceeds 25 MB", { status: 413 });
        chunks.push(part.value);
      }
    } finally { await reader.cancel(); }
    const bytes = Buffer.concat(chunks);
    if (!bytes.length || (type === "application/pdf" && bytes.subarray(0, 5).toString() !== "%PDF-")) return new Response("Invalid file", { status: 422 });
    await mkdir(path.dirname(target), { recursive: true });
    const temporary = target + "." + randomUUID() + ".upload";
    await writeFile(temporary, bytes, { flag: "wx" }); await rename(temporary, target);
    return new Response(null, { status: 200 });
  } catch { return new Response("Storage request rejected", { status: 403 }); }
}
