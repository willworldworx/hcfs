import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Maximize2, ShieldCheck, X } from 'lucide-react';
import type { PortfolioItem } from '../types';
import { PORTFOLIO_ITEMS } from '../data/scriptsAndSeeds';

interface PortfolioWorkspaceProps {
  onNotify: (msg: string) => void;
}

export const PortfolioWorkspace: React.FC<PortfolioWorkspaceProps> = ({ onNotify }) => {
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
          <h1 className="font-editorial text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Heritage Commercial Partners Portfolio
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            The Crossroads of Commercial Growth · Offline-ready broadsheet and trade demonstrations for closing meetings.
          </p>
        </div>
      </div>

      {/* Interactive Category Filter */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto no-scrollbar w-fit max-w-full">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
              filter === cat
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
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
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
          >
            <div>
              {/* Broadsheet Editorial Preview Plate */}
              <div className="bg-[#991B1B] dark:bg-[#7F1D1D] text-white p-6 border-b border-red-900/20">
                <div className="flex items-center justify-between text-[11px] text-red-100">
                  <span>{item.trade}</span>
                  <span>Offline Snapshot Ready</span>
                </div>
                <h2 className="font-editorial text-2xl font-bold mt-2 leading-snug text-balance">
                  {item.title}
                </h2>
                <p className="text-xs text-red-50/90 mt-2 leading-relaxed">{item.summary}</p>
              </div>

              {/* Highlights List */}
              <div className="p-5 space-y-2.5">
                <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  {item.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Card Actions */}
            <div className="px-5 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setPreviewItem(item);
                  setPreviewMode('offline');
                }}
                className="flex-1 min-h-[40px] px-4 py-2 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-red-600 dark:hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                Open Full-Screen Demo
              </button>

              <button
                type="button"
                onClick={() => handleCopyLink(item.url)}
                aria-label={`Copy share link for ${item.title}`}
                className="min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Share
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Full-Screen Portfolio Demo Modal */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewItem.title}
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
        >
          <div className="w-full max-w-4xl max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden flex flex-col shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  {previewItem.title}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {previewItem.url}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('offline')}
                    className={`px-3 py-1 rounded-md cursor-pointer ${
                      previewMode === 'offline'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Offline Broadsheet
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('live')}
                    className={`px-3 py-1 rounded-md cursor-pointer ${
                      previewMode === 'live'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Live URL Details
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  aria-label="Close demo preview"
                  className="min-h-[36px] min-w-[36px] rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {previewMode === 'offline' ? (
                /* Offline Broadsheet Presentation Layout */
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="bg-[#991B1B] text-white p-8 space-y-3">
                    <div className="text-xs tracking-wide text-red-100">
                      Heritage Commercial Partners · Central Indiana
                    </div>
                    <h2 className="font-editorial text-3xl sm:text-4xl font-bold text-balance">
                      {previewItem.title}
                    </h2>
                    <p className="text-sm text-red-50/90 max-w-2xl leading-relaxed">
                      {previewItem.summary}
                    </p>
                  </div>

                  <div className="p-6 sm:p-8 bg-white dark:bg-slate-950 grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        30-Day Proof Pilot
                      </div>
                      <div className="text-xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
                        $1,250/mo
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Plus $200 per showed-up commercial estimate meeting.
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Commercial Growth
                      </div>
                      <div className="text-xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
                        $2,200/mo
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Flat monthly retainer with full county exclusivity.
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Mid-Market Multi-County
                      </div>
                      <div className="text-xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
                        $3,500+/mo
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        Multi-county expansion across Marion, Hamilton, Hendricks, and surrounding counties.
                      </p>
                    </div>
                  </div>

                  <div className="px-6 sm:px-8 py-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>
                      Backed by the 45-Day Make-Money Refund Guarantee and strict 1-partner-per-trade-per-county protection.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Live Published Destination
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Open the live site in a browser tab or copy the URL directly into your 15-minute post-call follow-up message.
                    </p>
                  </div>
                  <div className="font-mono-tabular text-sm text-[#B91C1C] dark:text-red-400 break-all">
                    {previewItem.url}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={previewItem.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-4 py-2 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Open Live Site
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopyLink(previewItem.url)}
                      className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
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
