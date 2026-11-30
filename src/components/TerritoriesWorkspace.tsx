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
    textClass: 'text-emerald-700 dark:text-white',
    activeBtn:
      'bg-emerald-600 text-white border-emerald-600 dark:bg-white dark:text-black dark:border-white',
  },
  pending: {
    label: 'Pending Hold',
    textClass: 'text-amber-700 dark:text-zinc-300',
    activeBtn:
      'bg-amber-600 text-white border-amber-600 dark:bg-zinc-200 dark:text-black dark:border-zinc-200',
  },
  claimed: {
    label: 'Claimed Exclusive',
    textClass: 'text-slate-600 dark:text-zinc-500',
    activeBtn:
      'bg-slate-800 text-white border-slate-800 dark:bg-zinc-700 dark:text-white dark:border-zinc-500',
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
  const [listView, setListView] = useState<'slots' | 'businesses'>('businesses');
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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Central Indiana Territories
          </h1>
          <p className="text-sm text-slate-600 dark:text-zinc-400 mt-0.5">
            7 counties · {centralIndianaAccounts.length} mapped commercial businesses · Select any location on the map or below to dial directly in Calls &amp; Sprints
          </p>
        </div>

        <div className="flex items-center gap-6 text-sm tabular-nums dark:font-mono-tabular">
          <button
            type="button"
            onClick={() => setStatusFilter((prev) => (prev === 'open' ? 'all' : 'open'))}
            className={`text-left cursor-pointer transition-opacity ${
              statusFilter !== 'all' && statusFilter !== 'open' ? 'opacity-50' : ''
            }`}
          >
            <div className="text-xl font-bold text-emerald-700 dark:text-white">
              {counts.open}
            </div>
            <div className="text-xs text-slate-500 dark:text-zinc-400">Open</div>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter((prev) => (prev === 'pending' ? 'all' : 'pending'))}
            className={`text-left cursor-pointer transition-opacity ${
              statusFilter !== 'all' && statusFilter !== 'pending' ? 'opacity-50' : ''
            }`}
          >
            <div className="text-xl font-bold text-amber-700 dark:text-zinc-300">
              {counts.pending}
            </div>
            <div className="text-xs text-slate-500 dark:text-zinc-400">Pending</div>
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter((prev) => (prev === 'claimed' ? 'all' : 'claimed'))}
            className={`text-left cursor-pointer transition-opacity ${
              statusFilter !== 'all' && statusFilter !== 'claimed' ? 'opacity-50' : ''
            }`}
          >
            <div className="text-xl font-bold text-slate-800 dark:text-zinc-400">
              {counts.claimed}
            </div>
            <div className="text-xs text-slate-500 dark:text-zinc-400">Claimed</div>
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
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0E0E0E] border border-slate-200 dark:border-zinc-800 rounded-lg dark:rounded-xs overflow-x-auto no-scrollbar">
          {['All', ...COUNTIES].map((county) => (
            <button
              key={county}
              type="button"
              onClick={() => handleSelectCounty(county)}
              className={`px-3 py-1.5 rounded-md dark:rounded-xs text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                countyFilter === county
                  ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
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
            className="text-xs font-medium text-[#B91C1C] dark:text-white hover:underline cursor-pointer"
          >
            Clear status filter
          </button>
        )}
      </div>

      {/* Main Split: 42-Slot Matrix / County Businesses + Slot Management Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 bg-white dark:bg-[#0E0E0E] border border-slate-200 dark:border-zinc-800 rounded-xl dark:rounded-xs overflow-hidden">
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-[#070707] rounded-md dark:rounded-xs border border-slate-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setListView('slots')}
                className={`px-2.5 py-1 rounded dark:rounded-xs text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  listView === 'slots'
                    ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Exclusive Slots ({filteredSlots.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setListView('businesses')}
                className={`px-2.5 py-1 rounded dark:rounded-xs text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  listView === 'businesses'
                    ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs'
                    : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Mapped Businesses ({filteredAccounts.length})</span>
              </button>
            </div>

            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400 dark:font-mono-tabular">
              {listView === 'slots' ? 'Exclusivity Status' : 'Click to Locate on Map'}
            </span>
          </div>

          {listView === 'slots' ? (
            filteredSlots.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-zinc-400">
                No territory slots match the current filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-zinc-800/90 max-h-[520px] overflow-y-auto">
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
                          ? 'bg-red-50/70 dark:bg-[#171717] dark:border-l-2 dark:border-white'
                          : 'hover:bg-slate-50 dark:hover:bg-zinc-900/70'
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
                          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {slot.county} County · {slot.trade}
                          </div>
                          {slot.partnerNotes && (
                            <div className="text-xs text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                              {slot.partnerNotes}
                            </div>
                          )}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold dark:font-mono-tabular shrink-0 whitespace-nowrap ${meta.textClass}`}
                      >
                        {meta.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )
          ) : filteredAccounts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-zinc-400">
              No businesses mapped in this county filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-zinc-800/90 max-h-[520px] overflow-y-auto">
              {filteredAccounts.map((acc) => {
                const bType = BUSINESS_TYPE_BY_KEY[classifyBusinessType(acc.vertical)];
                return (
                  <div
                    key={acc.crmId}
                    className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-zinc-900/70 transition-colors"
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
                        <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {acc.company}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                          {acc.vertical} · {acc.county} County · {acc.location}
                        </div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onJumpToAccountCall(acc.company)}
                      className="px-2.5 py-1.5 rounded-md dark:rounded-xs border border-slate-200 dark:border-zinc-700 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-semibold text-slate-700 dark:text-white shrink-0 whitespace-nowrap cursor-pointer"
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
          <div className="lg:col-span-5 bg-white dark:bg-[#0E0E0E] border border-slate-200 dark:border-zinc-800 rounded-xl dark:rounded-xs p-5 space-y-5">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-zinc-400 dark:font-mono-tabular dark:uppercase">
                <MapPin className="w-3.5 h-3.5" />
                <span>Exclusive Territory Slot</span>
              </div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {selectedSlot.county} County
              </h2>
              <p className="text-sm text-slate-600 dark:text-zinc-400">{selectedSlot.trade}</p>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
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
                      className={`min-h-[42px] px-3 py-2 rounded-lg dark:rounded-xs border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        active
                          ? STATUS_META[st].activeBtn
                          : 'border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900'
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
                className="block text-xs font-semibold text-slate-700 dark:text-zinc-300"
              >
                Partner or Hold Notes
              </label>
              <textarea
                id="territoryNotes"
                rows={4}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="Record partner company name, Proof Pilot kickoff date, or hold expiration..."
                className="w-full rounded-lg dark:rounded-xs border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-[#070707] px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
              />
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-slate-500 dark:text-zinc-500 tabular-nums dark:font-mono-tabular">
                  Updated {new Date(selectedSlot.updatedAt).toLocaleDateString()}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateSlot(selectedSlot.id, selectedSlot.status, notesDraft)}
                  className="min-h-[38px] px-4 py-1.5 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold cursor-pointer transition-colors"
                >
                  Save Notes
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => onJumpToCountyCalls(selectedSlot.county)}
                className="w-full min-h-[42px] px-4 py-2 rounded-lg dark:rounded-xs border border-slate-300 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-900 dark:hover:border-white text-xs font-semibold text-slate-800 dark:text-white inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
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
