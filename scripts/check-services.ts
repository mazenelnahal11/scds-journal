import { loadEnvConfig } from "@next/env";
import { PrismaClient } from "@prisma/client";
import {
  S3Client,
  HeadBucketCommand,
  GetBucketCorsCommand,
  GetPublicAccessBlockCommand,
} from "@aws-sdk/client-s3";
import { configurationErrors } from "../lib/environment";
import { createEmailTransport } from "../lib/smtp";
import { createGraphDelivery } from "../lib/graph-mail";
import { emailDeliveryEnabled } from "../lib/email-policy";

loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");
async function main() {
  let failed = false;
  const errors = configurationErrors(process.env);
  for (const error of errors) console.error(`CONFIG: ${error}`);
  if (errors.length) failed = true;
  const db = new PrismaClient();
  const storage = new S3Client({
    region: process.env.AWS_REGION,
    endpoint: process.env.MINIO_ENDPOINT || undefined,
    forcePathStyle: !!process.env.MINIO_ENDPOINT,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
    },
    requestHandler: { connectionTimeout: 10000, requestTimeout: 15000 },
    maxAttempts: 1,
  });
  const checks = [
    [
      "SQL Server and migrated journal tables",
      async () => {
        await db.$queryRaw`SELECT TOP 0 id FROM [User]`;
        await db.$queryRaw`SELECT TOP 0 id FROM EmailDelivery`;
        await db.researchCluster.count();
      },
    ],
    [
      "S3 bucket access, upload CORS, and private access",
      async () => {
        const Bucket = process.env.AWS_S3_BUCKET_NAME;
        if (!Bucket) throw new Error();
        await storage.send(new HeadBucketCommand({ Bucket }));
        const cors = await storage.send(new GetBucketCorsCommand({ Bucket }));
        const origin = new URL(process.env.NEXT_PUBLIC_APP_URL!).origin;
        if (
          !cors.CORSRules?.some(
            (rule) =>
              rule.AllowedOrigins?.includes(origin) &&
              ["PUT", "GET", "HEAD"].every((method) =>
                rule.AllowedMethods?.includes(method),
              ) &&
              rule.AllowedHeaders?.some(
                (header) =>
                  header === "*" || header.toLowerCase() === "content-type",
              ),
          )
        )
          throw new Error();
        if (!process.env.MINIO_ENDPOINT) {
          const { PublicAccessBlockConfiguration: block } = await storage.send(
            new GetPublicAccessBlockCommand({ Bucket }),
          );
          if (
            !block?.BlockPublicAcls ||
            !block.IgnorePublicAcls ||
            !block.BlockPublicPolicy ||
            !block.RestrictPublicBuckets
          )
            throw new Error();
        }
      },
    ],
    [
      "University email authentication",
      async () => {
        if (!emailDeliveryEnabled()) return;
        if (process.env.JOURNAL_EMAIL_TRANSPORT === "graph") {
          await createGraphDelivery();
          return;
        }
        const transport = await createEmailTransport();
        try {
          await transport.verify();
        } finally {
          transport.close();
        }
      },
    ],
  ] as const;
  try {
    await Promise.all(
      checks.map(async ([name, check]) => {
        try {
          await check();
          console.log(`PASS: ${name}`);
        } catch {
          failed = true;
          console.error(
            `FAIL: ${name}. Check configuration, network access, and IT permissions.`,
          );
        }
      }),
    );
  } finally {
    await db.$disconnect();
    storage.destroy();
  }
  process.exitCode = failed ? 1 : 0;
}
main().catch(() => {
  console.error("Service checks failed.");
  process.exitCode = 1;
});
