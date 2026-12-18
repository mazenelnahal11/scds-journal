"use client";

import { trpc } from "@/lib/trpc";
import { notify } from "@/components/ui/feedback";
import { useSession } from "next-auth/react";
import type { FormEvent } from "react";

export default function ProfilePage() {
  const profile = trpc.users.getProfile.useQuery();
  const update = trpc.users.updateProfile.useMutation();
  const updateOrcid = trpc.users.linkOrcid.useMutation();
  const { update: refreshSession } = useSession();

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    try {
      await update.mutateAsync({
        name: String(fields.get("name")),
        affiliation: String(fields.get("affiliation")),
        country: String(fields.get("country")),
        bio: String(fields.get("bio")),
      });
      await Promise.all([profile.refetch(), refreshSession()]);
      notify("Profile saved.", "success");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Profile update failed.");
    }
  }

  async function saveOrcid(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("orcidId") || "").trim();
    try {
      await updateOrcid.mutateAsync({ orcidId: value || null });
      await profile.refetch();
      notify("ORCID iD updated.", "success");
    } catch (error) {
      notify(error instanceof Error ? error.message : "ORCID update failed.");
    }
  }

  if (profile.isLoading) return <p role="status">Loading profile…</p>;
  if (!profile.data) return <p role="alert">{profile.error?.message || "Profile unavailable."}</p>;
  const user = profile.data;

  return (
    <div className="max-w-2xl space-y-6 pb-12">
      <h1 className="display-sm text-primary">Profile</h1>
      <p className="text-text-secondary">{user.email}</p>
      <form onSubmit={saveProfile} className="card p-5 space-y-4">
        <label className="input-label block">Name<input className="input-field mt-1" name="name" defaultValue={user.name} minLength={2} maxLength={160} required /></label>
        <label className="input-label block">Affiliation<input className="input-field mt-1" name="affiliation" defaultValue={user.affiliation || ""} maxLength={250} /></label>
        <label className="input-label block">Country<input className="input-field mt-1" name="country" defaultValue={user.country || ""} maxLength={120} /></label>
        <label className="input-label block">Biography<textarea className="input-field mt-1" name="bio" defaultValue={user.bio || ""} rows={5} maxLength={4000} /></label>
        <button className="btn btn-primary" disabled={update.isPending}>Save Profile</button>
      </form>
      <form onSubmit={saveOrcid} className="card p-5 space-y-3">
        <label className="input-label block">ORCID iD (optional)<input className="input-field mt-1" name="orcidId" defaultValue={user.orcidId || ""} maxLength={19} placeholder="0000-0000-0000-0000" /></label>
        <p className="text-sm text-text-secondary">Enter the iD from your ORCID record. Clear the field to remove it from your profile.</p>
        <button className="btn btn-secondary" disabled={updateOrcid.isPending}>Save ORCID iD</button>
      </form>
    </div>
  );
}
