export const CALENDAR_REAUTH_ERROR_CODE = 'CALENDAR_REAUTH_REQUIRED';

export interface CalendarBusyEvent {
  id: string;
  summary: string;
  startMs: number;
  endMs: number;
  allDay: boolean;
}

export interface CalendarTimeSlot {
  id: string;
  startIso: string;
  endIso: string;
  startMs: number;
  endMs: number;
  label: string;
  endLabel: string;
  available: boolean;
  conflictSummary?: string;
}

export interface ScheduledMeetingInvite {
  eventId: string;
  summary: string;
  description: string;
  startIso: string;
  endIso: string;
  timeZone: string;
  durationMinutes: number;
  attendeeEmail?: string;
  attendeeName?: string;
  htmlLink?: string;
  meetLink?: string;
}

export interface DayOption {
  dateYmd: string;
  shortLabel: string;
  subLabel: string;
}

interface GoogleCalendarEventItem {
  id?: string;
  summary?: string;
  status?: string;
  transparency?: string;
  start?: { dateTime?: string; date?: string; timeZone?: string };
  end?: { dateTime?: string; date?: string; timeZone?: string };
}

interface GoogleCalendarListResponse {
  timeZone?: string;
  items?: GoogleCalendarEventItem[];
}

interface GoogleCalendarCreateResponse {
  id?: string;
  summary?: string;
  description?: string;
  htmlLink?: string;
  hangoutLink?: string;
  conferenceData?: {
    entryPoints?: Array<{ entryPointType?: string; uri?: string }>;
  };
  start?: { dateTime?: string; timeZone?: string };
  end?: { dateTime?: string; timeZone?: string };
}

export function getLocalTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Indiana/Indianapolis';
  } catch {
    return 'America/Indiana/Indianapolis';
  }
}

export function toLocalDateYmd(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function getNextBusinessDays(count = 5): DayOption[] {
  const days: DayOption[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayYmd = toLocalDateYmd(today);

  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const tomorrowYmd = toLocalDateYmd(tomorrow);

  const cursor = new Date(today);
  let safety = 0;
  while (days.length < count && safety < 21) {
    const dow = cursor.getDay();
    if (dow !== 0 && dow !== 6) {
      const ymd = toLocalDateYmd(cursor);
      const shortLabel =
        ymd === todayYmd
          ? 'Today'
          : ymd === tomorrowYmd
            ? 'Tomorrow'
            : cursor.toLocaleDateString([], { weekday: 'short' });
      const subLabel = cursor.toLocaleDateString([], { month: 'short', day: 'numeric' });
      days.push({ dateYmd: ymd, shortLabel, subLabel });
    }
    cursor.setDate(cursor.getDate() + 1);
    safety += 1;
  }
  return days;
}

function parseYmdBounds(dateYmd: string): { dayStart: Date; dayEnd: Date } {
  const [y, m, d] = dateYmd.split('-').map((v) => Number(v));
  const dayStart = new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
  const dayEnd = new Date(y, (m || 1) - 1, d || 1, 23, 59, 59, 999);
  return { dayStart, dayEnd };
}

export async function fetchCalendarDayBusyEvents(
  accessToken: string,
  dateYmd: string
): Promise<{ events: CalendarBusyEvent[]; timeZone: string }> {
  const { dayStart, dayEnd } = parseYmdBounds(dateYmd);
  const params = new URLSearchParams({
    timeMin: dayStart.toISOString(),
    timeMax: dayEnd.toISOString(),
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '50',
  });

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (res.status === 401 || res.status === 403) {
    const err = new Error(
      'Google Calendar permission is required. Click Reconnect Calendar & Gmail to grant access.'
    );
    (err as Error & { code?: string }).code = CALENDAR_REAUTH_ERROR_CODE;
    throw err;
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Calendar lookup failed (${res.status}): ${text || res.statusText}`);
  }

  const data = (await res.json()) as GoogleCalendarListResponse;
  const items = data.items ?? [];
  const busy: CalendarBusyEvent[] = [];

  for (const item of items) {
    if (item.status === 'cancelled' || item.transparency === 'transparent') continue;
    const isAllDay = Boolean(item.start?.date && !item.start?.dateTime);
    if (isAllDay) {
      busy.push({
        id: item.id || `${Math.random()}`,
        summary: item.summary || 'Busy (All Day)',
        startMs: dayStart.getTime(),
        endMs: dayEnd.getTime(),
        allDay: true,
      });
      continue;
    }
    const startMs = item.start?.dateTime ? Date.parse(item.start.dateTime) : NaN;
    const endMs = item.end?.dateTime ? Date.parse(item.end.dateTime) : NaN;
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
      busy.push({
        id: item.id || `${startMs}`,
        summary: item.summary || 'Busy',
        startMs,
        endMs,
        allDay: false,
      });
    }
  }

  return {
    events: busy,
    timeZone: data.timeZone || getLocalTimeZone(),
  };
}

export function computeAvailableTimeSlots(
  dateYmd: string,
  busyEvents: CalendarBusyEvent[],
  durationMinutes: number
): CalendarTimeSlot[] {
  const [y, m, d] = dateYmd.split('-').map((v) => Number(v));
  const nowMs = Date.now() + 5 * 60 * 1000; // 5-min buffer from current moment
  const slots: CalendarTimeSlot[] = [];

  // Business hours: 08:00 through 17:30 in 30-min increments
  const startMinuteOfDay = 8 * 60;
  const endMinuteOfDay = 17 * 60 + 30;

  for (let mins = startMinuteOfDay; mins + durationMinutes <= endMinuteOfDay; mins += 30) {
    const startH = Math.floor(mins / 60);
    const startM = mins % 60;
    const slotStart = new Date(y, (m || 1) - 1, d || 1, startH, startM, 0, 0);
    const slotEnd = new Date(slotStart.getTime() + durationMinutes * 60 * 1000);
    const startMs = slotStart.getTime();
    const endMs = slotEnd.getTime();

    if (startMs < nowMs) continue;

    const conflict = busyEvents.find(
      (ev) => !ev.allDay && startMs < ev.endMs && endMs > ev.startMs
    );

    slots.push({
      id: `${dateYmd}_${startH}_${startM}_${durationMinutes}`,
      startIso: slotStart.toISOString(),
      endIso: slotEnd.toISOString(),
      startMs,
      endMs,
      label: slotStart.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      endLabel: slotEnd.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      available: !conflict,
      conflictSummary: conflict?.summary,
    });
  }

  return slots;
}

export async function createCalendarMeetingInvite(
  accessToken: string,
  params: {
    summary: string;
    description: string;
    startIso: string;
    endIso: string;
    durationMinutes: number;
    timeZone?: string;
    attendeeEmail?: string;
    attendeeName?: string;
    includeGoogleMeet?: boolean;
  }
): Promise<ScheduledMeetingInvite> {
  const timeZone = params.timeZone || getLocalTimeZone();
  const cleanSummary = params.summary.replaceAll('—', ', ').replaceAll('–', '-').trim();
  const cleanDescription = params.description.replaceAll('—', ', ').replaceAll('–', '-').trim();
  const cleanEmail = (params.attendeeEmail || '').trim();
  const hasValidAttendee = cleanEmail.includes('@') && !cleanEmail.includes(' ');

  const body: Record<string, unknown> = {
    summary: cleanSummary || 'Heritage Commercial Partners Review',
    description: cleanDescription,
    start: {
      dateTime: params.startIso,
      timeZone,
    },
    end: {
      dateTime: params.endIso,
      timeZone,
    },
  };

  if (hasValidAttendee) {
    body.attendees = [
      {
        email: cleanEmail,
        ...(params.attendeeName ? { displayName: params.attendeeName } : {}),
      },
    ];
  }

  if (params.includeGoogleMeet) {
    body.conferenceData = {
      createRequest: {
        requestId: `hcp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        conferenceSolutionKey: { type: 'hangoutsMeet' },
      },
    };
  }

  const query = new URLSearchParams({
    sendUpdates: hasValidAttendee ? 'all' : 'none',
    ...(params.includeGoogleMeet ? { conferenceDataVersion: '1' } : {}),
  });

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?${query.toString()}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }
  );

  if (res.status === 401 || res.status === 403) {
    const err = new Error(
      'Google Calendar write permission is required. Click Reconnect Calendar & Gmail to grant access.'
    );
    (err as Error & { code?: string }).code = CALENDAR_REAUTH_ERROR_CODE;
    throw err;
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Could not create calendar event (${res.status}): ${errText || res.statusText}`);
  }

  const created = (await res.json()) as GoogleCalendarCreateResponse;
  const videoEntry = created.conferenceData?.entryPoints?.find(
    (ep) => ep.entryPointType === 'video' && ep.uri
  );
  const meetLink = created.hangoutLink || videoEntry?.uri;

  return {
    eventId: created.id || `hcp-${Date.now()}`,
    summary: created.summary || cleanSummary,
    description: created.description || cleanDescription,
    startIso: created.start?.dateTime || params.startIso,
    endIso: created.end?.dateTime || params.endIso,
    timeZone: created.start?.timeZone || timeZone,
    durationMinutes: params.durationMinutes,
    attendeeEmail: hasValidAttendee ? cleanEmail : undefined,
    attendeeName: params.attendeeName,
    htmlLink: created.htmlLink,
    meetLink,
  };
}

export function formatMeetingDateRange(invite: {
  startIso: string;
  endIso: string;
  timeZone?: string;
}): string {
  const start = new Date(invite.startIso);
  const end = new Date(invite.endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return invite.startIso;
  }
  const datePart = start.toLocaleDateString([], {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const startTime = start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const endTime = end.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const tzAbbr =
    start
      .toLocaleTimeString([], { timeZoneName: 'short' })
      .split(' ')
      .pop() || invite.timeZone || '';
  return `${datePart} at ${startTime} - ${endTime} ${tzAbbr}`.trim();
}

const INVITE_BLOCK_START = '--- Scheduled Meeting Invite ---';
const INVITE_BLOCK_END = '--------------------------------';

export function buildMeetingInviteBlock(invite: ScheduledMeetingInvite): string {
  const lines = [
    INVITE_BLOCK_START,
    `Meeting: ${invite.summary}`,
    `When: ${formatMeetingDateRange(invite)} (${invite.durationMinutes} min)`,
  ];
  if (invite.meetLink) {
    lines.push(`Google Meet Link: ${invite.meetLink}`);
  }
  if (invite.htmlLink) {
    lines.push(`Google Calendar Invite: ${invite.htmlLink}`);
  }
  lines.push(INVITE_BLOCK_END);
  return lines.join('\n');
}

export function upsertInviteIntoEmailBody(
  currentBody: string,
  invite: ScheduledMeetingInvite
): string {
  const block = buildMeetingInviteBlock(invite);
  const cleanBody = currentBody.replaceAll('—', ', ').replaceAll('–', '-');
  const startIdx = cleanBody.indexOf(INVITE_BLOCK_START);
  const endIdx = cleanBody.indexOf(INVITE_BLOCK_END);

  if (startIdx >= 0 && endIdx > startIdx) {
    const before = cleanBody.slice(0, startIdx).trimEnd();
    const after = cleanBody.slice(endIdx + INVITE_BLOCK_END.length).trimStart();
    return [before, block, after].filter(Boolean).join('\n\n');
  }

  // Insert cleanly before sign-off if a standard sign-off exists, else append
  const signOffMatch = cleanBody.match(/\n\n(Best,|Thanks,|Thank you,|Regards,)/i);
  if (signOffMatch && signOffMatch.index !== undefined) {
    const before = cleanBody.slice(0, signOffMatch.index).trimEnd();
    const after = cleanBody.slice(signOffMatch.index).trimStart();
    return `${before}\n\n${block}\n\n${after}`;
  }

  return cleanBody.trim() ? `${cleanBody.trim()}\n\n${block}` : block;
}

function toIcsUtcTimestamp(iso: string): string {
  const d = new Date(iso);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const min = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}${mm}${dd}T${hh}${min}${ss}Z`;
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function buildIcsCalendarPayload(
  invite: ScheduledMeetingInvite,
  organizerEmail?: string | null
): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Heritage Commercial Partners//Meeting Scheduler//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:${invite.eventId}@heritagecp.local`,
    `DTSTAMP:${toIcsUtcTimestamp(new Date().toISOString())}`,
    `DTSTART:${toIcsUtcTimestamp(invite.startIso)}`,
    `DTEND:${toIcsUtcTimestamp(invite.endIso)}`,
    `SUMMARY:${escapeIcsText(invite.summary)}`,
    `DESCRIPTION:${escapeIcsText(
      [invite.description, invite.meetLink ? `Join Google Meet: ${invite.meetLink}` : '']
        .filter(Boolean)
        .join('\n')
    )}`,
  ];

  if (invite.meetLink) {
    lines.push(`LOCATION:${escapeIcsText(invite.meetLink)}`);
  }
  if (organizerEmail && organizerEmail.includes('@')) {
    lines.push(`ORGANIZER;CN=Heritage Commercial Partners:mailto:${organizerEmail.trim()}`);
  }
  if (invite.attendeeEmail && invite.attendeeEmail.includes('@')) {
    const cn = invite.attendeeName ? `;CN=${escapeIcsText(invite.attendeeName)}` : '';
    lines.push(
      `ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE${cn}:mailto:${invite.attendeeEmail.trim()}`
    );
  }

  lines.push('STATUS:CONFIRMED', 'END:VEVENT', 'END:VCALENDAR');
  return lines.join('\r\n');
}
