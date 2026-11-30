import React, { useState } from 'react';
import { Download, FileSpreadsheet, PhoneCall, ShieldCheck, UserPlus } from 'lucide-react';
import type {
  AuditedAccount,
  ClientMood,
  ROIConfig,
  ServiceTier,
  WorkProficiency,
} from '../types';
import {
  COUNTIES,
  MOOD_OPTIONS,
  PROFICIENCY_OPTIONS,
  TRADES,
} from '../data/scriptsAndSeeds';

interface RoiIntakeWorkspaceProps {
  roi: ROIConfig;
  customLeads: AuditedAccount[];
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
}

const TIER_INFO: Record<
  ServiceTier,
  { label: string; audience: string; priceSummary: string }
> = {
  proofPilot: {
    label: '30-Day Proof Pilot',
    audience: 'For testing county demand risk-free',
    priceSummary: '$1,250/mo + $200 per showed-up meeting',
  },
  commercialGrowth: {
    label: 'Commercial Growth',
    audience: 'For single-county exclusive partners',
    priceSummary: '$2,200/mo flat retainer',
  },
  midMarket: {
    label: 'Mid-Market Multi-County',
    audience: 'For multi-county regional operators',
    priceSummary: '$3,500+/mo (+ $750 per county over 2)',
  },
};

export const RoiIntakeWorkspace: React.FC<RoiIntakeWorkspaceProps> = ({
  roi,
  customLeads,
  onChangeRoi,
  onAddProspectLead,
  onExportProspectsCsv,
  onExportFull88Csv,
  onOpenCrmExport,
}) => {
  const [company, setCompany] = useState('');
  const [contact, setContact] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [county, setCounty] = useState<string>(COUNTIES[0]);
  const [vertical, setVertical] = useState<string>(TRADES[0]);
  const [mood, setMood] = useState<ClientMood>('busy');
  const [proficiency, setProficiency] = useState<WorkProficiency>('fieldOwnerSimple');

  const monthlyInvestment =
    roi.tier === 'proofPilot'
      ? 1250 + roi.monthlyMeetings * 200
      : roi.tier === 'commercialGrowth'
        ? 2200
        : 3500 + Math.max(0, roi.countyCount - 2) * 750;

  const projectedRevenue = Math.round(
    roi.monthlyMeetings * (roi.closeRatePercent / 100) * roi.avgDealValue
  );
  const netGain = projectedRevenue - monthlyInvestment;
  const roiMultiple = monthlyInvestment > 0 ? projectedRevenue / monthlyInvestment : 0;

  const handleSave = (jumpToCall: boolean) => {
    if (!company.trim() || !contact.trim()) return;
    onAddProspectLead(
      {
        company: company.trim(),
        decisionMaker: contact.trim(),
        phone: phone.trim() || '(317) 555-0100',
        email: email.trim() || 'Not listed',
        county,
        vertical,
        mood,
        proficiency,
      },
      jumpToCall
    );
    setCompany('');
    setContact('');
    setPhone('');
    setEmail('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            ROI Calculator &amp; Prospect Intake
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-zinc-400 mt-0.5">
            Model Published Rates live with commercial buyers and add new prospects straight into your Calls queue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {onOpenCrmExport && (
            <button
              type="button"
              onClick={onOpenCrmExport}
              className="min-h-[40px] px-4 py-2 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-xs font-semibold text-white dark:text-black inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Partner CRM Export
            </button>
          )}
          <button
            type="button"
            onClick={onExportFull88Csv}
            className="min-h-[40px] px-4 py-2 rounded-lg dark:rounded-xs border border-slate-300 dark:border-zinc-700 bg-white dark:bg-[#0E0E0E] text-xs font-semibold text-slate-800 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 dark:hover:border-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Quick 88-Account CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Published Rates ROI Calculator */}
        <div className="lg:col-span-7 bg-white dark:bg-[#0E0E0E] border border-slate-200 dark:border-zinc-800 rounded-xl dark:rounded-xs overflow-hidden">
          {/* Output Header Strip */}
          <div className="bg-[#991B1B] dark:bg-[#090909] dark:border-b dark:border-zinc-700 text-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs text-red-100 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase dark:tracking-wider">
                  Projected Monthly Return
                </div>
                <div className="text-sm font-medium text-white/95 dark:text-zinc-200 mt-0.5">
                  {TIER_INFO[roi.tier].label} · {TIER_INFO[roi.tier].priceSummary}
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold font-mono-tabular text-emerald-200 dark:text-white">
                  {roiMultiple.toFixed(1)}x
                </div>
                <div className="text-[11px] text-red-100 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase">
                  ROI multiple
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-3 border-t border-white/20 dark:border-zinc-800">
              <div>
                <div className="text-xs text-red-100 dark:text-zinc-400">Monthly Investment</div>
                <div className="text-lg sm:text-xl font-bold font-mono-tabular text-white mt-0.5">
                  ${monthlyInvestment.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-red-100 dark:text-zinc-400">Est. Revenue</div>
                <div className="text-lg sm:text-xl font-bold font-mono-tabular text-white mt-0.5">
                  ${projectedRevenue.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-red-100 dark:text-zinc-400">Projected Net Gain</div>
                <div
                  className={`text-lg sm:text-xl font-bold font-mono-tabular mt-0.5 ${
                    netGain >= 0
                      ? 'text-emerald-200 dark:text-white'
                      : 'text-amber-200 dark:text-zinc-400'
                  }`}
                >
                  ${netGain.toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Sliders & Tier Selection */}
          <div className="p-5 space-y-5">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-zinc-300 dark:font-mono-tabular dark:uppercase dark:tracking-wider">
                Published Service Tier
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(['proofPilot', 'commercialGrowth', 'midMarket'] as ServiceTier[]).map((tierKey) => {
                  const active = roi.tier === tierKey;
                  const info = TIER_INFO[tierKey];
                  return (
                    <button
                      key={tierKey}
                      type="button"
                      onClick={() => onChangeRoi({ ...roi, tier: tierKey })}
                      className={`text-left p-3 rounded-lg dark:rounded-xs border cursor-pointer transition-colors ${
                        active
                          ? 'border-[#B91C1C] bg-red-50/70 dark:border-white dark:bg-[#171717]'
                          : 'border-slate-200 dark:border-zinc-800 hover:bg-slate-50 dark:hover:bg-[#141414]'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {info.label}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                        {info.audience}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {roi.tier === 'midMarket' && (
              <div className="flex items-center justify-between gap-3 py-2 border-y border-slate-100 dark:border-zinc-800">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    Central Indiana Counties Covered
                  </div>
                  <div className="text-xs text-slate-500 dark:text-zinc-400">
                    Base covers 2 counties; each additional county adds $750/mo.
                  </div>
                </div>
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeRoi({ ...roi, countyCount: Math.max(2, roi.countyCount - 1) })
                    }
                    className="w-9 h-9 rounded-lg dark:rounded-xs border border-slate-300 dark:border-zinc-700 dark:bg-[#141414] dark:text-white dark:hover:border-white font-bold cursor-pointer"
                  >
                    -
                  </button>
                  <span className="w-8 text-center font-mono-tabular font-bold text-sm dark:text-white">
                    {roi.countyCount}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeRoi({ ...roi, countyCount: Math.min(7, roi.countyCount + 1) })
                    }
                    className="w-9 h-9 rounded-lg dark:rounded-xs border border-slate-300 dark:border-zinc-700 dark:bg-[#141414] dark:text-white dark:hover:border-white font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-700 dark:text-zinc-300">
                    Average Commercial Job Value
                  </span>
                  <span className="font-mono-tabular text-sm text-[#B91C1C] dark:text-white">
                    ${roi.avgDealValue.toLocaleString()}
                  </span>
                </div>
                <input
                  type="range"
                  min={5000}
                  max={150000}
                  step={2500}
                  value={roi.avgDealValue}
                  onChange={(e) =>
                    onChangeRoi({ ...roi, avgDealValue: Number(e.target.value) })
                  }
                  className="w-full accent-[#B91C1C] dark:accent-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-700 dark:text-zinc-300">
                    Showed-Up Commercial Meetings / Month
                  </span>
                  <span className="font-mono-tabular text-sm text-[#B91C1C] dark:text-white">
                    {roi.monthlyMeetings} meetings
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={12}
                  step={1}
                  value={roi.monthlyMeetings}
                  onChange={(e) =>
                    onChangeRoi({ ...roi, monthlyMeetings: Number(e.target.value) })
                  }
                  className="w-full accent-[#B91C1C] dark:accent-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-700 dark:text-zinc-300">
                    Expected Bid Close Rate
                  </span>
                  <span className="font-mono-tabular text-sm text-[#B91C1C] dark:text-white">
                    {roi.closeRatePercent}%
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={60}
                  step={5}
                  value={roi.closeRatePercent}
                  onChange={(e) =>
                    onChangeRoi({ ...roi, closeRatePercent: Number(e.target.value) })
                  }
                  className="w-full accent-[#B91C1C] dark:accent-white"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-zinc-800 flex items-start gap-2.5 text-xs text-slate-600 dark:text-zinc-400">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-white shrink-0 mt-0.5" />
              <span>
                <strong className="text-slate-900 dark:text-white">
                  45-Day Make-Money Refund Guarantee
                </strong>{' '}
                and 1-partner-per-trade-per-county exclusivity included on all Published Rates.
              </span>
            </div>
          </div>
        </div>

        {/* Right: Quick Offline Prospect Intake + Added Leads List */}
        <div className="lg:col-span-5 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSave(false);
            }}
            className="bg-white dark:bg-[#0E0E0E] border border-slate-200 dark:border-zinc-800 rounded-xl dark:rounded-xs p-5 space-y-3.5"
          >
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Add New Prospect to Call Queue
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                Saved locally and synced immediately to Calls and CSV export.
              </p>
            </div>

            <input
              required
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Company Name"
              className="w-full rounded-lg dark:rounded-xs border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#070707] px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                required
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="Decision Maker Name"
                className="w-full rounded-lg dark:rounded-xs border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#070707] px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
              />
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone (317) 555-0100"
                className="w-full rounded-lg dark:rounded-xs border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#070707] px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
              />
            </div>

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address (Optional)"
              className="w-full rounded-lg dark:rounded-xs border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#070707] px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={county}
                onChange={(e) => setCounty(e.target.value)}
                className="w-full rounded-lg dark:rounded-xs border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#070707] px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
              >
                {COUNTIES.map((c) => (
                  <option key={c} value={c}>
                    {c} County
                  </option>
                ))}
              </select>
              <select
                value={vertical}
                onChange={(e) => setVertical(e.target.value)}
                className="w-full rounded-lg dark:rounded-xs border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#070707] px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
              >
                {TRADES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={mood}
                onChange={(e) => setMood(e.target.value as ClientMood)}
                className="w-full rounded-lg dark:rounded-xs border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#070707] px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
              >
                {MOOD_OPTIONS.map((m) => (
                  <option key={m.id} value={m.id}>
                    Mood: {m.short}
                  </option>
                ))}
              </select>
              <select
                value={proficiency}
                onChange={(e) => setProficiency(e.target.value as WorkProficiency)}
                className="w-full rounded-lg dark:rounded-xs border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#070707] px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
              >
                {PROFICIENCY_OPTIONS.map((p) => (
                  <option key={p.id} value={p.id}>
                    Style: {p.short}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <button
                type="submit"
                className="flex-1 min-h-[42px] px-4 py-2 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                Save Prospect
              </button>
              <button
                type="button"
                onClick={() => handleSave(true)}
                className="min-h-[42px] px-4 py-2 rounded-lg dark:rounded-xs bg-emerald-700 hover:bg-emerald-800 dark:bg-[#171717] dark:hover:bg-zinc-800 dark:border dark:border-zinc-600 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                Save &amp; Call
              </button>
            </div>
          </form>

          {/* Recently Added Field Leads */}
          <div className="bg-white dark:bg-[#0E0E0E] border border-slate-200 dark:border-zinc-800 rounded-xl dark:rounded-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white dark:font-mono-tabular dark:uppercase dark:tracking-wider">
                Added Field Leads ({customLeads.length})
              </span>
              <button
                type="button"
                onClick={onExportProspectsCsv}
                className="text-xs font-semibold text-[#B91C1C] dark:text-white hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Leads CSV
              </button>
            </div>

            {customLeads.length === 0 ? (
              <div className="p-5 text-xs text-slate-500 dark:text-zinc-400">
                New field prospects added here appear at the top of your Calls queue.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-zinc-800">
                {customLeads.map((lead) => (
                  <div
                    key={lead.crmId}
                    className="px-4 py-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-white truncate">
                        {lead.company}
                      </div>
                      <div className="text-slate-500 dark:text-zinc-400 truncate">
                        {lead.decisionMaker} · {lead.county} Co. · {lead.vertical}
                      </div>
                    </div>
                    <span
                      className={`font-semibold dark:font-mono-tabular shrink-0 ${
                        lead.exportedToCRM
                          ? 'text-emerald-700 dark:text-white'
                          : 'text-amber-700 dark:text-zinc-400'
                      }`}
                    >
                      {lead.exportedToCRM ? 'Exported' : 'Ready'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
