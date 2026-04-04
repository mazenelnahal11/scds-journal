import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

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
  contentType: string = "application/pdf"
): Promise<string> {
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
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  return getSignedUrl(s3Client, command, { expiresIn: 86400 }); // 24 hours
}

/**
 * Delete a file from S3/MinIO.
 */
export async function deleteFile(key: string): Promise<void> {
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
  filename: string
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
