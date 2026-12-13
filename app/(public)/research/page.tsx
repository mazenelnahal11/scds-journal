import Link from "next/link";
import { CitationConcept } from "@/components/citation-concept";

export const metadata = {
  title: "Citation Auditing Research",
  description:
    "The research concept behind AI-assisted citation evidence auditing at SCDS Journal.",
};

export default function ResearchPage() {
  return (
    <div>
      <header className="bg-primary py-14 text-white md:py-20">
        <div className="container-page">
          <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-secondary-light">
            Research & innovation
          </p>
          <h1 className="display-lg mb-5 max-w-3xl">
            Evidence-aware editorial support
          </h1>
          <p className="max-w-2xl leading-relaxed text-white/80">
            Connecting research in citation accuracy, evidence relations, and
            interpretable language models with the academic publishing workflow.
          </p>
        </div>
      </header>
      <div className="container-page py-12 md:py-20">
        <CitationConcept detailed />
        <div className="mt-8 flex flex-wrap gap-4">
          <Link href="/about" className="btn btn-secondary">
            About the journal
          </Link>
          <Link href="/guidelines" className="btn btn-primary">
            Author guidelines
          </Link>
        </div>
      </div>
    </div>
  );
}
