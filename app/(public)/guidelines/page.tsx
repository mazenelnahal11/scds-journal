import React from "react";
import Link from "next/link";
import { FileText, CheckCircle, AlertTriangle, Upload, BookOpen } from "lucide-react";

export default function GuidelinesPage() {
  return (
    <div className="bg-surface min-h-screen">
      {/* Header */}
      <div className="bg-primary text-text-on-dark pt-16 pb-24 relative overflow-hidden">
         <div className="absolute inset-0 copper-wire-bg opacity-20"></div>
         <div className="container-page relative z-10">
           <h1 className="display-lg mb-6">Author Guidelines</h1>
           <p className="body-lg text-surface/80 max-w-3xl leading-relaxed">
             Prepare and submit your manuscript following these comprehensive guidelines to ensure a smooth editorial process.
           </p>
         </div>
      </div>

      <div className="container-page py-16 md:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-16">
          
          <div className="lg:col-span-2 flex flex-col gap-16">

            <section>
              <h2 className="heading-lg text-primary mb-6 flex items-center gap-3">
                <FileText className="w-6 h-6 text-secondary" />
                Manuscript Preparation
              </h2>
              <div className="prose prose-lg text-text-secondary">
                <p>
                  All manuscripts must be submitted as a single PDF file. Authors should use standard academic 
                  formatting with clear section headings (Introduction, Methods, Results, Discussion, Conclusion).
                </p>
                <ul>
                  <li><strong>Length:</strong> Research Articles: 5,000–10,000 words; Short Communications: 2,000–4,000 words; Review Articles: up to 15,000 words.</li>
                  <li><strong>Font:</strong> Times New Roman or similar serif, 12pt, double-spaced.</li>
                  <li><strong>References:</strong> IEEE citation style.</li>
                  <li><strong>Figures & Tables:</strong> Embedded in-text with captions. High-resolution (300+ DPI).</li>
                  <li><strong>Abstract:</strong> Structured abstract of 150–250 words.</li>
                  <li><strong>Keywords:</strong> 3–10 keywords relevant to your research domain.</li>
                </ul>
              </div>
            </section>

            <section>
              <h2 className="heading-lg text-primary mb-6 flex items-center gap-3">
                <Upload className="w-6 h-6 text-secondary" />
                Submission Process
              </h2>
              <div className="prose prose-lg text-text-secondary">
                <ol>
                  <li><strong>Create an Account:</strong> Register on the SCDS platform with any valid email address. Authors from all institutions are welcome.</li>
                  <li><strong>Start a New Submission:</strong> Navigate to your Dashboard and click &quot;New Submission&quot;.</li>
                  <li><strong>Enter Metadata:</strong> Provide your title, abstract, keywords, and select the appropriate Research Cluster.</li>
                  <li><strong>Add Co-Authors:</strong> List all contributing authors with affiliations and designate the corresponding author.</li>
                  <li><strong>Upload Manuscript:</strong> Upload your PDF manuscript directly through the secure upload portal.</li>
                  <li><strong>Review & Submit:</strong> Verify all details and finalize your submission.</li>
                </ol>
              </div>
            </section>

            <section>
              <h2 className="heading-lg text-primary mb-6 flex items-center gap-3">
                <CheckCircle className="w-6 h-6 text-secondary" />
                Review Criteria
              </h2>
              <div className="prose prose-lg text-text-secondary">
                <p>Submissions are evaluated by at least two independent reviewers on the following criteria:</p>
                <ul>
                  <li><strong>Originality & Novelty:</strong> Does the work present new findings or approaches?</li>
                  <li><strong>Technical Quality:</strong> Is the methodology sound and well-executed?</li>
                  <li><strong>Clarity:</strong> Is the paper well-written and clearly structured?</li>
                  <li><strong>Significance:</strong> Does the work contribute meaningfully to the field?</li>
                  <li><strong>References:</strong> Are citations comprehensive, relevant, and up-to-date?</li>
                </ul>
              </div>
            </section>

            <section>
              <h2 className="heading-lg text-primary mb-6 flex items-center gap-3">
                <AlertTriangle className="w-6 h-6 text-secondary" />
                Ethics & Plagiarism
              </h2>
              <div className="prose prose-lg text-text-secondary">
                <p>
                  SCDS Journal adheres to the highest standards of publication ethics. All submissions are screened 
                  for plagiarism. Manuscripts must be original work not previously published or under consideration 
                  elsewhere.
                </p>
                <p>
                  Authors must declare any conflicts of interest and ensure proper attribution of all sources. 
                  Research involving human subjects must include evidence of ethical approval.
                </p>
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
                  <h3 className="heading-md mb-4">Ready to Submit?</h3>
                  <p className="body-sm text-surface/80 mb-6">
                    Once your manuscript is formatted and ready, create an account and begin the submission process.
                  </p>
                  <Link href="/auth/register" className="btn btn-secondary w-full text-center">
                    Submit Manuscript
                  </Link>
                </div>
              </div>

              <div className="bg-surface-card border border-surface-dim p-6 rounded sharp">
                <h3 className="font-work font-bold text-xs uppercase tracking-wider text-text-muted mb-4 pb-2 border-b border-surface-dim">
                  Quick Checklist
                </h3>
                <ul className="flex flex-col gap-3 text-sm text-text-secondary">
                  <li className="flex items-start gap-2"><CheckCircle className="w-4 h-4 text-secondary shrink-0 mt-0.5" /> PDF format, double-spaced</li>
                  <li className="flex items-start gap-2"><CheckCircle className="w-4 h-4 text-secondary shrink-0 mt-0.5" /> Structured abstract (150–250 words)</li>
                  <li className="flex items-start gap-2"><CheckCircle className="w-4 h-4 text-secondary shrink-0 mt-0.5" /> 3–10 keywords provided</li>
                  <li className="flex items-start gap-2"><CheckCircle className="w-4 h-4 text-secondary shrink-0 mt-0.5" /> IEEE citation formatting</li>
                  <li className="flex items-start gap-2"><CheckCircle className="w-4 h-4 text-secondary shrink-0 mt-0.5" /> All authors listed with affiliations</li>
                  <li className="flex items-start gap-2"><CheckCircle className="w-4 h-4 text-secondary shrink-0 mt-0.5" /> Figures at 300+ DPI resolution</li>
                </ul>
              </div>

            </div>
          </div>
          
        </div>
      </div>
    </div>
  );
}
