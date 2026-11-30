import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  Layers,
  LineChart,
  Maximize2,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  AuditedAccount,
  ClientMood,
  PortfolioItem,
  ROIConfig,
  WorkProficiency,
} from '../types';
import { PORTFOLIO_ITEMS } from '../data/scriptsAndSeeds';
import { RoiIntakeWorkspace } from './RoiIntakeWorkspace';

export type PortfolioSection = 'showcase' | 'roi';

interface PortfolioWorkspaceProps {
  accounts: AuditedAccount[];
  roi: ROIConfig;
  customLeads: AuditedAccount[];
  activeSection: PortfolioSection;
  onChangeSection: (section: PortfolioSection) => void;
  onChangeRoi: (next: ROIConfig) => void;
  onAddProspectLead: (
    lead: {
      company: string;
      decisionMaker: string;
      phone: string;
      email: string;
      county: string;
      vertical: string;
      mood: ClientMood;
      proficiency: WorkProficiency;
    },
    jumpToCall: boolean
  ) => void;
  onExportProspectsCsv: () => void;
  onExportFull88Csv: () => void;
  onOpenCrmExport?: () => void;
  onNotify: (msg: string) => void;
}

export const PortfolioWorkspace: React.FC<PortfolioWorkspaceProps> = ({
  accounts,
  roi,
  customLeads,
  activeSection,
  onChangeSection,
  onChangeRoi,
  onAddProspectLead,
  onExportProspectsCsv,
  onExportFull88Csv,
  onOpenCrmExport,
  onNotify,
}) => {
  const [filter, setFilter] = useState<string>('All');
  const [previewItem, setPreviewItem] = useState<PortfolioItem | null>(null);
  const [previewMode, setPreviewMode] = useState<'offline' | 'live'>('offline');

  const categories = [
    'All',
    'Flagship',
    'Commercial Roofing',
    'Commercial HVAC & Mechanical',
    'All Trades',
  ];

  const visibleItems = PORTFOLIO_ITEMS.filter(
    (item) => filter === 'All' || item.trade === filter
  );

  const syncedNoteAccounts = useMemo(
    () =>
      accounts
        .filter((a) => Boolean(a.notes && a.notes.trim().length > 0))
        .sort(
          (a, b) =>
            (Date.parse(b.notesSyncedAt || '') || 0) -
            (Date.parse(a.notesSyncedAt || '') || 0)
        ),
    [accounts]
  );

  const handleCopyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      onNotify(`Copied link: ${url}`);
    } catch {
      onNotify(`Share link ready: ${url}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Heritage Commercial Partners Portfolio
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400 mt-0.5">
            Offline-ready trade demonstrations, live synced account notes, ROI modeling, and field prospect intake.
          </p>
        </div>

        {/* Portfolio / ROI & Intake Sub-View Switcher */}
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0E0E0E] border border-slate-200 dark:border-zinc-800 rounded-lg dark:rounded-xs w-fit shrink-0">
          <button
            type="button"
            onClick={() => onChangeSection('showcase')}
            className={`px-3 py-1.5 rounded-md dark:rounded-xs text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeSection === 'showcase'
                ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black shadow-xs'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Portfolio &amp; Notes</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeSection('roi')}
            className={`px-3 py-1.5 rounded-md dark:rounded-xs text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              activeSection === 'roi'
                ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black shadow-xs'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <LineChart className="w-3.5 h-3.5" />
            <span>ROI &amp; Intake</span>
          </button>
        </div>
      </div>

      {activeSection === 'roi' ? (
        <RoiIntakeWorkspace
          roi={roi}
          customLeads={customLeads}
          onChangeRoi={onChangeRoi}
          onAddProspectLead={onAddProspectLead}
          onExportProspectsCsv={onExportProspectsCsv}
          onExportFull88Csv={onExportFull88Csv}
          onOpenCrmExport={onOpenCrmExport}
        />
      ) : (
        <>
      {/* Interactive Category Filter */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0E0E0E] border border-slate-200 dark:border-zinc-800 rounded-lg dark:rounded-xs overflow-x-auto no-scrollbar w-fit max-w-full">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-3 py-1.5 rounded-md dark:rounded-xs text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              filter === cat
                ? 'bg-white dark:bg-white text-slate-900 dark:text-black font-semibold shadow-xs'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Portfolio Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {visibleItems.map((item) => (
          <article
            key={item.id}
            className="bg-white dark:bg-[#0E0E0E] border border-slate-200 dark:border-zinc-800 rounded-xl dark:rounded-xs overflow-hidden flex flex-col justify-between"
          >
            <div>
              {/* Broadsheet Editorial Preview Plate */}
              <div className="bg-[#991B1B] dark:bg-[#090909] text-white p-6 border-b border-red-900/20 dark:border-zinc-800">
                <div className="flex items-center justify-between text-[11px] text-red-100 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase dark:tracking-wider">
                  <span>{item.trade}</span>
                  <span>Offline Snapshot Ready</span>
                </div>
                <h2 className="font-editorial text-2xl font-bold mt-2 leading-snug text-balance text-white">
                  {item.title}
                </h2>
                <p className="text-xs text-red-50/90 dark:text-zinc-400 mt-2 leading-relaxed">
                  {item.summary}
                </p>
              </div>

              {/* Highlights List */}
              <div className="p-5 space-y-2.5">
                <ul className="space-y-2 text-xs text-slate-700 dark:text-zinc-300">
                  {item.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-600 dark:text-white shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Card Actions */}
            <div className="px-5 py-4 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setPreviewItem(item);
                  setPreviewMode('offline');
                }}
                className="flex-1 min-h-[40px] px-4 py-2 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                Open Full-Screen Demo
              </button>

              <button
                type="button"
                onClick={() => handleCopyLink(item.url)}
                aria-label={`Copy share link for ${item.title}`}
                className="min-h-[40px] px-3.5 py-2 rounded-lg dark:rounded-xs border border-slate-300 dark:border-zinc-700 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 dark:hover:border-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                Share
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Real-Time Synced Account Portfolio Notes */}
      <section className="bg-white dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-xl dark:rounded-xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-red-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#B91C1C] dark:text-white shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white dark:font-mono-tabular dark:uppercase dark:tracking-wider">
              Live Synced Account Notes ({syncedNoteAccounts.length})
            </h2>
          </div>
          <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-zinc-400">
            Updated in real time from Calls Sync Notes
          </span>
        </div>

        {syncedNoteAccounts.length === 0 ? (
          <div className="p-5 text-xs text-slate-500 dark:text-zinc-400">
            Use the Sync Notes button in Calls to push live call notes into an account record. Synced notes appear here automatically.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-zinc-800">
            {syncedNoteAccounts.map((acc) => (
              <div key={acc.crmId} className="px-5 py-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {acc.company}
                    </span>
                    <span className="text-slate-400 dark:text-zinc-600">·</span>
                    <span className="text-slate-600 dark:text-zinc-400">
                      {acc.vertical} · {acc.county} County
                    </span>
                  </div>
                  <span className="text-[11px] font-mono-tabular text-[#B91C1C] dark:text-zinc-400">
                    {acc.notesSyncedAt
                      ? `Synced ${new Date(acc.notesSyncedAt).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}`
                      : 'Synced'}
                  </span>
                </div>
                <p className="text-xs text-slate-700 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed">
                  {acc.notes}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
        </>
      )}

      {/* Full-Screen Portfolio Demo Modal */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewItem.title}
          className="fixed inset-0 z-50 bg-slate-950/70 dark:bg-black/85 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
        >
          <div className="w-full max-w-4xl max-h-[90vh] bg-white dark:bg-[#0E0E0E] border border-slate-200 dark:border-zinc-700 rounded-2xl dark:rounded-xs overflow-hidden flex flex-col shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {previewItem.title}
                </div>
                <div className="text-xs text-slate-500 dark:text-zinc-400 dark:font-mono-tabular truncate">
                  {previewItem.url}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-[#070707] dark:border dark:border-zinc-800 rounded-lg dark:rounded-xs text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('offline')}
                    className={`px-3 py-1 rounded-md dark:rounded-xs cursor-pointer transition-colors ${
                      previewMode === 'offline'
                        ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs'
                        : 'text-slate-600 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    Offline Broadsheet
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('live')}
                    className={`px-3 py-1 rounded-md dark:rounded-xs cursor-pointer transition-colors ${
                      previewMode === 'live'
                        ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs'
                        : 'text-slate-600 dark:text-zinc-400 dark:hover:text-white'
                    }`}
                  >
                    Live URL Details
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  aria-label="Close demo preview"
                  className="min-h-[36px] min-w-[36px] rounded-lg dark:rounded-xs text-slate-500 dark:text-zinc-400 hover:bg-slate-100 dark:hover:bg-zinc-900 dark:hover:text-white inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {previewMode === 'offline' ? (
                /* Offline Broadsheet Presentation Layout */
                <div className="border border-slate-200 dark:border-zinc-800 rounded-xl dark:rounded-xs overflow-hidden">
                  <div className="bg-[#991B1B] dark:bg-[#090909] dark:border-b dark:border-zinc-700 text-white p-8 space-y-3">
                    <div className="text-xs tracking-wide text-red-100 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase">
                      Heritage Commercial Partners · Central Indiana
                    </div>
                    <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-balance text-white">
                      {previewItem.title}
                    </h2>
                    <p className="text-sm text-red-50/90 dark:text-zinc-400 max-w-2xl leading-relaxed">
                      {previewItem.summary}
                    </p>
                  </div>

                  <div className="p-6 sm:p-8 bg-white dark:bg-[#070707] grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-slate-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase">
                        30-Day Proof Pilot
                      </div>
                      <div className="text-xl font-bold font-mono-tabular text-slate-900 dark:text-white">
                        $1,250/mo
                      </div>
                      <p className="text-xs text-slate-600 dark:text-zinc-400">
                        Plus $200 per showed-up commercial estimate meeting.
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-slate-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase">
                        Commercial Growth
                      </div>
                      <div className="text-xl font-bold font-mono-tabular text-slate-900 dark:text-white">
                        $2,200/mo
                      </div>
                      <p className="text-xs text-slate-600 dark:text-zinc-400">
                        Flat monthly retainer with full county exclusivity.
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-slate-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase">
                        Mid-Market Multi-County
                      </div>
                      <div className="text-xl font-bold font-mono-tabular text-slate-900 dark:text-white">
                        $3,500+/mo
                      </div>
                      <p className="text-xs text-slate-600 dark:text-zinc-400">
                        Multi-county expansion across Marion, Hamilton, Hendricks, and surrounding counties.
                      </p>
                    </div>
                  </div>

                  <div className="px-6 sm:px-8 py-4 bg-slate-50 dark:bg-[#0E0E0E] border-t border-slate-200 dark:border-zinc-800 flex items-center gap-2.5 text-xs text-slate-700 dark:text-zinc-300">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-white shrink-0" />
                    <span>
                      Backed by the 45-Day Make-Money Refund Guarantee and strict 1-partner-per-trade-per-county protection.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="border border-slate-200 dark:border-zinc-800 dark:bg-[#070707] rounded-xl dark:rounded-xs p-6 space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      Live Published Destination
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-zinc-400">
                      Open the live site in a browser tab or copy the URL directly into your 15-minute post-call follow-up message.
                    </p>
                  </div>
                  <div className="font-mono-tabular text-sm text-[#B91C1C] dark:text-white break-all">
                    {previewItem.url}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={previewItem.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-4 py-2 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Live Site
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyLink(previewItem.url)}
                      className="min-h-[40px] px-4 py-2 rounded-lg dark:rounded-xs border border-slate-300 dark:border-zinc-700 dark:hover:border-white text-xs font-semibold text-slate-800 dark:text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Copy Share Link
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
