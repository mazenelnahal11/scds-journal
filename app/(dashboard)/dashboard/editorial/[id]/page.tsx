import { citationMode } from "@/lib/citation-mode";
import EditorialSubmissionDetails from "./editorial-manuscript";

export default function EditorialManuscriptPage() {
  return <EditorialSubmissionDetails liveCitation={citationMode() === "live"} />;
}
