import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { getDownloadUrl } from "@/lib/storage";
import { createDownloadHandler } from "@/lib/download-handler";
export const GET = createDownloadHandler({ db, getSession: async () => auth(), sign: getDownloadUrl });
