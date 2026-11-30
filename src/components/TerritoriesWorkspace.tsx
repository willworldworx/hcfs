import React, { useMemo, useState } from 'react';
import { Building2, Check, Layers, MapPin, PhoneCall } from 'lucide-react';
import type { AuditedAccount, TerritorySlot, TerritoryStatus } from '../types';
import { COUNTIES } from '../data/scriptsAndSeeds';
import {
  BUSINESS_TYPE_BY_KEY,
  CENTRAL_INDIANA_COUNTIES,
  classifyBusinessType,
  getTerritoryTradeTypeKey,
} from '../data/centralIndianaGeo';
import { CentralIndianaTerritoryMap } from './CentralIndianaTerritoryMap';

interface TerritoriesWorkspaceProps {
  slots: TerritorySlot[];
  accounts: AuditedAccount[];
  darkMode: boolean;
  onUpdateSlot: (id: string, status: TerritoryStatus, partnerNotes: string) => void;
  onJumpToCountyCalls: (county: string) => void;
  onJumpToAccountCall: (company: string) => void;
}

const STATUS_META: Record<
  TerritoryStatus,
  { label: string; textClass: string; activeBtn: string }
> = {
  open: {
    label: 'Open',
    textClass: 'text-emerald-700 dark:text-emerald-400',
    activeBtn:
      'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:border-emerald-500',
  },
  pending: {
    label: 'Pending Hold',
    textClass: 'text-amber-700 dark:text-amber-400',
    activeBtn: 'bg-amber-600 text-white border-amber-600 dark:bg-amber-500 dark:border-amber-500',
  },
  claimed: {
    label: 'Claimed Exclusive',
    textClass: 'text-slate-600 dark:text-slate-400',
    activeBtn: 'bg-slate-800 text-white border-slate-800 dark:bg-slate-200 dark:text-slate-900',
  },
};

export const TerritoriesWorkspace: React.FC<TerritoriesWorkspaceProps> = ({
  slots,
  accounts,
  darkMode,
  onUpdateSlot,
  onJumpToCountyCalls,
  onJumpToAccountCall,
}) => {
  const [countyFilter, setCountyFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<TerritoryStatus | 'all'>('all');
  const [selectedSlotId, setSelectedSlotId] = useState<string>(slots[0]?.id ?? '');
  const [listView, setListView] = useState<'slots' | 'businesses'>('slots');
  const [focusedAccountCrmId, setFocusedAccountCrmId] = useState<string | null>(null);

  const counts = useMemo(() => {
    return {
      open: slots.filter((s) => s.status === 'open').length,
      pending: slots.filter((s) => s.status === 'pending').length,
      claimed: slots.filter((s) => s.status === 'claimed').length,
    };
  }, [slots]);

  const centralIndianaAccounts = useMemo(
    () =>
      accounts.filter(
        (acc) => acc.trackKey !== 'X' && Boolean(CENTRAL_INDIANA_COUNTIES[acc.county])
      ),
    [accounts]
  );

  const filteredSlots = useMemo(() => {
    return slots.filter((slot) => {
      if (countyFilter !== 'All' && slot.county !== countyFilter) return false;
      if (statusFilter !== 'all' && slot.status !== statusFilter) return false;
      return true;
    });
  }, [slots, countyFilter, statusFilter]);

  const filteredAccounts = useMemo(() => {
    return centralIndianaAccounts.filter((acc) => {
      if (countyFilter !== 'All' && acc.county !== countyFilter) return false;
      return true;
    });
  }, [centralIndianaAccounts, countyFilter]);

  const selectedSlot =
    slots.find((s) => s.id === selectedSlotId) ?? filteredSlots[0] ?? slots[0];

  const [notesDraft, setNotesDraft] = useState<string>(selectedSlot?.partnerNotes ?? '');

  const handleSelectSlot = (slot: TerritorySlot) => {
    setSelectedSlotId(slot.id);
    setNotesDraft(slot.partnerNotes);
  };

  const handleSelectCounty = (county: string) => {
    setCountyFilter(county);
    if (county !== 'All') {
      const firstCountySlot = slots.find((s) => s.county === county);
      if (firstCountySlot) {
        setSelectedSlotId(firstCountySlot.id);
        setNotesDraft(firstCountySlot.partnerNotes);
      }
    }
  };

  return (
    <div className="space-y-5">
      {/* Summary Header & KPI Row */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Central Indiana Territories
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            7 counties · 42 exclusive trade slots · {centralIndianaAccounts.length} mapped commercial
            businesses
          </p>
        </div>

        <div className="flex items-center gap-6 text-sm tabular-nums">
          <button
            type="button"
            onClick={() => setStatusFilter((prev) => (prev === 'open' ? 'all' : 'open'))}
            className={`text-left cursor-pointer transition-opacity ${
              statusFilter !== 'all' && statusFilter !== 'open' ? 'opacity-50' : ''
            }`}
          >
            <div className="text-xl font-bold text-emerald-700 dark:text-emerald-400">
              {counts.open}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Open</div>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter((prev) => (prev === 'pending' ? 'all' : 'pending'))}
            className={`text-left cursor-pointer transition-opacity ${
              statusFilter !== 'all' && statusFilter !== 'pending' ? 'opacity-50' : ''
            }`}
          >
            <div className="text-xl font-bold text-amber-700 dark:text-amber-400">
              {counts.pending}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Pending</div>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter((prev) => (prev === 'claimed' ? 'all' : 'claimed'))}
            className={`text-left cursor-pointer transition-opacity ${
              statusFilter !== 'all' && statusFilter !== 'claimed' ? 'opacity-50' : ''
            }`}
          >
            <div className="text-xl font-bold text-slate-800 dark:text-slate-200">
              {counts.claimed}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Claimed</div>
          </button>
        </div>
      </div>

      {/* Interactive Central Indiana Google Map */}
      <CentralIndianaTerritoryMap
        accounts={accounts}
        slots={slots}
        countyFilter={countyFilter}
        statusFilter={statusFilter}
        selectedSlotId={selectedSlot?.id ?? ''}
        focusedAccountCrmId={focusedAccountCrmId}
        darkMode={darkMode}
        onSelectCounty={handleSelectCounty}
        onSelectSlot={handleSelectSlot}
        onUpdateSlotStatus={onUpdateSlot}
        onJumpToCountyCalls={onJumpToCountyCalls}
        onJumpToAccountCall={onJumpToAccountCall}
        onClearFocusedAccount={() => setFocusedAccountCrmId(null)}
      />

      {/* County Filter Bar (Synchronized with Map) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto no-scrollbar">
          {['All', ...COUNTIES].map((county) => (
            <button
              key={county}
              type="button"
              onClick={() => handleSelectCounty(county)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                countyFilter === county
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {county === 'All' ? 'All Counties (42)' : county}
            </button>
          ))}
        </div>

        {statusFilter !== 'all' && (
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className="text-xs font-medium text-[#B91C1C] dark:text-red-400 hover:underline cursor-pointer"
          >
            Clear status filter
          </button>
        )}
      </div>

      {/* Main Split: 42-Slot Matrix / County Businesses + Slot Management Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-950 rounded-md border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setListView('slots')}
                className={`px-2.5 py-1 rounded text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  listView === 'slots'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Exclusive Slots ({filteredSlots.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setListView('businesses')}
                className={`px-2.5 py-1 rounded text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  listView === 'businesses'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Mapped Businesses ({filteredAccounts.length})</span>
              </button>
            </div>

            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {listView === 'slots' ? 'Exclusivity Status' : 'Click to Locate on Map'}
            </span>
          </div>

          {listView === 'slots' ? (
            filteredSlots.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No territory slots match the current filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[520px] overflow-y-auto">
                {filteredSlots.map((slot) => {
                  const isSelected = selectedSlot?.id === slot.id;
                  const meta = STATUS_META[slot.status];
                  const tradeType = BUSINESS_TYPE_BY_KEY[getTerritoryTradeTypeKey(slot.trade)];
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => handleSelectSlot(slot)}
                      className={`w-full px-4 py-3 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-red-50/70 dark:bg-red-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className="mt-1 inline-flex items-center justify-center w-5 h-5 rounded-full text-[9px] font-bold text-white shrink-0"
                          style={{ backgroundColor: tradeType.pinColor }}
                          aria-hidden="true"
                        >
                          {tradeType.glyph}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {slot.county} County · {slot.trade}
                          </div>
                          {slot.partnerNotes && (
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {slot.partnerNotes}
                            </div>
                          )}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold shrink-0 whitespace-nowrap ${meta.textClass}`}
                      >
                        {meta.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )
          ) : filteredAccounts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No businesses mapped in this county filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80 max-h-[520px] overflow-y-auto">
              {filteredAccounts.map((acc) => {
                const bType = BUSINESS_TYPE_BY_KEY[classifyBusinessType(acc.vertical)];
                return (
                  <div
                    key={acc.crmId}
                    className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setFocusedAccountCrmId(acc.crmId)}
                      className="flex items-start gap-2.5 min-w-0 text-left flex-1 cursor-pointer"
                    >
                      <span
                        className="mt-0.5 inline-flex items-center justify-center w-5 h-5 rounded-full text-[9px] font-bold text-white shrink-0"
                        style={{ backgroundColor: bType.pinColor }}
                        aria-hidden="true"
                      >
                        {bType.glyph}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {acc.company}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {acc.vertical} · {acc.county} County · {acc.location}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onJumpToAccountCall(acc.company)}
                      className="px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0 whitespace-nowrap cursor-pointer"
                    >
                      Call
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Slot Editor & Direct Outreach Jump */}
        {selectedSlot && (
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <MapPin className="w-3.5 h-3.5" />
                <span>Exclusive Territory Slot</span>
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {selectedSlot.county} County
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">{selectedSlot.trade}</p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Slot Availability Status
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['open', 'pending', 'claimed'] as TerritoryStatus[]).map((st) => {
                  const active = selectedSlot.status === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onUpdateSlot(selectedSlot.id, st, notesDraft)}
                      className={`min-h-[42px] px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        active
                          ? STATUS_META[st].activeBtn
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                      <span className="capitalize">{st}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="territoryNotes"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Partner or Hold Notes
              </label>
              <textarea
                id="territoryNotes"
                rows={4}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Record partner company name, Proof Pilot kickoff date, or hold expiration..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-[#B91C1C] dark:focus:border-red-400"
              />
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  Updated {new Date(selectedSlot.updatedAt).toLocaleDateString()}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateSlot(selectedSlot.id, selectedSlot.status, notesDraft)}
                  className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-red-600 dark:hover:bg-red-500 text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  Save Notes
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onJumpToCountyCalls(selectedSlot.county)}
                className="w-full min-h-[42px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                Dial {selectedSlot.county} County Accounts in Calls
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
