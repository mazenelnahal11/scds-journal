import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  FileSearch,
  Layers3,
  UserCheck,
} from "lucide-react";

const stages = [
  {
    title: "Select a citation",
    text: "Identify a claim in the manuscript and the paper it cites.",
    icon: FileSearch,
  },
  {
    title: "Read the source",
    text: "Retrieve the relevant source passage and preserve its provenance.",
    icon: BookOpenCheck,
  },
  {
    title: "Assess the evidence",
    text: "Compare citation accuracy and evidence relation with two complementary models.",
    icon: Layers3,
  },
  {
    title: "Support the editor",
    text: "Present evidence excerpts and uncertainty for an editor’s final assessment.",
    icon: UserCheck,
  },
];

export function CitationConcept({ detailed = false }: { detailed?: boolean }) {
  return (
    <section
      aria-labelledby="citation-concept-heading"
      className="rounded-lg border border-surface-dim bg-surface-card p-6 md:p-8"
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="rounded-full border border-secondary/25 bg-secondary/10 px-3 py-1 text-xs font-semibold text-secondary">
          Research concept
        </span>
        <span className="text-xs text-text-muted">
          AI-assisted citation auditing
        </span>
      </div>
      <h2
        id="citation-concept-heading"
        className="heading-lg mb-3 text-primary"
      >
        A closer look at the evidence behind a citation
      </h2>
      <p className="mb-6 max-w-3xl text-sm leading-relaxed text-text-secondary">
        Our accompanying research explores how language models can help editors
        assess whether a manuscript’s claims accurately represent their cited
        sources. This presentation explains the proposed workflow. GPU-backed
        inference is a future deployment stage; editorial review runs through
        the journal’s established workflow.
      </p>
      <ol className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stages.map(({ title, text, icon: Icon }, index) => (
          <li
            key={title}
            className="rounded-lg border border-surface-dim/70 bg-surface-low p-4"
          >
            <div className="mb-3 flex items-center justify-between text-secondary">
              <Icon aria-hidden="true" className="h-5 w-5" />
              <span className="text-xs font-semibold">0{index + 1}</span>
            </div>
            <h3 className="mb-2 text-sm font-semibold text-primary">{title}</h3>
            <p className="text-sm leading-relaxed text-text-secondary">
              {text}
            </p>
          </li>
        ))}
      </ol>
      {detailed ? (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="mb-2 font-serif text-xl font-semibold text-primary">
              Citation accuracy
            </h3>
            <p className="text-sm leading-relaxed text-text-secondary">
              A Qwen language model with a trained LoRA adapter evaluates
              whether a claim faithfully represents the supplied passage. The
              proposed output includes an accuracy assessment, calibrated
              confidence, and influential excerpts.
            </p>
          </div>
          <div>
            <h3 className="mb-2 font-serif text-xl font-semibold text-primary">
              Evidence relation
            </h3>
            <p className="text-sm leading-relaxed text-text-secondary">
              A DeBERTa natural language inference model distinguishes support,
              contradiction, and insufficient evidence. Keeping this assessment
              separate helps editors interpret uncertainty and disagreement
              between the models.
            </p>
          </div>
          <div className="rounded-lg border-l-4 border-secondary bg-surface-low p-5 md:col-span-2">
            <h3 className="mb-2 font-semibold text-primary">
              Research to practice
            </h3>
            <p className="text-sm leading-relaxed text-text-secondary">
              The accompanying citation-auditing paper provides the research
              foundation. A future inference deployment will require dedicated
              compute, validation of its serving precision, and monitoring.
              Editors retain responsibility for peer review, decisions, and
              publication.
            </p>
          </div>
        </div>
      ) : (
        <Link
          href="/research"
          className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-secondary"
        >
          Explore the research concept{" "}
          <ArrowRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      )}
    </section>
  );
}
