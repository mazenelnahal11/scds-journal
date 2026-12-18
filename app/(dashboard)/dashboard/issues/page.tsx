"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { trpc } from "@/lib/trpc";
import { confirmAction, notify } from "@/components/ui/feedback";

export default function ManageIssuesPage() {
  const [issueId, setIssueId] = useState("");
  const [articleId, setArticleId] = useState("");
  const issues = trpc.issues.getForPublication.useQuery();
  const contents = trpc.issues.getContents.useQuery({ id: issueId }, { enabled: !!issueId });
  const onlineFirst = trpc.issues.getOnlineFirst.useQuery(undefined, { enabled: !!issueId });
  const create = trpc.issues.create.useMutation();
  const assign = trpc.issues.assignOnlineFirst.useMutation();
  const reorder = trpc.issues.reorder.useMutation();
  const publish = trpc.issues.publish.useMutation();
  const issue = issues.data?.find((entry) => entry.id === issueId);
  const changesPending = assign.isPending || reorder.isPending || publish.isPending;

  async function createIssue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const deadline = String(fields.get("deadline") || "");
    try {
      const created = await create.mutateAsync({
        volumeNumber: Number(fields.get("volumeNumber")),
        year: Number(fields.get("year")),
        number: Number(fields.get("number")),
        title: String(fields.get("title") || ""),
        description: String(fields.get("description") || ""),
        deadline: deadline ? new Date(deadline) : undefined,
      });
      form.reset();
      await issues.refetch();
      setIssueId(created.id);
      setArticleId("");
      notify("Issue created.", "success");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Issue creation failed.");
    }
  }

  async function assignArticle() {
    try {
      await assign.mutateAsync({ id: issueId, articleId });
      setArticleId("");
      await Promise.all([contents.refetch(), onlineFirst.refetch()]);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Article assignment failed.");
      await Promise.all([contents.refetch(), onlineFirst.refetch()]);
    }
  }

  async function moveArticle(index: number, offset: number) {
    const articleIds = contents.data?.map((article) => article.id) || [];
    const destination = index + offset;
    if (destination < 0 || destination >= articleIds.length) return;
    [articleIds[index], articleIds[destination]] = [articleIds[destination], articleIds[index]];
    try {
      await reorder.mutateAsync({ id: issueId, articleIds });
    } catch (error) {
      notify(error instanceof Error ? error.message : "Article ordering failed.");
    } finally {
      await contents.refetch();
    }
  }

  async function publishIssue() {
    if (!await confirmAction("Publish this issue and add it to the public issue archive?")) return;
    try {
      await publish.mutateAsync({ id: issueId });
      await issues.refetch();
      notify("Issue published.", "success");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Issue publication failed.");
    }
  }

  if (issues.isLoading) return <p role="status">Loading issues…</p>;
  if (issues.isError) return <p role="alert">{issues.error.message}</p>;

  return (
    <div className="space-y-6 pb-12">
      <h1 className="display-sm text-primary">Manage Issues</h1>
      <form onSubmit={createIssue} className="card p-5 space-y-4">
        <h2 className="heading-sm text-primary">Create Issue</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="input-label">Volume number<input className="input-field mt-1" name="volumeNumber" type="number" min={1} max={9999} required /></label>
          <label className="input-label">Year<input className="input-field mt-1" name="year" type="number" min={1900} max={2199} defaultValue={new Date().getFullYear()} required /></label>
          <label className="input-label">Issue number<input className="input-field mt-1" name="number" type="number" min={1} max={9999} required /></label>
        </div>
        <label className="input-label block">Title (optional)<input className="input-field mt-1" name="title" maxLength={200} /></label>
        <label className="input-label block">Description (optional)<textarea className="input-field mt-1" name="description" rows={3} maxLength={5000} /></label>
        <label className="input-label block max-w-xs">Deadline (optional)<input className="input-field mt-1" name="deadline" type="date" /></label>
        <button className="btn btn-primary" disabled={create.isPending}>{create.isPending ? "Creating…" : "Create Issue"}</button>
      </form>

      <section className="card p-5 space-y-4">
        <label className="input-label block">Select Issue
          <select className="input-field mt-1" value={issueId} disabled={changesPending} onChange={(event) => { setIssueId(event.target.value); setArticleId(""); }}>
            <option value="">Select an issue</option>
            {issues.data?.map((entry) => <option key={entry.id} value={entry.id}>Volume {entry.volume.number}, Issue {entry.number} ({entry.status.toLowerCase()})</option>)}
          </select>
        </label>
        {issue && (
          <>
            <h2 className="heading-sm text-primary">{issue.title || `Volume ${issue.volume.number}, Issue ${issue.number}`}</h2>
            {contents.isLoading && <p role="status">Loading articles…</p>}
            {contents.isError && <p role="alert">{contents.error.message}</p>}
            {contents.data?.length === 0 && <p>No articles are assigned to this issue.</p>}
            <ol className="space-y-2">
              {contents.data?.map((article, index, list) => (
                <li key={article.id} className="flex flex-wrap items-center justify-between gap-2 rounded border border-surface-dim p-3">
                  <Link className="font-semibold text-primary hover:underline" href={`/article/${article.id}`}>{article.title}</Link>
                  <span className="flex flex-wrap gap-2">
                    <button className="btn btn-secondary" aria-label={`Move up ${article.title}`} disabled={changesPending || index === 0} onClick={() => moveArticle(index, -1)}>Move up</button>
                    <button className="btn btn-secondary" aria-label={`Move down ${article.title}`} disabled={changesPending || index === list.length - 1} onClick={() => moveArticle(index, 1)}>Move down</button>
                  </span>
                </li>
              ))}
            </ol>
            {onlineFirst.isError && <p role="alert">{onlineFirst.error.message}</p>}
            <div className="flex flex-wrap items-end gap-3">
              <label className="input-label grow">Online-first article
                <select value={articleId} onChange={(event) => setArticleId(event.target.value)} className="input-field mt-1">
                  <option value="">Select an online-first article</option>
                  {onlineFirst.data?.map((article) => <option key={article.id} value={article.id}>{article.title}</option>)}
                </select>
              </label>
              <button className="btn btn-secondary" disabled={!articleId || changesPending} onClick={assignArticle}>Assign to Issue</button>
            </div>
            {issue.status === "PUBLISHED" ? (
              <Link className="btn btn-secondary" href={`/issue/${issue.id}`}>View Published Issue</Link>
            ) : (
              <button className="btn btn-primary" disabled={changesPending || !contents.data?.length} onClick={publishIssue}>Publish Issue</button>
            )}
          </>
        )}
      </section>
    </div>
  );
}
