import React, { useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  GraduationCap,
  Mail,
  Plus,
  Save,
  Shield,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { CallLog, TeamMember, TeamRole, TrainingProgressRecord } from '../types';
import { ADMIN_EMAIL } from '../lib/firebase';

interface TeamManagementWorkspaceProps {
  currentUserEmail: string;
  isAdmin: boolean;
  teamMembers: TeamMember[];
  callLogs: CallLog[];
  allTrainingProgress: TrainingProgressRecord[];
  connectedGmailEmail: string | null;
  isConnectingGmail: boolean;
  onConnectGmail: () => void;
  onSaveTeamMember: (member: TeamMember) => Promise<void>;
  onDeleteTeamMember: (seatId: string) => Promise<void>;
}

export const TeamManagementWorkspace: React.FC<TeamManagementWorkspaceProps> = ({
  currentUserEmail,
  isAdmin,
  teamMembers,
  callLogs,
  allTrainingProgress,
  connectedGmailEmail,
  isConnectingGmail,
  onConnectGmail,
  onSaveTeamMember,
  onDeleteTeamMember,
}) => {
  const [editingSeatId, setEditingSeatId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<TeamRole>('caller');
  const [editCounties, setEditCounties] = useState('');

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<TeamRole>('caller');
  const [newCounties, setNewCounties] = useState('Marion, Hamilton');
  const [saving, setSaving] = useState(false);

  const startEdit = (member: TeamMember) => {
    setEditingSeatId(member.seatId);
    setEditName(member.name);
    setEditEmail(member.email);
    setEditRole(member.role);
    setEditCounties(member.assignedCounties);
  };

  const handleSaveEdit = async (member: TeamMember) => {
    if (!editName.trim()) return;
    setSaving(true);
    try {
      const normalizedEmail = editEmail.trim().toLowerCase();
      await onSaveTeamMember({
        ...member,
        name: editName.trim(),
        email: normalizedEmail,
        role: member.email.toLowerCase() === ADMIN_EMAIL ? 'admin' : editRole,
        assignedCounties: editCounties.trim() || 'Central Indiana',
        status: normalizedEmail && member.uid ? 'active' : member.status,
      });
      setEditingSeatId(null);
    } finally {
      setSaving(false);
    }
  };

  const handleAddSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setSaving(true);
    try {
      const nextNum = teamMembers.length + 1;
      const seatId = `seat-${nextNum}-${Date.now().toString(36).slice(-4)}`;
      await onSaveTeamMember({
        seatId,
        name: newName.trim(),
        email: newEmail.trim().toLowerCase(),
        role: newRole,
        status: 'invited',
        assignedCounties: newCounties.trim() || 'Central Indiana',
      });
      setNewName('');
      setNewEmail('');
      setNewRole('caller');
      setNewCounties('Marion, Hamilton');
    } finally {
      setSaving(false);
    }
  };

  const getCertifiedCountForMember = (member: TeamMember) => {
    if (!member.uid) return 0;
    return allTrainingProgress.filter((p) => p.userId === member.uid && p.quizPassed).length;
  };

  const getCallCountForMember = (member: TeamMember) => {
    if (!member.uid) return 0;
    return callLogs.filter((c) => c.callerUid === member.uid).length;
  };

  const activeSeatCount = teamMembers.filter((m) => Boolean(m.email)).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            Team Access &amp; Gmail Threads
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-0.5">
            Started with 4 team seats and expandable anytime. Assign each user&apos;s Google email so they can log in from phone or computer.
          </p>
        </div>

        <div className="flex items-center gap-5 text-xs tabular-nums">
          <div>
            <div className="text-lg font-bold font-mono-tabular text-[#B91C1C] dark:text-red-400">
              {teamMembers.length}
            </div>
            <div className="text-neutral-500 dark:text-neutral-400">Total Seats</div>
          </div>
          <div>
            <div className="text-lg font-bold font-mono-tabular text-emerald-600 dark:text-emerald-400">
              {activeSeatCount}
            </div>
            <div className="text-neutral-500 dark:text-neutral-400">Assigned</div>
          </div>
        </div>
      </div>

      {/* Gmail Thread Connection Banner */}
      <div className="bg-white dark:bg-[#181212] border border-red-100 dark:border-neutral-800 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 flex items-center justify-center shrink-0">
            <Mail className="w-5 h-5 text-[#B91C1C] dark:text-red-400" />
          </div>
          <div className="space-y-0.5">
            <div className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
              Same-Thread Gmail Connection
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
              {connectedGmailEmail
                ? `Connected to ${connectedGmailEmail}. Approved follow-up emails will automatically locate and reply inside each prospect's existing Gmail thread.`
                : 'Connect your Gmail account so approved 15-minute follow-ups automatically reply inside the exact same email thread with full reply headers.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={isConnectingGmail}
          onClick={onConnectGmail}
          className="min-h-[42px] px-4 py-2 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-red-600 dark:hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors disabled:opacity-60"
        >
          <Mail className="w-4 h-4" />
          {isConnectingGmail
            ? 'Connecting Gmail...'
            : connectedGmailEmail
              ? 'Reconnect Gmail'
              : 'Connect Gmail for Threads'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Team Roster Table/Cards */}
        <div className="lg:col-span-8 bg-white dark:bg-[#181212] border border-neutral-200 dark:border-neutral-800 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#B91C1C] dark:text-red-400" />
              <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                Authorized Team Roster ({teamMembers.length} Seats)
              </h2>
            </div>
            <span className="text-xs text-neutral-500 dark:text-neutral-400">
              Signed in: {currentUserEmail}
            </span>
          </div>

          <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {teamMembers.map((member, index) => {
              const isEditing = editingSeatId === member.seatId;
              const isOwner = member.email.toLowerCase() === ADMIN_EMAIL;
              const certifiedModules = getCertifiedCountForMember(member);
              const memberCalls = getCallCountForMember(member);

              return (
                <div key={member.seatId} className="p-4 space-y-3">
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="Full Name"
                          className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#110D0D] px-3 py-2 text-xs text-neutral-900 dark:text-neutral-100 outline-none focus:border-[#B91C1C]"
                        />
                        <input
                          type="email"
                          disabled={isOwner}
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                          placeholder="Google Email (e.g. caller@gmail.com)"
                          className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#110D0D] px-3 py-2 text-xs text-neutral-900 dark:text-neutral-100 outline-none focus:border-[#B91C1C] disabled:opacity-60"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <select
                          disabled={isOwner}
                          value={editRole}
                          onChange={(e) => setEditRole(e.target.value as TeamRole)}
                          className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#110D0D] px-3 py-2 text-xs text-neutral-900 dark:text-neutral-100 outline-none disabled:opacity-60"
                        >
                          <option value="caller">Caller (Calls, Map, Capture, ROI, Training)</option>
                          <option value="admin">Admin (Full Team &amp; Training Video Control)</option>
                        </select>
                        <input
                          value={editCounties}
                          onChange={(e) => setEditCounties(e.target.value)}
                          placeholder="Assigned Counties (e.g. Marion, Hamilton)"
                          className="w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-[#110D0D] px-3 py-2 text-xs text-neutral-900 dark:text-neutral-100 outline-none focus:border-[#B91C1C]"
                        />
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingSeatId(null)}
                          className="px-3 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-600 dark:text-neutral-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" /> Cancel
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => handleSaveEdit(member)}
                          className="px-3.5 py-1.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
                        >
                          <Save className="w-3.5 h-3.5" /> Save Seat
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-tabular text-[11px] text-neutral-500 dark:text-neutral-400">
                            Seat #{index + 1}
                          </span>
                          <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100 truncate">
                            {member.name}
                          </span>
                          <span
                            className={`text-[11px] font-semibold inline-flex items-center gap-1 ${
                              member.role === 'admin'
                                ? 'text-[#B91C1C] dark:text-red-400'
                                : 'text-neutral-600 dark:text-neutral-400'
                            }`}
                          >
                            {member.role === 'admin' ? (
                              <Shield className="w-3 h-3" />
                            ) : (
                              <UserCheck className="w-3 h-3" />
                            )}
                            {member.role === 'admin' ? 'Admin' : 'Caller'}
                          </span>
                        </div>

                        <div className="text-xs text-neutral-600 dark:text-neutral-400 break-all">
                          {member.email ? (
                            <span className="font-mono-tabular">{member.email}</span>
                          ) : (
                            <span className="italic text-amber-600 dark:text-amber-400">
                              Open seat — click Edit to assign a team member&apos;s Google email
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-neutral-500 dark:text-neutral-400 pt-0.5">
                          <span>Territory: {member.assignedCounties}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <GraduationCap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            Training: {certifiedModules}/3 Certified
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{memberCalls} calls logged</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-[11px] font-semibold inline-flex items-center gap-1 ${
                            member.status === 'active'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {member.status === 'active' && <CheckCircle2 className="w-3.5 h-3.5" />}
                          {member.status === 'active' ? 'Active' : member.email ? 'Invited' : 'Open'}
                        </span>

                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => startEdit(member)}
                              className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-xs font-semibold text-neutral-700 dark:text-neutral-200 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            {!isOwner && (
                              <button
                                type="button"
                                onClick={() => onDeleteTeamMember(member.seatId)}
                                aria-label={`Remove ${member.name}`}
                                className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold text-[#B91C1C] dark:text-red-400 inline-flex items-center cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Easy Add Team Member Form (Expand beyond 4 anytime) */}
        <div className="lg:col-span-4 bg-white dark:bg-[#181212] border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="font-editorial text-base font-bold text-neutral-900 dark:text-neutral-100">
              Add Another Team Member
            </h2>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 leading-relaxed">
              Started with 4 seats for your core team. Add a 5th, 6th, or unlimited users anytime — they simply open the app URL and click Sign in with Google.
            </p>
          </div>

          {isAdmin ? (
            <form onSubmit={handleAddSeat} className="space-y-3">
              <div className="space-y-1">
                <label
                  htmlFor="newSeatName"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
                >
                  Team Member Name
                </label>
                <input
                  id="newSeatName"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Jordan Miller"
                  className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#110D0D] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 outline-none focus:border-[#B91C1C]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="newSeatEmail"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
                >
                  Google Sign-In Email
                </label>
                <input
                  id="newSeatEmail"
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="jordan@company.com"
                  className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#110D0D] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 outline-none focus:border-[#B91C1C]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="newSeatRole"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
                >
                  Access Role
                </label>
                <select
                  id="newSeatRole"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as TeamRole)}
                  className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#110D0D] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 outline-none"
                >
                  <option value="caller">Caller (Field &amp; Call Team)</option>
                  <option value="admin">Admin (Manage Team &amp; Training Videos)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="newSeatCounties"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
                >
                  Assigned Central Indiana Counties
                </label>
                <input
                  id="newSeatCounties"
                  value={newCounties}
                  onChange={(e) => setNewCounties(e.target.value)}
                  placeholder="Marion, Hamilton, Hendricks"
                  className="w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-[#110D0D] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100 outline-none focus:border-[#B91C1C]"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-red-600 dark:hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                Add Team Member Seat
              </button>
            </form>
          ) : (
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Only team admins can add or modify seats. Ask your admin if you need another team seat enabled.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
