"use client";
import { notify, confirmAction } from "@/components/ui/feedback";

import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { ShieldAlert, UserCog, Mail, Clock, AlertTriangle, UserCheck } from "lucide-react";
import { format } from "date-fns";

export default function AdminDashboardPage() {
  const { data: users, isLoading, refetch } = trpc.users.getAllUsers.useQuery();
  const updateRoleMutation = trpc.users.updateUserRole.useMutation();
  const deleteUserMutation = trpc.users.deleteUser.useMutation();
  const reactivateMutation = trpc.users.reactivateUser.useMutation();
  const areas = trpc.clusters.getAll.useQuery();
  const saveAreas = trpc.users.setEditorialAreas.useMutation();
  const [editingAreas, setEditingAreas] = useState<{ id: string; name: string; ids: string[] } | null>(null);

  const [processingId, setProcessingId] = useState<string | null>(null);

  const handleRoleChange = async (userId: string, newRole: string) => {
    if (!await confirmAction(`Are you sure you want to change this user's role to ${newRole}?`)) return;

    setProcessingId(userId);
    try {
      await updateRoleMutation.mutateAsync({ userId, newRole: newRole as "VISITOR" | "AUTHOR" | "REVIEWER" | "SECTION_EDITOR" | "EDITOR_IN_CHIEF" | "ADMIN" });
      refetch();
    } catch (err) {
      notify(`Failed to update role: ${(err instanceof Error ? err.message : "Please try again.") || "Unknown error"}`);
    } finally {
      setProcessingId(null);
    }
  };

  const handleDeleteUser = async (userId: string, userName: string) => {
    if (!await confirmAction(`Deactivate account for "${userName}"? Their manuscripts, reviews, and publication history will be preserved.`)) return;

    setProcessingId(userId);
    try {
      await deleteUserMutation.mutateAsync({ userId });
      refetch();
    } catch (err) {
      notify(`Failed to deactivate account: ${(err instanceof Error ? err.message : "Please try again.") || "Unknown error"}`);
    } finally {
      setProcessingId(null);
    }
  };

  async function reactivate(userId: string, name: string) {
    if (!await confirmAction(`Reactivate ${name}'s account?`)) return;
    setProcessingId(userId);
    try {
      await reactivateMutation.mutateAsync({ userId });
      await refetch();
    } catch (error) {
      notify(error instanceof Error ? error.message : "Account reactivation failed.");
    } finally {
      setProcessingId(null);
    }
  }

  async function updateAreas() {
    if (!editingAreas) return;
    try {
      await saveAreas.mutateAsync({ userId: editingAreas.id, clusterIds: editingAreas.ids });
      setEditingAreas(null);
      await refetch();
      notify("Section assignments saved.", "success");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Section assignments could not be saved.");
    }
  }

  if (isLoading) return <div className="p-12 text-center text-text-muted">Loading administrative records...</div>;

  return (
    <div className="flex flex-col gap-8 max-w-6xl pb-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 border-b border-surface-dim pb-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center border-2 border-surface">
              <UserCog className="w-5 h-5" />
            </div>
            <h1 className="display-sm text-primary">User & Access Management</h1>
          </div>
          <p className="body-md text-text-secondary">
             Manage registered accounts, review activities, and securely assign platform privileges.
          </p>
        </div>

        <div className="bg-surface-low border border-surface-dim px-4 py-2 rounded sharp text-xs font-work uppercase font-bold text-text-muted shadow-sm tracking-wider">
           Total Users Indexed: <span className="text-primary">{users?.length || 0}</span>
        </div>
      </div>

      {editingAreas && <section className="card space-y-3 p-4" aria-label="Section editor assignments">
        <h2 className="heading-sm text-primary">Sections for {editingAreas.name}</h2>
        {areas.isLoading && <p role="status">Loading research areas…</p>}
        {areas.isError && <p role="alert">{areas.error.message}</p>}
        {areas.data?.map((area) => <label key={area.id} className="flex items-center gap-2">
          <input type="checkbox" checked={editingAreas.ids.includes(area.id)} onChange={(event) => {
            const checked = event.target.checked;
            setEditingAreas((current) => current && ({
              ...current, ids: checked ? [...new Set([...current.ids, area.id])] : current.ids.filter((id) => id !== area.id),
            }));
          }} />
          {area.name}
        </label>)}
        <div className="flex gap-2">
          <button className="btn btn-primary" disabled={saveAreas.isPending || !areas.data} onClick={updateAreas}>Save Sections</button>
          <button className="btn btn-secondary" onClick={() => setEditingAreas(null)}>Cancel</button>
        </div>
      </section>}

      <div className="bg-surface border border-surface-dim shadow-sm rounded sharp overflow-hidden">
         <div className="overflow-x-auto min-h-[400px]">
            <table className="w-full text-sm text-left">
              <thead className="bg-surface-low text-text-secondary font-work uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-6 py-4 font-bold border-b border-surface-dim">User Identity</th>
                  <th className="px-6 py-4 font-bold border-b border-surface-dim">Affiliation</th>
                  <th className="px-6 py-4 font-bold border-b border-surface-dim">Linked Metrics</th>
                  <th className="px-6 py-4 font-bold border-b border-surface-dim text-right">Privileges & Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-dim/40">
                {users?.map((user) => (
                  <tr key={user.id} className="hover:bg-surface-low/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-primary flex items-center gap-2 mb-1">
                        {user.name}{!user.isActive && " (Inactive)"}
                        {user.role === 'ADMIN' && <ShieldAlert className="w-3 h-3 text-red-500" />}
                        {user.role === 'EDITOR_IN_CHIEF' && <UserCog className="w-3 h-3 text-secondary" />}
                      </div>
                      <div className="text-xs text-text-muted flex items-center gap-1.5">
                         <Mail className="w-3 h-3" /> {user.email}
                      </div>
                      <div className="text-[10px] text-text-muted flex items-center gap-1.5 mt-1 opacity-70">
                         <Clock className="w-3 h-3" /> Registered: {format(new Date(user.createdAt), "MMM d, yyyy")}
                      </div>
                    </td>

                    <td className="px-6 py-4 text-xs text-text-secondary max-w-[200px] truncate">
                      {user.affiliation || <span className="italic opacity-50">None provided</span>}
                    </td>

                    <td className="px-6 py-4">
                       <div className="flex gap-2">
                         <span className="tag text-[10px] bg-surface border border-surface-dim">
                           {user._count.submissions} Subs
                         </span>
                         <span className="tag text-[10px] bg-surface border border-surface-dim">
                           {user._count.reviews} Revs
                         </span>
                       </div>
                    </td>

                    <td className="px-6 py-4">
                       <div className="flex items-center justify-end gap-3">
                         <select
                           disabled={processingId === user.id || !user.isActive}
                           value={user.role}
                           onChange={(e) => handleRoleChange(user.id, e.target.value)}
                           className={`input-field !py-2 text-xs font-bold uppercase tracking-wider w-40 ${
                             user.role === 'ADMIN' ? 'bg-red-50 text-red-700 border-red-200' :
                             user.role === 'EDITOR_IN_CHIEF' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' :
                             user.role === 'SECTION_EDITOR' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                             user.role === 'REVIEWER' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                             'bg-surface-low text-text-secondary hover:border-text-muted'
                           }`}
                         >
                           <option value="VISITOR">Visitor (No Access)</option>
                           <option value="AUTHOR">Author</option>
                           <option value="REVIEWER">Peer Reviewer</option>
                           <option value="SECTION_EDITOR">Section Editor</option>
                           <option value="EDITOR_IN_CHIEF">Editor-In-Chief</option>
                           <option value="ADMIN">System Admin</option>
                         </select>

                         {user.isActive && user.role === "SECTION_EDITOR" && <button className="btn btn-secondary" onClick={() =>
                           setEditingAreas({ id: user.id, name: user.name, ids: user.editorialAreas.map((area) => area.clusterId) })
                         }>Assign Sections</button>}
                         {user.isActive ? <button
                           onClick={() => handleDeleteUser(user.id, user.name)}
                           disabled={processingId === user.id}
                           className="text-red-500 hover:text-red-700 hover:bg-red-50 p-2 rounded transition-colors disabled:opacity-50"
                           title="Deactivate account" aria-label={`Deactivate ${user.name}`}
                         >
                           <ShieldAlert className="w-4 h-4" />
                         </button> : <button
                           onClick={() => reactivate(user.id, user.name)}
                           disabled={processingId === user.id}
                           className="p-2 text-emerald-700"
                           aria-label={`Reactivate ${user.name}`}
                         >
                           <UserCheck className="w-4 h-4" />
                         </button>}
                       </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
         </div>
      </div>

      <div className="bg-surface-low border border-surface-dim p-4 rounded sharp flex gap-3 items-start text-sm text-text-secondary">
         <AlertTriangle className="w-5 h-5 text-secondary shrink-0 mt-0.5" />
         <p>
           <strong>Warning:</strong> Modifying user privileges grants access to secure operational routes. Granting the <code>ADMIN</code> role provides full access to account management, bypassing editorial restrictions entirely. Never grant <code>ADMIN</code> privileges to external reviewers or authors.
         </p>
      </div>

    </div>
  );
}
