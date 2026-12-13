import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  CopyObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { localMode } from "./local-mode";
import { commitLocalManuscript, deleteLocalObject, readLocalObject, signedStorageUrl, verifyLocalManuscript } from "./local-storage";

/** S3/MinIO client configured for local MinIO or AWS S3 */
const s3Client = new S3Client({
  region: process.env.AWS_REGION || "us-east-1",
  endpoint: process.env.MINIO_ENDPOINT || undefined,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
  },
  forcePathStyle: !!process.env.MINIO_ENDPOINT, // Required for MinIO
});

const BUCKET_NAME = process.env.AWS_S3_BUCKET_NAME || "scds-journal-files";

/**
 * Generate a presigned URL for uploading a file to S3/MinIO.
 * Valid for 15 minutes per spec.
 */
export async function getUploadUrl(
  key: string,
  contentType: string = "application/pdf",
): Promise<string> {
  if (localMode()) return signedStorageUrl(key, "PUT", contentType);
  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    ContentType: contentType,
  });

  return getSignedUrl(s3Client, command, { expiresIn: 900 }); // 15 minutes
}

/**
 * Generate a presigned URL for downloading a file from S3/MinIO.
 * Valid for 24 hours per spec.
 */
export async function getDownloadUrl(key: string): Promise<string> {
  if (localMode()) return signedStorageUrl(key, "GET");
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  return getSignedUrl(s3Client, command, { expiresIn: 900 });
}

export async function verifyManuscript(key: string): Promise<void> {
  if (localMode()) return verifyLocalManuscript(key);
  const object = await s3Client.send(
    new HeadObjectCommand({ Bucket: BUCKET_NAME, Key: key }),
  );
  if (
    !object.ContentLength ||
    object.ContentLength > 25 * 1024 * 1024 ||
    object.ContentType !== "application/pdf"
  )
    throw new Error("Upload a PDF manuscript between 1 byte and 25 MB.");
  const file = await s3Client.send(
    new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key, Range: "bytes=0-4" }),
  );
  if (!file.Body || (await file.Body.transformToString()) !== "%PDF-")
    throw new Error("The uploaded file is not a valid PDF.");
}

/** Commit a verified upload to a fresh key that has never had a client upload URL. */
export async function commitManuscript(
  key: string,
  submissionId: string,
): Promise<string> {
  const committed = `submissions/${submissionId}/versions/${crypto.randomUUID()}/manuscript.pdf`;
  if (localMode()) { await commitLocalManuscript(key, committed); return committed; }
  await s3Client.send(
    new CopyObjectCommand({
      Bucket: BUCKET_NAME,
      Key: committed,
      CopySource: `${BUCKET_NAME}/${encodeURIComponent(key)}`,
    }),
  );
  await verifyManuscript(committed);
  return committed;
}

/**
 * Delete a file from S3/MinIO.
 */
export async function deleteFile(key: string): Promise<void> {
  if (localMode()) return deleteLocalObject(key);
  const command = new DeleteObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  await s3Client.send(command);
}

/**
 * Generate a storage key for manuscript files.
 */
export function getManuscriptKey(
  submissionId: string,
  filename: string,
): string {
  return `submissions/${submissionId}/manuscript/${filename}`;
}

/**
 * Generate a storage key for article thumbnails.
 */
export function getArticleThumbnailKey(articleId: string): string {
  return `articles/${articleId}/thumbnail.jpg`;
}

/**
 * Generate a storage key for user avatars.
 */
export function getAvatarKey(userId: string, ext: string = "jpg"): string {
  return `avatars/${userId}/avatar.${ext}`;
}

export { s3Client, BUCKET_NAME };

export async function readManuscriptForAI(key: string) {
  if (localMode()) return readLocalObject(key, 5000000);
  const file = await s3Client.send(new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key, Range: "bytes=0-5000000" }));
  const total = Number(file.ContentRange?.split("/")[1] || file.ContentLength);
  if (!file.Body || !Number.isFinite(total) || total > 5000000) throw new Error("PDF size limit");
  const bytes = await file.Body.transformToByteArray();
  if (bytes.byteLength > 5000000) throw new Error("PDF size limit");
  return bytes;
}
