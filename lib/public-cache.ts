import { revalidateTag } from "next/cache";

export function refreshPublicJournal() {
  // Router calls also run in isolated Node integration tests outside Next's request context.
  try {
    revalidateTag("journal-public");
  } catch (error) {
    if (
      !(error instanceof Error) ||
      !/static generation store missing|incrementalCache missing/.test(
        error.message,
      )
    )
      throw error;
  }
}
