import React from "react";
export const dynamic = "force-dynamic";
import { BookOpen, Shield, Globe, Award } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { db } from "@/lib/db";

export default async function AboutPage() {
  // Try to fetch editorial board if available, otherwise just render static
  let boardAvailable = true;
  const getEditorialBoard = async () => {
    try {
      const [eics, sectionEditorAreas] = await Promise.all([
        db.user.findMany({
          where: { role: "EDITOR_IN_CHIEF", isActive: true, deletedAt: null, email: { endsWith: "@badyauni.edu.eg" } },
          select: { name: true, affiliation: true, bio: true, avatarUrl: true },
        }),
        db.sectionEditorArea.findMany({
          where: { user: { role: "SECTION_EDITOR", isActive: true, deletedAt: null, email: { endsWith: "@badyauni.edu.eg" } } },
          include: {
            user: {
              select: { name: true, affiliation: true, avatarUrl: true },
            },
          },
        }),
      ]);

      const clusterIds = Array.from(
        new Set(sectionEditorAreas.map((se) => se.clusterId)),
      );
      const clusters = await db.researchCluster.findMany({
        where: { id: { in: clusterIds } },
        select: { id: true, name: true },
      });
      const clusterMap = Object.fromEntries(
        clusters.map((c) => [c.id, c.name]),
      );

      const sectionEditors = sectionEditorAreas.map((se) => ({
        ...se,
        clusterName: clusterMap[se.clusterId] || "Unassigned",
      }));

      return { eics, sectionEditors };
    } catch {
      boardAvailable = false;
      console.warn("Editorial board is unavailable.");
      return { eics: [], sectionEditors: [] };
    }
  };

  let eics: Awaited<ReturnType<typeof getEditorialBoard>>["eics"] = [];
  let sectionEditors: Awaited<
    ReturnType<typeof getEditorialBoard>
  >["sectionEditors"] = [];
  try {
    const data = await getEditorialBoard();
    eics = data.eics;
    sectionEditors = data.sectionEditors;
  } catch {
    // Graceful fallback
  }

  return (
    <div className="bg-surface min-h-screen">
      {/* Header */}
      <div className="bg-primary text-text-on-dark pt-16 pb-24 relative overflow-hidden">
        <div className="absolute inset-0 copper-wire-bg opacity-20"></div>
        <div className="container-page relative z-10">
          <h1 className="display-lg mb-6">About the Journal</h1>
          <p className="body-lg text-surface/80 max-w-3xl leading-relaxed">
            SCDS Journal is a peer-reviewed, open-access academic platform
            dedicated to disseminating rigorous and impactful research in the
            expanding fields of Computing and Data Science.
          </p>
        </div>
      </div>

      <div className="container-page py-16 md:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-16">
          <div className="lg:col-span-2">
            <section className="mb-16">
              <h2 className="heading-lg text-primary mb-6 flex items-center gap-3">
                <Globe className="w-6 h-6 text-secondary" />
                Aims and Scope
              </h2>
              <div className="prose prose-lg text-text-secondary">
                <p>
                  Published under the auspices of the School of Computing and
                  Data Science at Badya University, the SCDS Journal aims to
                  bridge the gap between theoretical foundations and practical
                  applications in modern computing environments.
                </p>
                <p>
                  We invite original research articles, comprehensive review
                  papers, and short communications across our defined research
                  clusters, including but not limited to Artificial
                  Intelligence, Cybersecurity, Software Engineering, and
                  Bioinformatics.
                </p>
                <ul>
                  <li>
                    <strong>Frequency:</strong> Bi-annual (Spring and Fall
                    issues)
                  </li>
                  <li>
                    <strong>Format:</strong> Digital (Online)
                  </li>
                  <li>
                    <strong>Access:</strong> Diamond Open Access (No APCs for
                    authors)
                  </li>
                </ul>
              </div>
            </section>

            <section className="mb-16">
              <h2 className="heading-lg text-primary mb-6 flex items-center gap-3">
                <Shield className="w-6 h-6 text-secondary" />
                Peer Review Policy
              </h2>
              <div className="prose prose-lg text-text-secondary">
                <p>
                  SCDS Journal employs a rigorous{" "}
                  <strong>double-blind peer-review</strong> process. All
                  submitted manuscripts are initially evaluated by the Editorial
                  Board for suitability and adherence to the journal&apos;s
                  scope.
                </p>
                <p>
                  Submissions that pass the desk review are assigned to at least
                  two independent expert reviewers. Our review process evaluates
                  submissions based on originality, methodological rigor,
                  clarity of presentation, and significance to the field.
                </p>
              </div>
            </section>

            <section>
              <h2 className="heading-lg text-primary mb-10 flex items-center gap-3">
                <span id="editorial-board" className="scroll-mt-28" />
                <Award className="w-6 h-6 text-secondary" />
                Editorial Board
              </h2>

              <div className="space-y-12">
                {/* Editor-in-Chief Featured Card */}
                <div>
                  <h3 className="font-work font-bold text-xs uppercase tracking-widest text-secondary mb-6 block border-b border-surface-dim pb-2 w-fit">
                    Editor-in-Chief
                  </h3>

                  {eics.length > 0 ? (
                    <div className="flex flex-col gap-10">
                      {eics.map((eic, idx) => (
                        <div
                          key={idx}
                          className="bg-surface-dim/30 rounded-lg p-1 border border-surface-dim/20"
                        >
                          <div className="flex flex-col md:flex-row gap-8 bg-surface p-8 rounded shadow-sm">
                            {eic.avatarUrl && (
                              <div className="w-full md:w-1/3 shrink-0">
                                <div className="aspect-[3/4] relative overflow-hidden rounded border-2 border-primary/10 shadow-lg">
                                  <Image
                                    src={eic.avatarUrl}
                                    alt={eic.name}
                                    fill
                                    className="object-cover grayscale-[25%] hover:grayscale-0 transition-all duration-500"
                                    sizes="(max-width: 768px) 100vw, 33vw"
                                  />
                                </div>
                              </div>
                            )}
                            <div className="flex-1">
                              <h4 className="display-sm text-primary mb-1">
                                {eic.name}
                              </h4>
                              <p className="text-secondary font-medium body-md mb-6">
                                {eic.affiliation}
                              </p>

                              {eic.bio && (
                                <div className="prose prose-sm text-text-secondary max-w-none leading-relaxed">
                                  {eic.bio.split("\n\n").map((para, pIdx) => (
                                    <p key={pIdx} className="mb-4">
                                      {para}
                                    </p>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-text-muted italic">
                      {boardAvailable
                        ? "Editorial board appointments pending."
                        : "Editorial board information is temporarily unavailable."}
                    </p>
                  )}
                </div>

                <h3 className="font-work font-bold text-xs uppercase tracking-widest text-secondary mb-6 block border-b border-surface-dim pb-2 w-fit mt-12">
                  Section Editors
                </h3>
                {sectionEditors.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {sectionEditors.map((se, idx) => (
                      <div
                        key={idx}
                        className="flex gap-6 p-6 bg-surface-dim/20 rounded border border-surface-dim/10 hover:border-secondary/20 transition-colors group"
                      >
                        {se.user.avatarUrl && (
                          <div className="w-24 h-24 shrink-0 relative overflow-hidden rounded shadow-md border border-white/50">
                            <Image
                              src={se.user.avatarUrl}
                              alt={se.user.name}
                              fill
                              className="object-cover filter grayscale-[30%] group-hover:grayscale-0 transition-all duration-500"
                              sizes="96px"
                            />
                          </div>
                        )}
                        <div className="flex-1">
                          <div className="font-serif font-bold text-primary text-lg leading-tight mb-2">
                            {se.user.name}
                          </div>
                          <div className="text-text-secondary text-sm leading-relaxed mb-4">
                            {se.user.affiliation}
                          </div>
                          <div className="inline-block bg-secondary/[0.08] text-secondary text-[10px] font-work font-bold tracking-widest px-3 py-1 rounded uppercase border border-secondary/10">
                            {se.clusterName}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-text-muted italic">
                    {boardAvailable
                      ? "Section editor appointments pending."
                      : "Section editor information is temporarily unavailable."}
                  </p>
                )}
              </div>
            </section>
          </div>

          {/* Sidebar */}
          <div>
            <div className="sticky top-32 flex flex-col gap-6">
              <div className="bg-primary text-text-on-dark p-8 rounded sharp shadow-xl relative overflow-hidden">
                <div className="absolute -bottom-10 -right-10 opacity-10">
                  <BookOpen className="w-40 h-40" />
                </div>
                <div className="relative z-10">
                  <h3 className="heading-md mb-4">Submit Your Work</h3>
                  <p className="body-sm text-surface/80 mb-6">
                    Ready to publish your research? Review our author guidelines
                    and format your manuscript before submitting.
                  </p>
                  <Link
                    href="/auth/register"
                    className="btn btn-secondary w-full text-center"
                  >
                    Begin Submission
                  </Link>
                  <Link
                    href="/guidelines"
                    className="block text-center mt-4 text-sm text-surface/70 hover:text-surface transition-colors hover:underline"
                  >
                    Read Author Guidelines
                  </Link>
                </div>
              </div>

              <div className="bg-surface-card border border-surface-dim p-8 rounded sharp">
                <h3 className="font-work font-bold text-xs uppercase tracking-wider text-text-muted mb-4 pb-2 border-b border-surface-dim">
                  Contact Us
                </h3>
                <p className="text-sm text-text-secondary mb-2 whitespace-pre-line">
                  <strong>School of Computing and Data Science</strong>
                  {"\n"}
                  Badya University{"\n"}
                  6th of October City{"\n"}
                  Giza, Egypt
                </p>
                <a
                  href="mailto:editorialSCDS@badyauni.edu.eg"
                  className="text-sm text-secondary hover:underline break-all"
                >
                  editorialSCDS@badyauni.edu.eg
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
