"use client";
import { notify } from "@/components/ui/feedback";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { trpc } from "@/lib/trpc";
import { parseJsonArray } from "@/lib/sql-helpers";
import { Check, ChevronRight, FileText, UploadCloud, Users, ArrowLeft, Loader2 } from "lucide-react";

type SubmissionStep = "METADATA" | "AUTHORS" | "UPLOAD" | "REVIEW";

const ARTICLE_TYPES = [
  "RESEARCH_ARTICLE", "REVIEW_ARTICLE", "SHORT_COMMUNICATION",
  "CASE_STUDY", "EDITORIAL", "TECHNICAL_NOTE"
];

function SubmissionForm() {
  const router = useRouter();
  const draftId = useSearchParams().get("draft") || "";
  const initializedDraft = useRef("");
  const { data: existingDraft, error: draftError } = trpc.submissions.getById.useQuery({ id: draftId }, { enabled: !!draftId });
  const { data: draftUpload, error: draftUploadError } = trpc.submissions.getDraftUpload.useQuery({ submissionId: draftId }, { enabled: !!draftId, staleTime: 0 });
  const [currentStep, setCurrentStep] = useState<SubmissionStep>("METADATA");
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [uploadUrl, setUploadUrl] = useState<string | null>(null);

  // Form State
  const [metadata, setMetadata] = useState({
    title: "",
    abstract: "",
    keywords: "", // comma separated
    articleType: "RESEARCH_ARTICLE",
    clusterId: "",
  });

  const [authors, setAuthors] = useState([
    { name: "", email: "", affiliation: "", isCorresponding: true }
  ]);

  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  // Queries & Mutations
  const { data: clusters } = trpc.clusters.getAll.useQuery();
  const createSubMutation = trpc.submissions.create.useMutation();
  const updateDraftMutation = trpc.submissions.updateDraft.useMutation();
  const suggestClusterMutation = trpc.aiLab.classifyCluster.useMutation();
  useEffect(() => {
    if (!existingDraft || existingDraft.status !== "DRAFT" || initializedDraft.current === draftId) return;
    initializedDraft.current = draftId;
    setMetadata({ title: existingDraft.title, abstract: existingDraft.abstract, keywords: parseJsonArray(existingDraft.keywords).join(", "), articleType: existingDraft.articleType, clusterId: existingDraft.clusterId || "" });
    setAuthors(existingDraft.authors.map(author => ({ name: author.name, email: author.email, affiliation: author.affiliation || "", isCorresponding: author.isCorresponding })));
    setSubmissionId(existingDraft.id);
    setCurrentStep(existingDraft.manuscriptUrl ? "REVIEW" : "UPLOAD");
  }, [existingDraft, draftId]);
  useEffect(() => { if (draftUpload) setUploadUrl(draftUpload.uploadUrl); }, [draftUpload]);
  const confirmUploadMutation = trpc.submissions.confirmUpload.useMutation();
  const submitMutation = trpc.submissions.submit.useMutation();

  const handleMetadataSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!metadata.title || !metadata.abstract || !metadata.clusterId) return;
    const keywordCount = metadata.keywords.split(",").map(keyword => keyword.trim()).filter(Boolean).length;
    if (metadata.title.trim().length < 10 || metadata.abstract.trim().length < 100 || metadata.abstract.length > 3000 || keywordCount < 3 || keywordCount > 10) { notify("Provide a title of at least 10 characters, an abstract of 100–3000 characters, and 3–10 keywords."); return; }
    setCurrentStep("AUTHORS");
  };

  const handleAuthorsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Validate
    if (authors.some(a => !a.name || !a.email)) return;

    // Auto-save draft via TRPC
    try {
      const input = {
        title: metadata.title,
        abstract: metadata.abstract,
        keywords: metadata.keywords.split(",").map(k => k.trim()).filter(k => k),
        articleType: metadata.articleType as "RESEARCH_ARTICLE" | "REVIEW_ARTICLE" | "SHORT_COMMUNICATION" | "CASE_STUDY" | "TECHNICAL_NOTE" | "EDITORIAL",
        clusterId: metadata.clusterId,
        authors: authors.map((a, i) => ({
          ...a,
          order: i + 1
        }))
      };
      const res = submissionId ? await updateDraftMutation.mutateAsync({ ...input, submissionId }) : await createSubMutation.mutateAsync(input);

      setSubmissionId(res.submissionId);
      router.replace(`/dashboard/submit?draft=${res.submissionId}`);
      setUploadUrl(res.uploadUrl);
      setCurrentStep("UPLOAD");
    } catch (err) {
      console.error(err);
      notify("Failed to save draft. Please check your inputs.");
    }
  };

  const handleFileUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !uploadUrl || !submissionId) return;
    if (file.type !== "application/pdf" || file.size === 0 || file.size > 25 * 1024 * 1024) { notify("Choose a PDF manuscript no larger than 25 MB."); return; }

    setIsUploading(true);
    try {
      // Direct raw PUT to S3/MinIO
      const res = await fetch(uploadUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": "application/pdf" }
      });

      if (!res.ok) throw new Error("Upload to S3 failed");

      // Confirm with Backend
      await confirmUploadMutation.mutateAsync({ submissionId });
      setCurrentStep("REVIEW");
    } catch (err) {
      console.error(err);
      notify("File upload failed.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleFinalSubmit = async () => {
    if (!submissionId) return;
    try {
      await submitMutation.mutateAsync({ submissionId });
      router.push("/dashboard/submissions?success=true");
    } catch (err) {
      console.error(err);
      notify("Failed to submit manuscript.");
    }
  };

  if (draftId && (draftError || draftUploadError || (existingDraft && existingDraft.status !== "DRAFT"))) return <div role="alert" className="p-8 bg-surface-card rounded-lg"><h1 className="heading-md mb-3">Draft unavailable</h1><p className="body-md mb-6">This draft cannot be resumed. It may already have been submitted or belong to another account.</p><Link href="/dashboard/submissions" className="btn btn-secondary">Back to submissions</Link></div>;
  return (
    <div className="max-w-4xl mx-auto pb-20">
      <div className="mb-8">
         <Link href="/dashboard" className="text-sm font-medium text-text-muted hover:text-primary flex items-center gap-1 mb-4">
           <ArrowLeft className="w-4 h-4" /> Back to Dashboard
         </Link>
         <h1 className="display-sm text-primary mb-2">New Submission</h1>
         <p className="body-md text-text-secondary">Follow the steps below to craft and submit your manuscript for peer review.</p>
      </div>

      {/* Progress Bar */}
      <div className="flex items-center justify-between mb-12 relative">
         <div className="absolute left-0 top-1/2 w-full h-0.5 bg-surface-dim -z-10 -translate-y-1/2"></div>

         {[
           { id: "METADATA", label: "Metadata", icon: <FileText className="w-5 h-5" /> },
           { id: "AUTHORS", label: "Authors", icon: <Users className="w-5 h-5" /> },
           { id: "UPLOAD", label: "UploadPDF", icon: <UploadCloud className="w-5 h-5" /> },
           { id: "REVIEW", label: "Review", icon: <Check className="w-5 h-5" /> },
         ].map((step, idx) => {
           const isComplete =
             (currentStep === "AUTHORS" && idx === 0) ||
             (currentStep === "UPLOAD" && idx <= 1) ||
             (currentStep === "REVIEW" && idx <= 2);
           const isCurrent = currentStep === step.id;

           return (
             <div key={step.id} className="flex flex-col items-center gap-2 bg-surface-low px-2">
               <div className={`w-12 h-12 rounded-full flex items-center justify-center border-2 transition-colors ${
                 isComplete
                   ? "bg-secondary border-secondary text-text-on-dark"
                   : isCurrent
                     ? "bg-surface-card border-secondary text-secondary shadow-md"
                     : "bg-surface-card border-surface-dim text-text-muted"
               }`}>
                 {isComplete ? <Check className="w-6 h-6" /> : step.icon}
               </div>
               <span className={`text-xs font-bold uppercase tracking-wider font-work ${
                 isCurrent || isComplete ? "text-primary" : "text-text-muted"
               }`}>
                 {step.label}
               </span>
             </div>
           );
         })}
      </div>

      <div className="bg-surface-card rounded sharp shadow-card border border-surface-dim p-6 md:p-10">

        {/* STEP 1: METADATA */}
        {currentStep === "METADATA" && (
          <form onSubmit={handleMetadataSubmit} className="flex flex-col gap-6">
            <h2 className="heading-md text-primary mb-2 border-b border-surface-dim pb-4">Article Information</h2>

            <div className="flex flex-col gap-1">
              <label className="input-label">Manuscript Title</label>
              <input
                required
                type="text"
                className="input-field"
                placeholder="Enter full title..."
                aria-label="Manuscript title"
                 value={metadata.title}
                 onChange={e => setMetadata({...metadata, title: e.target.value})}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               <div className="flex flex-col gap-1">
                 <label className="input-label">Article Type</label>
                 <select
                   required
                   className="input-field py-2"
                   value={metadata.articleType}
                   aria-label="Article type"
                   onChange={e => setMetadata({...metadata, articleType: e.target.value})}
                 >
                   {ARTICLE_TYPES.map(t => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
                 </select>
               </div>
               <div className="flex flex-col gap-1">
                 <div className="flex items-center justify-between gap-2">
                   <label className="input-label">Research Cluster</label>
                   <button
                     type="button"
                     disabled={suggestClusterMutation.isPending || metadata.title.trim().length < 3 || metadata.abstract.trim().length < 10}
                     onClick={async () => {
                       try {
                         const res = await suggestClusterMutation.mutateAsync({
                           title: metadata.title.trim(),
                           abstract: metadata.abstract.trim(),
                         });
                         const matched = clusters?.find((c) => c.slug === res.topCluster.slug);
                         if (matched) {
                           setMetadata((prev) => ({ ...prev, clusterId: matched.id }));
                           notify(`Suggested: ${matched.name} (${(res.topCluster.probability * 100).toFixed(0)}% Naive Bayes confidence)`, "success");
                         }
                       } catch {
                         notify("Enter a title and abstract first to suggest a cluster.");
                       }
                     }}
                     className="text-[11px] font-semibold text-secondary hover:underline disabled:opacity-40"
                   >
                     {suggestClusterMutation.isPending ? "Classifying..." : "Suggest Cluster (ML)"}
                   </button>
                 </div>
                 <select
                   required
                   className="input-field py-2"
                   value={metadata.clusterId}
                   aria-label="Research cluster"
                   onChange={e => setMetadata({...metadata, clusterId: e.target.value})}
                 >
                   <option value="" disabled>Select cluster...</option>
                   {clusters?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                 </select>
               </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="input-label">Abstract</label>
              <textarea
                required
                rows={6}
                className="input-field resize-y"
                placeholder="Paste abstract here..."
                aria-label="Abstract"
                value={metadata.abstract}
                onChange={e => setMetadata({...metadata, abstract: e.target.value})}
              />
              <span className="text-[10px] text-text-muted mt-1">Minimum 100 characters. No markdown formatting.</span>
            </div>

            <div className="flex flex-col gap-1">
              <label className="input-label">Keywords</label>
              <input
                required
                type="text"
                className="input-field"
                placeholder="Data Mining, Graph Neural Networks, IoT..."
                aria-label="Keywords"
                value={metadata.keywords}
                onChange={e => setMetadata({...metadata, keywords: e.target.value})}
              />
               <span className="text-[10px] text-text-muted mt-1">Comma separated list (e.g., AI, Machine Learning, Security)</span>
            </div>

            <div className="flex justify-end mt-4">
               <button type="submit" className="btn btn-primary">
                 Next: Authors <ChevronRight className="w-4 h-4" />
               </button>
            </div>
          </form>
        )}

        {/* STEP 2: AUTHORS */}
        {currentStep === "AUTHORS" && (
          <form onSubmit={handleAuthorsSubmit} className="flex flex-col gap-6">
            <div className="flex items-center justify-between border-b border-surface-dim pb-4 mb-2">
              <h2 className="heading-md text-primary">Contributors</h2>
              <button
                type="button"
                onClick={() => setAuthors([...authors, { name: "", email: "", affiliation: "", isCorresponding: false }])}
                className="text-sm font-medium text-secondary hover:underline"
              >
                + Add Co-Author
              </button>
            </div>

            {authors.map((author, index) => (
              <div key={index} className="bg-surface-dim/30 p-4 rounded sharp border border-surface-dim relative">
                 <div className="absolute -left-3 -top-3 w-6 h-6 bg-primary text-text-on-dark rounded-full flex items-center justify-center text-xs font-bold font-work">
                   {index + 1}
                 </div>

                 {index > 0 && (
                   <button
                     type="button"
                     className="absolute top-2 right-2 text-xs text-red-500 hover:underline"
                     onClick={() => setAuthors(authors.filter((_, i) => i !== index))}
                   >
                     Remove
                   </button>
                 )}

                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                   <div className="flex flex-col gap-1">
                     <label className="input-label text-xs">Full Name</label>
                     <input required type="text" aria-label={`Author ${index + 1} full name`} className="input-field !text-sm !py-1.5" value={author.name} onChange={e => {
                       const newA = [...authors]; newA[index].name = e.target.value; setAuthors(newA);
                     }}/>
                   </div>
                   <div className="flex flex-col gap-1">
                     <label className="input-label text-xs">Email</label>
                     <input required type="email" aria-label={`Author ${index + 1} email`} className="input-field !text-sm !py-1.5" value={author.email} onChange={e => {
                       const newA = [...authors]; newA[index].email = e.target.value; setAuthors(newA);
                     }}/>
                   </div>
                   <div className="flex flex-col gap-1 md:col-span-2">
                     <label className="input-label text-xs">Affiliation</label>
                     <input required type="text" aria-label={`Author ${index + 1} affiliation`} className="input-field !text-sm !py-1.5" placeholder="University, Department..." value={author.affiliation} onChange={e => {
                       const newA = [...authors]; newA[index].affiliation = e.target.value; setAuthors(newA);
                     }}/>
                   </div>
                 </div>

                 <div className="mt-4 flex items-center gap-2">
                    <input
                      type="radio"
                      name="corresponding"
                      id={`corr-${index}`}
                      checked={author.isCorresponding}
                      onChange={() => {
                        const newA = authors.map((a, i) => ({ ...a, isCorresponding: i === index }));
                        setAuthors(newA);
                      }}
                    />
                    <label htmlFor={`corr-${index}`} className="text-sm font-medium text-primary cursor-pointer">
                      Mark as Corresponding Author
                    </label>
                 </div>
              </div>
            ))}

            <div className="flex justify-between mt-4 border-t border-surface-dim pt-6">
               <button type="button" onClick={() => setCurrentStep("METADATA")} className="btn btn-ghost hover:underline">
                 <ArrowLeft className="w-4 h-4 mr-1" /> Back
               </button>
               <button type="submit" disabled={createSubMutation.isPending || updateDraftMutation.isPending} className="btn btn-primary min-w-[140px]">
                 {(createSubMutation.isPending || updateDraftMutation.isPending) ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Save & Continue <ChevronRight className="w-4 h-4" /></>}
               </button>
            </div>
          </form>
        )}

        {/* STEP 3: UPLOAD */}
        {currentStep === "UPLOAD" && (
          <form onSubmit={handleFileUpload} className="flex flex-col gap-6 text-center">
            <h2 className="heading-md text-primary mb-2">Upload Manuscript</h2>
            <p className="body-sm text-text-secondary mb-4">
              Your submission has been saved as a Draft (ID: {submissionId}). Upload your PDF manuscript below.
            </p>

            <div className="border-2 border-dashed border-surface-dim hover:border-secondary transition-colors rounded sharp p-12 bg-surface flex flex-col items-center">
               <UploadCloud className="w-12 h-12 text-secondary mb-4" />
               <input
                 type="file"
                 accept="application/pdf"
                 onChange={e => setFile(e.target.files?.[0] || null)}
                 aria-label="PDF manuscript" className="block w-full text-sm text-text-muted file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-work file:font-bold file:uppercase file:bg-primary file:text-text-on-dark hover:file:bg-primary-dark cursor-pointer mb-4 items-center mx-auto"
               />
               <p className="text-xs text-text-muted mt-2">PDF only, up to 25 MB. Remove author names, affiliations, and identifying metadata from the review manuscript.</p>
               {file && (
                 <div className="mt-6 p-3 bg-secondary/10 border border-secondary/20 text-secondary rounded text-sm w-full font-medium">
                   Selected File: {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
                 </div>
               )}
            </div>

            <div className="flex justify-end mt-4 pt-4 border-t border-surface-dim">
               <button type="submit" disabled={!file || isUploading} className="btn btn-primary min-w-[140px]">
                 {isUploading ? <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Uploading...</> : 'Upload & Proceed'}
               </button>
            </div>
          </form>
        )}

        {/* STEP 4: REVIEW */}
        {currentStep === "REVIEW" && (
          <div className="flex flex-col gap-6">
             <div className="text-center mb-6">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                   <Check className="w-8 h-8 text-green-600" />
                </div>
                <h2 className="display-sm text-primary">Ready to Submit</h2>
                <p className="body-md text-text-secondary">Please review your metadata before finalizing the submission.</p>
             </div>

             <div className="bg-surface-dim/30 rounded sharp border border-surface-dim p-6 text-sm">
                <div className="grid grid-cols-3 gap-y-4">
                  <div className="text-text-muted font-medium">Title</div>
                  <div className="col-span-2 text-primary font-medium">{metadata.title}</div>

                  <div className="text-text-muted font-medium">Type</div>
                  <div className="col-span-2 text-primary">{metadata.articleType}</div>

                  <div className="text-text-muted font-medium">Authors</div>
                  <div className="col-span-2 text-primary">
                    {authors.map(a => a.name).join(", ")}
                  </div>

                  <div className="text-text-muted font-medium">File</div>
                  <div className="col-span-2 text-primary flex items-center gap-1">
                    <FileText className="w-4 h-4 text-secondary" /> {file?.name || "manuscript.pdf"}
                  </div>
                </div>
             </div>

             <div className="flex gap-4 justify-end mt-4 pt-4 border-t border-surface-dim">
               <button onClick={handleFinalSubmit} disabled={submitMutation.isPending} className="btn btn-primary h-14 px-10 text-lg shadow-lg">
                 {submitMutation.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Final Submit'}
               </button>
             </div>
          </div>
        )}

      </div>
    </div>
  );
}

export default function SubmitPage() {
  return <Suspense fallback={<p className="p-12 text-center">Loading submission…</p>}><SubmissionForm /></Suspense>;
}
