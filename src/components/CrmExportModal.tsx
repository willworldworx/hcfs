import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Layers,
  Table2,
  X,
} from 'lucide-react';
import type { AccountProgress, AuditedAccount, CallLog } from '../types';
import {
  buildCrmExport,
  CRM_PRESET_LIST,
  triggerCsvDownload,
  type CrmPresetKey,
  type ExportDatasetScope,
} from '../lib/crmExportService';

interface CrmExportModalProps {
  open: boolean;
  onClose: () => void;
  accounts: AuditedAccount[];
  callLogs: CallLog[];
  progressByCrmId: Record<string, AccountProgress>;
  defaultScope?: ExportDatasetScope;
  onMarkAccountsExported?: (crmIds: string[]) => void;
  onNotify: (message: string) => void;
}

const SCOPE_OPTIONS: {
  id: ExportDatasetScope;
  label: string;
  helper: string;
}[] = [
  {
    id: 'accountsWithCalls',
    label: 'Active Accounts + Call Context',
    helper: 'All active Indiana accounts enriched with latest call outcome, summary, deal value, and last contact date.',
  },
  {
    id: 'workedAndCustom',
    label: 'Worked & Custom Leads',
    helper: 'Only field leads and accounts with logged calls, completed stages, or locked Gmail threads.',
  },
  {
    id: 'callLogs',
    label: 'Call Logs Activity Feed',
    helper: 'One row per logged call mapped with parent account Estimated Deal Value and Last Contact Date.',
  },
];

export const CrmExportModal: React.FC<CrmExportModalProps> = ({
  open,
  onClose,
  accounts,
  callLogs,
  progressByCrmId,
  defaultScope = 'accountsWithCalls',
  onMarkAccountsExported,
  onNotify,
}) => {
  const [presetKey, setPresetKey] = useState<CrmPresetKey>('universal');
  const [scope, setScope] = useState<ExportDatasetScope>(defaultScope);
  const [includeOutOfTerritory, setIncludeOutOfTerritory] = useState(false);
  const [markAsExported, setMarkAsExported] = useState(true);
  const [inspectTab, setInspectTab] = useState<'preview' | 'mapping'>('preview');
  const [justExported, setJustExported] = useState(false);
  const [justCopied, setJustCopied] = useState(false);

  const exportResult = useMemo(
    () =>
      buildCrmExport({
        presetKey,
        scope,
        accounts,
        callLogs,
        progressByCrmId,
        includeOutOfTerritory,
      }),
    [presetKey, scope, accounts, callLogs, progressByCrmId, includeOutOfTerritory]
  );

  if (!open) return null;

  const activeMappings =
    scope === 'callLogs'
      ? exportResult.preset.callLogMappings
      : exportResult.preset.accountMappings;

  const previewRows = exportResult.rows.slice(0, 4);

  const handleDownload = () => {
    if (exportResult.rowCount === 0) {
      onNotify('No matching records available to export for this filter.');
      return;
    }
    triggerCsvDownload(exportResult.filename, exportResult.csvContent);
    if (markAsExported && onMarkAccountsExported && exportResult.exportedAccountCrmIds.length > 0) {
      onMarkAccountsExported(exportResult.exportedAccountCrmIds);
    }
    setJustExported(true);
    window.setTimeout(() => setJustExported(false), 2400);
    onNotify(
      `Exported ${exportResult.rowCount} rows formatted for ${exportResult.preset.shortName}.`
    );
  };

  const handleCopyCsv = async () => {
    if (exportResult.rowCount === 0) {
      onNotify('No matching records available to copy.');
      return;
    }
    try {
      await navigator.clipboard.writeText(exportResult.csvContent.replace(/^\uFEFF/, ''));
      setJustCopied(true);
      window.setTimeout(() => setJustCopied(false), 2200);
      onNotify(`Copied ${exportResult.rowCount}-row ${exportResult.preset.shortName} CSV to clipboard.`);
    } catch {
      onNotify('Clipboard access blocked. Use Download CRM CSV instead.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crm-export-modal-title"
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-white dark:bg-[#0B0B0B] border border-red-100 dark:border-zinc-700 rounded-xl dark:rounded-xs shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-red-100 dark:border-zinc-800 flex items-start justify-between gap-3 bg-white dark:bg-[#0E0E0E]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[#B91C1C] dark:text-zinc-300 text-xs font-semibold dark:font-mono-tabular dark:uppercase dark:tracking-wider">
              <FileSpreadsheet className="w-4 h-4 shrink-0" />
              <span>Commercial Partner CRM Export</span>
            </div>
            <h2
              id="crm-export-modal-title"
              className="font-editorial text-xl font-black tracking-tight text-neutral-900 dark:text-white mt-0.5"
            >
              One-Click Standardized CSV Export
            </h2>
            <p className="text-xs text-neutral-600 dark:text-zinc-400 mt-0.5">
              Formats accounts, call outcomes, AI call summaries, Estimated Deal Value, and Last Contact Date into RFC-4180 CSV ready for direct partner CRM import.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CRM export center"
            className="w-9 h-9 rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-700 text-neutral-600 dark:text-zinc-300 hover:bg-neutral-100 dark:hover:bg-zinc-900 dark:hover:border-white inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* 1. Target Partner CRM Preset */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-neutral-700 dark:text-zinc-300 dark:font-mono-tabular">
                1. Target Partner CRM Schema
              </span>
              <span className="text-[11px] font-mono-tabular text-neutral-500 dark:text-zinc-400">
                {exportResult.columnCount} mapped columns
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {CRM_PRESET_LIST.map((preset) => {
                const isSelected = preset.id === presetKey;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setPresetKey(preset.id)}
                    className={`text-left px-3 py-2.5 rounded-lg dark:rounded-xs border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#B91C1C] bg-red-50/70 text-[#991B1B] dark:border-white dark:bg-white dark:text-black'
                        : 'border-neutral-200 dark:border-zinc-800 bg-white dark:bg-[#0E0E0E] text-neutral-800 dark:text-zinc-200 hover:border-red-200 dark:hover:border-zinc-600'
                    }`}
                  >
                    <div className="text-xs font-bold leading-snug truncate">
                      {preset.shortName}
                    </div>
                    <div
                      className={`text-[10px] font-mono-tabular mt-0.5 ${
                        isSelected
                          ? 'text-[#B91C1C] dark:text-zinc-800'
                          : 'text-neutral-500 dark:text-zinc-500'
                      }`}
                    >
                      {(scope === 'callLogs'
                        ? preset.callLogMappings.length
                        : preset.accountMappings.length)}{' '}
                      cols
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-neutral-600 dark:text-zinc-400">
              {exportResult.preset.audience}
            </p>
          </div>

          {/* 2. Dataset Scope & Options */}
          <div className="space-y-2.5">
            <span className="text-xs font-bold uppercase tracking-wide text-neutral-700 dark:text-zinc-300 dark:font-mono-tabular block">
              2. Dataset Scope
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {SCOPE_OPTIONS.map((opt) => {
                const active = scope === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setScope(opt.id)}
                    className={`text-left p-3 rounded-lg dark:rounded-xs border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#B91C1C] bg-red-50/60 dark:border-white dark:bg-[#171717]'
                        : 'border-neutral-200 dark:border-zinc-800 bg-white dark:bg-[#0E0E0E] hover:border-red-200 dark:hover:border-zinc-600'
                    }`}
                  >
                    <div
                      className={`text-xs font-bold ${
                        active
                          ? 'text-[#991B1B] dark:text-white'
                          : 'text-neutral-900 dark:text-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </div>
                    <p className="text-[11px] text-neutral-600 dark:text-zinc-400 mt-1 leading-relaxed">
                      {opt.helper}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-neutral-700 dark:text-zinc-300">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={markAsExported}
                  onChange={(e) => setMarkAsExported(e.target.checked)}
                  className="accent-[#B91C1C] dark:accent-white w-3.5 h-3.5"
                />
                <span>Mark exported accounts as synced to CRM</span>
              </label>

              {scope !== 'callLogs' && (
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={includeOutOfTerritory}
                    onChange={(e) => setIncludeOutOfTerritory(e.target.checked)}
                    className="accent-[#B91C1C] dark:accent-white w-3.5 h-3.5"
                  />
                  <span>Include out-of-territory (Track X) accounts</span>
                </label>
              )}
            </div>
          </div>

          {/* 3. Live Readiness Metrics */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-neutral-50 dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-lg dark:rounded-xs px-3.5 py-2.5">
              <div className="text-[11px] text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase">
                Rows Ready
              </div>
              <div className="text-lg font-bold font-mono-tabular text-neutral-900 dark:text-white mt-0.5">
                {exportResult.rowCount}
              </div>
            </div>
            <div className="bg-neutral-50 dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-lg dark:rounded-xs px-3.5 py-2.5">
              <div className="text-[11px] text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase">
                Mapped Deal Value
              </div>
              <div className="text-lg font-bold font-mono-tabular text-emerald-700 dark:text-white mt-0.5">
                ${exportResult.totalEstimatedDealValue.toLocaleString()}
              </div>
            </div>
            <div className="bg-neutral-50 dark:bg-[#0E0E0E] border border-red-100 dark:border-zinc-800 rounded-lg dark:rounded-xs px-3.5 py-2.5">
              <div className="text-[11px] text-neutral-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase">
                With Contact Date
              </div>
              <div className="text-lg font-bold font-mono-tabular text-[#B91C1C] dark:text-white mt-0.5">
                {exportResult.recordsWithContactDate}{' '}
                <span className="text-xs font-normal text-neutral-500 dark:text-zinc-500">
                  / {exportResult.rowCount}
                </span>
              </div>
            </div>
          </div>

          {/* 4. Preview & Field Mapping Inspector */}
          <div className="border border-neutral-200 dark:border-zinc-800 rounded-lg dark:rounded-xs overflow-hidden bg-white dark:bg-[#0E0E0E]">
            <div className="px-3.5 py-2.5 border-b border-neutral-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 bg-neutral-50/70 dark:bg-[#121212]">
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setInspectTab('preview')}
                  className={`px-2.5 py-1 rounded dark:rounded-xs text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    inspectTab === 'preview'
                      ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black'
                      : 'text-neutral-600 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  <Table2 className="w-3.5 h-3.5" />
                  Sample Output ({Math.min(4, exportResult.rowCount)} of {exportResult.rowCount})
                </button>
                <button
                  type="button"
                  onClick={() => setInspectTab('mapping')}
                  className={`px-2.5 py-1 rounded dark:rounded-xs text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    inspectTab === 'mapping'
                      ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black'
                      : 'text-neutral-600 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  Field Mapping ({activeMappings.length})
                </button>
              </div>
              <span className="text-[11px] font-mono-tabular text-neutral-500 dark:text-zinc-400 truncate max-w-full">
                {exportResult.filename}
              </span>
            </div>

            {inspectTab === 'preview' ? (
              exportResult.rowCount === 0 ? (
                <div className="p-6 text-center text-xs text-neutral-500 dark:text-zinc-400">
                  No records match the selected dataset scope yet. Switch to Active Accounts + Call Context or log a call first.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-neutral-200 dark:border-zinc-800 bg-neutral-50 dark:bg-[#0B0B0B]">
                        {exportResult.headers.map((header, idx) => {
                          const isKey = activeMappings[idx]?.keyField;
                          return (
                            <th
                              key={header}
                              className={`px-3 py-2 font-semibold whitespace-nowrap dark:font-mono-tabular ${
                                isKey
                                  ? 'text-[#B91C1C] dark:text-white'
                                  : 'text-neutral-700 dark:text-zinc-300'
                              }`}
                            >
                              {header}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800">
                      {previewRows.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className="hover:bg-red-50/30 dark:hover:bg-zinc-900/50"
                        >
                          {row.map((cell, cIdx) => {
                            const isKey = activeMappings[cIdx]?.keyField;
                            return (
                              <td
                                key={cIdx}
                                className={`px-3 py-2 max-w-[220px] truncate font-mono-tabular ${
                                  isKey
                                    ? 'font-semibold text-neutral-900 dark:text-white'
                                    : 'text-neutral-600 dark:text-zinc-400'
                                }`}
                                title={cell}
                              >
                                {cell || '-'}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              <div className="max-h-60 overflow-y-auto divide-y divide-neutral-100 dark:divide-zinc-800">
                {activeMappings.map((mapping) => (
                  <div
                    key={`${mapping.crmHeader}-${mapping.sourceField}`}
                    className="px-3.5 py-2 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-3 items-center text-xs"
                  >
                    <div className="sm:col-span-4 font-semibold text-neutral-900 dark:text-white flex items-center gap-1.5">
                      <span>{mapping.crmHeader}</span>
                      {mapping.keyField && (
                        <span className="text-[10px] font-mono-tabular uppercase text-[#B91C1C] dark:text-zinc-300">
                          Key
                        </span>
                      )}
                    </div>
                    <div className="sm:col-span-4 font-mono-tabular text-[11px] text-neutral-600 dark:text-zinc-400 truncate">
                      {mapping.sourceField}
                    </div>
                    <div className="sm:col-span-4 text-[11px] text-neutral-500 dark:text-zinc-500">
                      {mapping.description}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Action Footer */}
        <div className="px-5 py-3.5 border-t border-red-100 dark:border-zinc-800 bg-neutral-50/70 dark:bg-[#0E0E0E] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="text-[11px] text-neutral-500 dark:text-zinc-400">
            UTF-8 BOM encoded · Formula-safe RFC-4180 CSV · ISO YYYY-MM-DD dates
          </div>
          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={() => void handleCopyCsv()}
              disabled={exportResult.rowCount === 0}
              className="min-h-[40px] px-3.5 py-2 rounded-lg dark:rounded-xs border border-neutral-300 dark:border-zinc-700 bg-white dark:bg-[#0B0B0B] text-xs font-semibold text-neutral-800 dark:text-zinc-200 hover:bg-neutral-50 dark:hover:bg-zinc-900 dark:hover:border-white disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {justCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {justCopied ? 'Copied CSV' : 'Copy CSV'}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={exportResult.rowCount === 0}
              className="min-h-[40px] px-4 py-2 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {justExported ? (
                <Check className="w-4 h-4" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              {justExported
                ? 'CSV Downloaded'
                : `Export ${exportResult.preset.shortName} CSV`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
