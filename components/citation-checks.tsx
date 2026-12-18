"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { citationFlags, relationOf, type CitationInput } from "@/lib/citation-contract";
import manifest from "@/services/citation-ai/model_manifest.json";

const flagLabels: Record<string, string> = {
  LOW_CONFIDENCE: "low confidence", OPTION_ORDER_DISAGREEMENT: "historical answer-order disagreement",
  LOW_RELATION_CONFIDENCE: "uncertain evidence relation", LOW_CITATION_CONFIDENCE: "uncertain citation assessment",
  POSSIBLE_CITATION_MISREPRESENTATION: "possible citation misrepresentation", POSSIBLE_CONTRADICTION: "possible contradiction",
  INSUFFICIENT_SUPPORT_IN_PROVIDED_PASSAGE: "insufficient support in supplied passage", HEAD_DISAGREEMENT: "assessments disagree",
  LOW_ANSWER_FORMAT_MASS: "model response needs additional review",
};
const labels = { SUPPORT: "Model suggests support", CONTRADICT: "Model suggests contradiction", NOINFO: "Insufficient evidence" };
export function CitationChecks({ submissionId, manuscriptKey }: { submissionId: string; manuscriptKey: string }) {
  const query = trpc.citations.list.useQuery({ submissionId });
  const start = trpc.citations.start.useMutation();
  const poll = trpc.citations.jobStatus.useMutation();
  const finish = trpc.citations.finish.useMutation();
  const extract = trpc.citations.extractPdf.useMutation();
  const extractManuscript = trpc.citations.extractManuscript.useMutation();
  const retrieve = trpc.citations.retrievePassages.useMutation();
  const health = trpc.citations.serviceStatus.useQuery({ submissionId }, { refetchInterval: 15000, retry: false });
  const [busy, setBusy] = useState(false); const [progress, setProgress] = useState("");
  const request = useRef(0);
  const invalidateRequest = useCallback(() => { request.current++; }, []);
  useEffect(() => { setBusy(false); setProgress(""); setContexts([]); setSourceDocument(null); setEvidenceSha(undefined); setPdfNote(""); return invalidateRequest; }, [manuscriptKey, invalidateRequest]);
  const [claim, setClaim] = useState(""); const [sourceTitle, setSourceTitle] = useState("");
  const [sourceUrl, setSourceUrl] = useState(""); const [evidence, setEvidence] = useState("");
  const [error, setError] = useState("");
  const [explain, setExplain] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false); const [pdfNote, setPdfNote] = useState("");
  const [contexts, setContexts] = useState<{ claim: string; citation_markers: string[] }[]>([]);
  const [sourceDocument, setSourceDocument] = useState<{ text: string; sha: string } | null>(null);
  const [evidenceSha, setEvidenceSha] = useState<string | undefined>();
  async function readPdf(file: File, purpose: "manuscript" | "source") {
    setPdfBusy(true); setError("");
    try {
      if (file.size > 5000000) throw new Error("Choose a PDF of up to 5 MB.");
      const encoded = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader(); reader.onerror = () => reject(new Error("The PDF could not be read."));
        reader.onload = () => resolve(String(reader.result).split(",")[1]); reader.readAsDataURL(file);
      });
      const data = await extract.mutateAsync({ submissionId, manuscriptKey, pdfBase64: encoded, claim: purpose === "source" && claim.length >= 10 ? claim : undefined });
      setPdfNote(`Read ${data.extracted_pages} pages from ${file.name}.${data.text_truncated ? " The text limit was reached; upload the relevant pages for passages later in the document." : ""}`);
      if (purpose === "manuscript") setContexts(data.citation_contexts);
      else {
        setSourceDocument({ text: data.text, sha: data.document_sha256 }); setSourceTitle(data.title || file.name);
        if (data.retrieval?.evidence && data.retrieval.evidence.length >= 50) { setEvidence(data.retrieval.evidence); setEvidenceSha(data.document_sha256); }
        else setPdfNote("Source PDF loaded. Select a manuscript claim, then retrieve its source passages.");
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : "PDF processing could not complete."); }
    finally { setPdfBusy(false); }
  }
  async function readStoredManuscript() {
    setPdfBusy(true); setError("");
    try {
      const data = await extractManuscript.mutateAsync({ submissionId, manuscriptKey }); setContexts(data.citation_contexts);
      setPdfNote(`Found ${data.citation_contexts.length} citation contexts in the extracted manuscript text.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "The manuscript PDF could not be read."); }
    finally { setPdfBusy(false); }
  }
  async function retrieveSource() {
    if (!sourceDocument) return;
    setPdfBusy(true); setError("");
    try {
      const data = await retrieve.mutateAsync({ submissionId, manuscriptKey, claim, text: sourceDocument.text });
      if (data.evidence.length < 50) throw new Error("The extracted text has little overlap with this claim. Select a relevant passage from the source.");
      setEvidence(data.evidence); setEvidenceSha(sourceDocument.sha);
      setPdfNote(`Retrieved ${data.retrieved_sentences.length} source sentences. Review the passage before checking the claim.`);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Passage retrieval could not complete."); }
    finally { setPdfBusy(false); }
  }
  async function runCheck(input: CitationInput) {
    const ticket = ++request.current; setBusy(true); setError(""); setProgress("Adding citation check to the queue...");
    try {
      const queued = await start.mutateAsync(input);
      if (ticket !== request.current) return;
      if (queued.jobId) {
        let completed = false;
        for (let attempt = 0; attempt < 1200 && ticket === request.current; attempt++) {
          const state = await poll.mutateAsync({ ...input, jobId: queued.jobId });
          if (ticket !== request.current) return;
          if (state.state === "failed") throw new Error("The model could not complete this check. Check the service status, then retry.");
          if (state.state === "complete") {
            setProgress("Saving the verified assessment...");
            await finish.mutateAsync({ ...input, jobId: queued.jobId }); completed = true; break;
          }
          setProgress(state.state === "queued" ? `Queued · ${state.queuePosition} checks ahead` : input.explain ? "Assessing the citation and measuring source-fragment influences..." : "Assessing citation accuracy and evidence relation...");
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
        if (ticket !== request.current) return;
        if (!completed) throw new Error("This check is still queued. Retry with the same inputs to reconnect.");
      }
      await query.refetch(); setProgress("Citation assessment saved.");
    } catch (reason) { if (ticket === request.current) setError(reason instanceof Error ? reason.message : "The check could not be completed."); }
    finally { if (ticket === request.current) setBusy(false); }
  }
  async function check(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runCheck({ submissionId, manuscriptKey, claim, sourceTitle, sourceUrl, evidence, explain, sourceDocumentSha256: evidenceSha });
  }
  function exportReport() {
    const data = { submissionId, manuscriptKey, exportedAt: new Date().toISOString(), summary: query.data?.summary, checks: query.data?.checks };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `citation-report-${submissionId}.json`; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <section aria-labelledby="citation-check-heading" className="bg-surface-card border border-surface-dim shadow-sm rounded sharp p-6 md:p-8">
    <h2 id="citation-check-heading" className="heading-md text-primary mb-2">Citation evidence checks</h2>
    <p className="text-sm text-text-secondary mb-4">Assess manuscript claims against their cited passages. Save citation assessments, inspect evidence relations and review influential source text.</p>
    {query.isLoading ? <p role="status" className="text-sm">Loading citation checks...</p> : query.error ? <p role="alert" className="text-sm text-red-700">Citation checks are unavailable. Existing editorial actions remain available.</p> : !query.data?.enabled ? <p className="text-sm text-text-muted">Citation checks have not been configured for this journal.</p> : <>
      <p role="status" className="text-sm mb-3">AI service: {health.data?.ready ? "ready" : health.data?.state === "loading" ? "loading models" : health.data?.state === "failed" ? "model startup needs attention" : health.data?.state === "model_mismatch" ? "model configuration needs updating" : "awaiting connection"}. <button type="button" className="underline ml-2" onClick={() => void health.refetch()}>Refresh status</button></p>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5 text-sm">
        {[["Checked pairs", query.data.summary.checkedPairs], ["Citation issues to review", query.data.summary.citationReview], ["Suggested contradiction", query.data.summary.suggestedContradiction], ["Insufficient evidence", query.data.summary.insufficientEvidence], ["Uncertain citation checks", query.data.summary.lowCitationConfidence]].map(([title, count]) => <div key={title} className="bg-surface-low p-3 rounded border border-surface-dim"><div className="text-text-muted text-xs">{title}</div><div className="text-lg font-bold text-primary">{count}</div></div>)}
      </div>
      <p className="text-xs text-text-muted mb-4">Citation assessments: {query.data.summary.citationEvaluatedPairs} pairs · Earlier relation-only checks: {query.data.summary.historicalRelationOnly} · High model confidence: {query.data.summary.highCitationConfidence}.</p>
      <button type="button" className="btn btn-secondary mb-4" onClick={exportReport} disabled={query.data.checks.length === 0}>Export citation report</button>
      <div className="border border-surface-dim rounded p-4 mb-5 space-y-3">
        <h3 className="font-semibold">Prepare claims and source passages</h3>
        <button type="button" className="underline" disabled={pdfBusy || busy} onClick={() => void readStoredManuscript()}>Read this manuscript’s citations</button>
        <label className="block text-sm">Or select a manuscript PDF<input type="file" accept="application/pdf,.pdf" disabled={pdfBusy || busy} className="block mt-1" onChange={(event) => { const file = event.target.files?.[0]; if (file) void readPdf(file, "manuscript"); event.target.value = ""; }} /></label>
        {contexts.length > 0 && <label className="block text-sm">Detected citation contexts<select aria-label="Detected citation contexts" className="input-field w-full mt-1" defaultValue="" onChange={(event) => { if (event.target.value !== "") setClaim(contexts[Number(event.target.value)].claim); }}><option value="">Select a claim to check</option>{contexts.map((context, index) => <option key={index} value={index}>{index + 1}. {context.claim.slice(0, 180)}</option>)}</select></label>}
        <label className="block text-sm">Cited source PDF<input type="file" accept="application/pdf,.pdf" disabled={pdfBusy || busy} className="block mt-1" onChange={(event) => { const file = event.target.files?.[0]; if (file) void readPdf(file, "source"); event.target.value = ""; }} /></label>
        {sourceDocument && <button type="button" className="underline" disabled={pdfBusy || busy || claim.length < 10} onClick={() => void retrieveSource()}>Retrieve passages for the current claim</button>}
        <p className="text-xs text-text-muted">PDF text extraction and passage retrieval run on the journal’s private AI service. Choose the cited source and review the retrieved text.</p>
        {pdfBusy ? <p role="status" className="text-sm">Processing PDF text...</p> : pdfNote && <p role="status" className="text-sm">{pdfNote}</p>}
      </div>
      {query.data.summary.mixedModelVersions && <p className="text-xs text-amber-800 mb-3">These records use different model versions; their scores should not be treated as directly comparable.</p>}
      {query.data.unreadableCount > 0 && <p role="status" className="text-sm text-amber-800 mb-3">{query.data.unreadableCount} saved records could not be validated and are excluded from these counts. Original records are retained.</p>}
      <form onSubmit={check} className="grid gap-3 mb-6">
        <label className="text-sm font-medium">Claim from the manuscript<textarea aria-label="Claim from the manuscript" required minLength={10} maxLength={2000} value={claim} onChange={(e) => setClaim(e.target.value)} className="input-field w-full mt-1" rows={3} /></label>
        <div className="grid md:grid-cols-2 gap-3">
          <label className="text-sm font-medium">Cited source title<input required minLength={2} maxLength={500} value={sourceTitle} onChange={(e) => setSourceTitle(e.target.value)} className="input-field w-full mt-1" /></label>
          <label className="text-sm font-medium">Source link (optional)<input type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} className="input-field w-full mt-1" /></label>
        </div>
        <label className="text-sm font-medium">Abstract or source passage<textarea aria-label="Abstract or source passage" required minLength={50} maxLength={12000} value={evidence} onChange={(e) => { setEvidence(e.target.value); setEvidenceSha(undefined); }} className="input-field w-full mt-1" rows={5} /></label>
        <label className="text-sm flex items-center gap-2"><input type="checkbox" checked={explain} onChange={(event) => setExplain(event.target.checked)} />Include passage influence and standalone-support analysis</label>
        <p className="text-xs text-text-muted">Use the citation context and a passage from its cited source. Influence analysis runs additional model evaluations and can also be requested after an assessment.</p>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {progress && <p role="status" className="text-sm text-primary">{progress}</p>}
        <button type="submit" disabled={busy || pdfBusy} className="btn btn-primary justify-self-start">{busy ? "Processing citation check..." : "Check claim against source"}</button>
      </form>
      <div className="space-y-4" aria-live="polite">
        {query.data.checks.length === 0 && <p className="text-sm text-text-muted">No pairs have been checked for this manuscript version.</p>}
        {query.data.checks.map((item) => {
          const result = item.result;
          const relation = relationOf(result);
          const flags = result.schema_version === "2" ? result.flags : citationFlags(result, manifest.confidence_threshold);
          const groups = result.schema_version === "2" ? [
            { title: "Passages influencing the citation assessment", spans: result.explanation.citation_influential_spans },
            { title: "Passages influencing the evidence relation", spans: result.explanation.relation_influential_spans },
          ] : [{ title: "Passages influencing the earlier relation assessment", spans: result.influential_spans }];
          return <article key={item.id} className="border border-surface-dim rounded p-4 text-sm space-y-2">
            {result.schema_version === "2" ? <div className="flex flex-wrap justify-between gap-2"><strong>{result.citation_validity.verdict === "NOT_ACCURATE" ? "Citation may misrepresent the source" : "Model suggests the citation is accurate"}</strong><span className="text-text-muted">Citation confidence: {(result.citation_validity.confidence * 100).toFixed(1)}%</span></div> : <p className="text-text-muted">Earlier relation-only check; citation accuracy was not assessed.</p>}
            <div className="flex flex-wrap justify-between gap-2"><strong>{labels[relation.verdict]}</strong><span className="text-text-muted">Evidence relation confidence: {(relation.confidence * 100).toFixed(1)}%</span></div>
            <p className="whitespace-pre-wrap">{item.claimText}</p>
            <p className="text-text-secondary">Source: {item.sourceUrl ? <a className="underline" href={item.sourceUrl} target="_blank" rel="noopener noreferrer">{item.sourceTitle}</a> : item.sourceTitle}</p>
            <p className="text-xs text-text-muted">Support {(relation.probabilities.SUPPORT * 100).toFixed(1)}% · Contradiction {(relation.probabilities.CONTRADICT * 100).toFixed(1)}% · Insufficient evidence {(relation.probabilities.NOINFO * 100).toFixed(1)}%</p>
            {flags.length > 0 && <p className="text-amber-800">Review flags: {flags.map((flag) => flagLabels[flag] || flag).join("; ")}.</p>}
            {result.schema_version === "2" && result.explanation.method === "not_requested" && <button type="button" disabled={busy || pdfBusy} className="underline" onClick={() => void runCheck({ submissionId, manuscriptKey, claim: item.claimText, sourceTitle: item.sourceTitle, sourceUrl: item.sourceUrl || "", evidence: item.evidenceText, explain: true, sourceDocumentSha256: result.input_provenance?.document_sha256 })}>Analyze influential source text</button>}
            {groups.map((group) => group.spans.length > 0 && <details key={group.title}><summary className="cursor-pointer font-medium">{group.title}</summary><p className="text-xs text-text-muted mt-2">These passages reduced the displayed prediction score when omitted.</p>{group.spans.map((span) => <blockquote key={span.start_utf16} className="border-l-2 border-secondary pl-3 mt-2 whitespace-pre-wrap">{span.text}<footer className="text-xs text-text-muted mt-1">Score drop on omission: {(span.target_probability_drop * 100).toFixed(2)} percentage points</footer></blockquote>)}</details>)}
            {result.schema_version === "2" && !!result.explanation.citation_sufficiency_spans?.length && <details><summary className="cursor-pointer font-medium">Source excerpts assessed on their own</summary>{result.explanation.citation_sufficiency_spans.map((span) => <blockquote key={span.start_utf16} className="border-l-2 border-secondary pl-3 mt-2 whitespace-pre-wrap">{span.text}<footer className="text-xs text-text-muted mt-1">Citation-accuracy score using this excerpt alone: {(span.probabilities[1] * 100).toFixed(1)}%</footer></blockquote>)}</details>}
            <details><summary className="cursor-pointer text-text-muted">Supplied source text and check record</summary><p className="whitespace-pre-wrap mt-2">{item.evidenceText}</p><p className="text-xs text-text-muted mt-2">Source provenance: editor supplied. Model: {item.modelId}. Record: {item.id}. Manuscript version: {manuscriptKey}.</p>{result.schema_version === "2" && result.input_provenance && <p className="text-xs text-text-muted break-all">Source PDF SHA256: {result.input_provenance.document_sha256}</p>}</details>
          </article>;
        })}
      </div>
      <p className="text-xs text-text-muted mt-4">Summary of the displayed claim–source pairs for this manuscript version. Each pair shows its latest saved assessment. Editors review the evidence when making journal decisions.</p>
    </>}
  </section>;
}
