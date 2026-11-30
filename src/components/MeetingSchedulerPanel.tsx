import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { getGmailAccessToken } from '../lib/firebase';
import {
  CALENDAR_REAUTH_ERROR_CODE,
  computeAvailableTimeSlots,
  createCalendarMeetingInvite,
  fetchCalendarDayBusyEvents,
  formatMeetingDateRange,
  getLocalTimeZone,
  getNextBusinessDays,
  type CalendarBusyEvent,
  type CalendarTimeSlot,
  type ScheduledMeetingInvite,
} from '../lib/googleCalendar';

interface MeetingSchedulerPanelProps {
  companyName: string;
  contactName?: string;
  county: string;
  trade: string;
  prospectEmail: string;
  connectedEmail: string | null;
  isConnecting: boolean;
  onConnectWorkspace: () => Promise<string | null>;
  bookedInvite: ScheduledMeetingInvite | null;
  compact?: boolean;
  onInviteBooked: (invite: ScheduledMeetingInvite) => void;
  onNotify?: (message: string) => void;
}

const DURATION_OPTIONS = [15, 30, 45, 60] as const;

export const MeetingSchedulerPanel: React.FC<MeetingSchedulerPanelProps> = ({
  companyName,
  contactName,
  county,
  trade,
  prospectEmail,
  connectedEmail,
  isConnecting,
  onConnectWorkspace,
  bookedInvite,
  compact = false,
  onInviteBooked,
  onNotify,
}) => {
  const dayOptions = useMemo(() => getNextBusinessDays(5), []);
  const [expanded, setExpanded] = useState(!compact);
  const [selectedDateYmd, setSelectedDateYmd] = useState<string>(dayOptions[0]?.dateYmd || '');
  const [durationMinutes, setDurationMinutes] = useState<number>(30);
  const [meetingTitle, setMeetingTitle] = useState<string>(
    `Heritage Commercial Review: ${companyName}`
  );
  const [includeGoogleMeet, setIncludeGoogleMeet] = useState<boolean>(true);

  const [loadingSlots, setLoadingSlots] = useState(false);
  const [busyEvents, setBusyEvents] = useState<CalendarBusyEvent[]>([]);
  const [calendarTimeZone, setCalendarTimeZone] = useState<string>(() => getLocalTimeZone());
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [needsReauth, setNeedsReauth] = useState(false);

  const [pendingSlot, setPendingSlot] = useState<CalendarTimeSlot | null>(null);
  const [bookingSlot, setBookingSlot] = useState(false);

  useEffect(() => {
    setMeetingTitle(`Heritage Commercial Review: ${companyName}`);
  }, [companyName]);

  const loadAvailability = useCallback(
    async (dateYmd: string, explicitToken?: string | null) => {
      const token = explicitToken ?? getGmailAccessToken();
      if (!token || !dateYmd) return;

      setLoadingSlots(true);
      setCalendarError(null);
      setNeedsReauth(false);
      setPendingSlot(null);

      try {
        const result = await fetchCalendarDayBusyEvents(token, dateYmd);
        setBusyEvents(result.events);
        setCalendarTimeZone(result.timeZone);
      } catch (err) {
        const errCode = (err as Error & { code?: string })?.code;
        if (errCode === CALENDAR_REAUTH_ERROR_CODE) {
          setNeedsReauth(true);
        }
        setCalendarError(
          err instanceof Error ? err.message : 'Unable to load Google Calendar availability.'
        );
      } finally {
        setLoadingSlots(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!expanded) return;
    const token = getGmailAccessToken();
    if (token && selectedDateYmd) {
      void loadAvailability(selectedDateYmd, token);
    }
  }, [expanded, connectedEmail, selectedDateYmd, loadAvailability]);

  const slots = useMemo(
    () => computeAvailableTimeSlots(selectedDateYmd, busyEvents, durationMinutes),
    [selectedDateYmd, busyEvents, durationMinutes]
  );

  const openSlotCount = useMemo(() => slots.filter((s) => s.available).length, [slots]);

  const handleConnectAndLoad = async () => {
    setCalendarError(null);
    const token = await onConnectWorkspace();
    if (token && selectedDateYmd) {
      setNeedsReauth(false);
      await loadAvailability(selectedDateYmd, token);
    }
  };

  const handleConfirmBooking = async () => {
    if (!pendingSlot) return;
    const token = getGmailAccessToken();
    if (!token) {
      setNeedsReauth(true);
      setCalendarError('Connect Google Calendar & Gmail first to book this time slot.');
      return;
    }

    setBookingSlot(true);
    setCalendarError(null);
    try {
      const invite = await createCalendarMeetingInvite(token, {
        summary: meetingTitle.trim() || `Heritage Commercial Review: ${companyName}`,
        description: `Commercial growth and territory review with ${companyName} (${trade}, ${county} County, IN). Scheduled via Heritage Commercial Partners.`,
        startIso: pendingSlot.startIso,
        endIso: pendingSlot.endIso,
        durationMinutes,
        timeZone: calendarTimeZone,
        attendeeEmail: prospectEmail,
        attendeeName: contactName,
        includeGoogleMeet,
      });

      setPendingSlot(null);
      onInviteBooked(invite);
      onNotify?.(`Booked meeting on Google Calendar and inserted invite into this Gmail thread.`);
      void loadAvailability(selectedDateYmd, token);
    } catch (err) {
      const errCode = (err as Error & { code?: string })?.code;
      if (errCode === CALENDAR_REAUTH_ERROR_CODE) {
        setNeedsReauth(true);
      }
      setCalendarError(
        err instanceof Error ? err.message : 'Could not schedule Google Calendar meeting.'
      );
    } finally {
      setBookingSlot(false);
    }
  };

  const hasToken = Boolean(connectedEmail && getGmailAccessToken());
  const cleanProspectEmail = prospectEmail.trim();
  const hasValidAttendee = cleanProspectEmail.includes('@') && !cleanProspectEmail.includes(' ');

  return (
    <div className="rounded-lg dark:rounded-xs border border-red-100 dark:border-zinc-800 bg-neutral-50/70 dark:bg-[#0E0E0E] overflow-hidden">
      {/* Header Bar */}
      <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white dark:bg-[#121212] border-b border-red-100/80 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex items-center gap-2 text-left min-w-0 cursor-pointer"
        >
          <Calendar className="w-3.5 h-3.5 text-[#B91C1C] dark:text-white shrink-0" />
          <span className="text-xs font-bold text-neutral-900 dark:text-white dark:font-mono-tabular dark:uppercase dark:tracking-wider truncate">
            Meeting Scheduler · Google Calendar
          </span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-neutral-500 dark:text-zinc-400 shrink-0" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-neutral-500 dark:text-zinc-400 shrink-0" />
          )}
        </button>

        <span
          className={`text-[11px] font-semibold font-mono-tabular shrink-0 ${
            bookedInvite
              ? 'text-emerald-700 dark:text-white'
              : hasToken
                ? 'text-neutral-500 dark:text-zinc-400'
                : 'text-[#B91C1C] dark:text-zinc-400'
          }`}
        >
          {bookedInvite
            ? 'Invite Inserted'
            : hasToken
              ? `${openSlotCount} Open Slots`
              : 'Connect Calendar'}
        </span>
      </div>

      {/* Booked Invite Summary Banner (visible even when collapsed) */}
      {bookedInvite && (
        <div className="px-3.5 py-2.5 bg-emerald-50/70 dark:bg-[#141414] border-b border-emerald-200/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-start gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-white shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="font-semibold text-neutral-900 dark:text-white truncate">
                {bookedInvite.summary}
              </div>
              <div className="text-[11px] font-mono-tabular text-neutral-600 dark:text-zinc-300">
                {formatMeetingDateRange(bookedInvite)} · Attached to Gmail thread
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {bookedInvite.meetLink && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(bookedInvite.meetLink || '');
                    onNotify?.('Copied Google Meet link.');
                  } catch {
                    onNotify?.('Google Meet link ready inside email body.');
                  }
                }}
                className="text-[11px] font-semibold text-neutral-700 dark:text-zinc-200 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                Meet Link
              </button>
            )}
            {bookedInvite.htmlLink && (
              <a
                href={bookedInvite.htmlLink}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-semibold text-[#B91C1C] dark:text-white hover:underline inline-flex items-center gap-1"
              >
                <span>View Event</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      )}

      {expanded && (
        <div className="p-3.5 space-y-3">
          {!hasToken || needsReauth ? (
            <div className="rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-800 bg-white dark:bg-[#070707] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-neutral-900 dark:text-white">
                  {needsReauth
                    ? 'Reconnect Google Calendar & Gmail'
                    : 'Connect Google Calendar to Pick Live Time Slots'}
                </div>
                <p className="text-[11px] text-neutral-600 dark:text-zinc-400 leading-relaxed">
                  {calendarError ||
                    'Sign in with Google to view your open calendar slots, book a meeting invite, and automatically insert it into this Gmail thread.'}
                </p>
              </div>
              <button
                type="button"
                disabled={isConnecting}
                onClick={() => void handleConnectAndLoad()}
                className="min-h-[38px] px-3.5 py-2 rounded-lg dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {isConnecting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Calendar className="w-3.5 h-3.5" />
                )}
                <span>
                  {isConnecting
                    ? 'Connecting...'
                    : needsReauth
                      ? 'Reconnect Calendar & Gmail'
                      : 'Connect Calendar & Gmail'}
                </span>
              </button>
            </div>
          ) : (
            <>
              {/* Meeting Title & Options */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-7 space-y-1">
                  <label className="text-[11px] font-semibold text-neutral-600 dark:text-zinc-400">
                    Meeting Title
                  </label>
                  <input
                    type="text"
                    value={meetingTitle}
                    onChange={(e) => setMeetingTitle(e.target.value)}
                    className="w-full rounded-lg dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-white dark:bg-[#070707] px-2.5 py-1.5 text-xs font-medium text-neutral-900 dark:text-white outline-none focus:border-[#B91C1C] dark:focus:border-white"
                  />
                </div>
                <div className="sm:col-span-5 flex items-center justify-between sm:justify-end gap-2">
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-neutral-700 dark:text-zinc-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={includeGoogleMeet}
                      onChange={(e) => setIncludeGoogleMeet(e.target.checked)}
                      className="accent-[#B91C1C] dark:accent-white"
                    />
                    <Video className="w-3.5 h-3.5 text-neutral-500 dark:text-zinc-400" />
                    <span>Google Meet</span>
                  </label>
                  <button
                    type="button"
                    disabled={loadingSlots}
                    onClick={() => void loadAvailability(selectedDateYmd)}
                    aria-label="Refresh calendar availability"
                    className="min-h-[32px] px-2.5 py-1 rounded dark:rounded-xs border border-neutral-200 dark:border-zinc-700 bg-white dark:bg-[#070707] text-[11px] font-semibold text-neutral-700 dark:text-zinc-200 hover:bg-neutral-50 dark:hover:bg-zinc-900 dark:hover:border-white inline-flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <RefreshCw className={`w-3 h-3 ${loadingSlots ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>

              {/* Day Picker + Custom Date + Duration Selector */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {dayOptions.map((day) => {
                    const active = selectedDateYmd === day.dateYmd;
                    return (
                      <button
                        key={day.dateYmd}
                        type="button"
                        onClick={() => setSelectedDateYmd(day.dateYmd)}
                        className={`px-2.5 py-1.5 rounded-md dark:rounded-xs text-[11px] font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#B91C1C] text-white dark:bg-white dark:text-black'
                            : 'bg-white dark:bg-[#070707] border border-neutral-200 dark:border-zinc-800 text-neutral-700 dark:text-zinc-300 hover:border-red-200 dark:hover:border-zinc-600'
                        }`}
                      >
                        <span>{day.shortLabel}</span>{' '}
                        <span
                          className={`font-mono-tabular ${
                            active
                              ? 'text-red-100 dark:text-zinc-700'
                              : 'text-neutral-400 dark:text-zinc-500'
                          }`}
                        >
                          {day.subLabel}
                        </span>
                      </button>
                    );
                  })}
                  <input
                    type="date"
                    aria-label="Pick custom meeting date"
                    value={selectedDateYmd}
                    onChange={(e) => {
                      if (e.target.value) setSelectedDateYmd(e.target.value);
                    }}
                    className="px-2 py-1 rounded-md dark:rounded-xs border border-neutral-200 dark:border-zinc-800 bg-white dark:bg-[#070707] text-[11px] font-mono-tabular text-neutral-700 dark:text-zinc-200 outline-none focus:border-[#B91C1C] dark:focus:border-white"
                  />
                </div>

                <div className="inline-flex items-center gap-1 bg-white dark:bg-[#070707] border border-neutral-200 dark:border-zinc-800 rounded-md dark:rounded-xs p-0.5">
                  {DURATION_OPTIONS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        setDurationMinutes(mins);
                        setPendingSlot(null);
                      }}
                      className={`px-2 py-1 rounded dark:rounded-xs text-[11px] font-mono-tabular font-semibold cursor-pointer transition-colors ${
                        durationMinutes === mins
                          ? 'bg-neutral-900 text-white dark:bg-white dark:text-black'
                          : 'text-neutral-600 dark:text-zinc-400 hover:text-neutral-900 dark:hover:text-white'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>

              {calendarError && (
                <div className="rounded-lg dark:rounded-xs border border-red-200 dark:border-zinc-600 bg-red-50 dark:bg-[#141414] px-3 py-2 text-xs text-red-800 dark:text-zinc-200">
                  {calendarError}
                </div>
              )}

              {/* Live Slots Grid */}
              {loadingSlots ? (
                <div className="py-5 flex items-center justify-center gap-2 text-xs text-neutral-500 dark:text-zinc-400">
                  <Loader2 className="w-4 h-4 animate-spin text-[#B91C1C] dark:text-white" />
                  <span>Checking your Google Calendar availability...</span>
                </div>
              ) : slots.length === 0 ? (
                <div className="py-4 text-center text-xs text-neutral-500 dark:text-zinc-400">
                  No remaining business-hour slots on this date. Pick the next day above.
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-neutral-500 dark:text-zinc-400 font-mono-tabular">
                    <span>
                      {openSlotCount} open · {busyEvents.length} event
                      {busyEvents.length === 1 ? '' : 's'} on calendar
                    </span>
                    <span>{calendarTimeZone}</span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 max-h-40 overflow-y-auto pr-0.5">
                    {slots.map((slot) => {
                      const isPending = pendingSlot?.id === slot.id;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          disabled={!slot.available}
                          title={
                            slot.available
                              ? `${slot.label} - ${slot.endLabel}`
                              : `Busy: ${slot.conflictSummary || 'Existing event'}`
                          }
                          onClick={() => setPendingSlot(slot)}
                          className={`min-h-[34px] px-2 py-1.5 rounded-md dark:rounded-xs text-xs font-mono-tabular font-semibold border transition-colors ${
                            !slot.available
                              ? 'border-neutral-200 dark:border-zinc-900 bg-neutral-100 dark:bg-[#090909] text-neutral-400 dark:text-zinc-600 line-through cursor-not-allowed'
                              : isPending
                                ? 'border-[#B91C1C] bg-[#B91C1C] text-white dark:border-white dark:bg-white dark:text-black cursor-pointer'
                                : 'border-neutral-200 dark:border-zinc-800 bg-white dark:bg-[#070707] text-neutral-800 dark:text-zinc-200 hover:border-[#B91C1C] dark:hover:border-white cursor-pointer'
                          }`}
                        >
                          {slot.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Mandatory Explicit Confirmation Before Creating Calendar Event */}
              {pendingSlot && (
                <div className="rounded-lg dark:rounded-xs border-2 border-[#B91C1C] dark:border-white bg-red-50/80 dark:bg-[#141414] p-3.5 space-y-2.5">
                  <div className="flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#B91C1C] dark:text-white shrink-0 mt-0.5" />
                    <div className="text-xs space-y-0.5">
                      <div className="font-bold text-neutral-900 dark:text-white">
                        Confirm Google Calendar Invite
                      </div>
                      <div className="text-neutral-700 dark:text-zinc-300">
                        <strong>{meetingTitle.trim() || `Heritage Commercial Review: ${companyName}`}</strong>
                      </div>
                      <div className="font-mono-tabular text-[11px] text-neutral-700 dark:text-zinc-300 flex items-center gap-1.5">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>
                          {formatMeetingDateRange({
                            startIso: pendingSlot.startIso,
                            endIso: pendingSlot.endIso,
                            timeZone: calendarTimeZone,
                          })}{' '}
                          ({durationMinutes} min)
                        </span>
                      </div>
                      <div className="text-[11px] text-neutral-600 dark:text-zinc-400">
                        {hasValidAttendee
                          ? `Will create event on your Google Calendar, invite ${cleanProspectEmail}, and insert the invite into this Gmail thread.`
                          : 'Will create event on your Google Calendar and insert the invite details into this Gmail thread (enter a prospect email above to also send a Calendar attendee invite).'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={bookingSlot}
                      onClick={() => setPendingSlot(null)}
                      className="min-h-[34px] px-3 py-1 rounded dark:rounded-xs border border-neutral-300 dark:border-zinc-700 bg-white dark:bg-[#0B0B0B] text-xs font-semibold text-neutral-700 dark:text-zinc-300 hover:bg-neutral-50 dark:hover:bg-zinc-900 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={bookingSlot}
                      onClick={() => void handleConfirmBooking()}
                      className="min-h-[34px] px-3.5 py-1 rounded dark:rounded-xs bg-[#B91C1C] hover:bg-[#991B1B] dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-black text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      {bookingSlot ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Calendar className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {bookingSlot ? 'Booking Event...' : 'Confirm & Insert Invite'}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
