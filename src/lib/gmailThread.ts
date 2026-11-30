import {
  buildIcsCalendarPayload,
  type ScheduledMeetingInvite,
} from './googleCalendar';

export interface GmailThreadInfo {
  threadId: string;
  lastMessageId: string;
  subject: string;
}

export interface SendThreadedEmailParams {
  accessToken: string;
  toEmail: string;
  subject: string;
  body: string;
  threadId?: string;
  lastMessageId?: string;
  calendarInvite?: ScheduledMeetingInvite;
  organizerEmail?: string | null;
}

export interface SendThreadedEmailResult {
  threadId: string;
  gmailMessageId: string;
  rfcMessageId: string;
  subject: string;
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeBase64Standard(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

interface GmailHeader {
  name?: string;
  value?: string;
}

interface GmailMessageMeta {
  id?: string;
  threadId?: string;
  payload?: {
    headers?: GmailHeader[];
  };
}

function getHeader(headers: GmailHeader[] | undefined, name: string): string {
  if (!headers) return '';
  const match = headers.find((h) => (h.name || '').toLowerCase() === name.toLowerCase());
  return match?.value?.trim() || '';
}

/**
 * Searches Gmail for an existing conversation thread with the prospect's email
 * so follow-up messages automatically reply inside the exact same thread.
 */
export async function findExistingThreadForProspect(
  accessToken: string,
  recipientEmail: string
): Promise<GmailThreadInfo | null> {
  const cleanEmail = recipientEmail.trim();
  if (!cleanEmail || !cleanEmail.includes('@')) return null;

  const q = encodeURIComponent(`to:${cleanEmail} OR from:${cleanEmail}`);
  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/threads?q=${q}&maxResults=1`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!listRes.ok) {
    return null;
  }

  const listData = (await listRes.json()) as { threads?: Array<{ id?: string }> };
  const threadId = listData.threads?.[0]?.id;
  if (!threadId) return null;

  const threadRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/threads/${encodeURIComponent(
      threadId
    )}?format=metadata&metadataHeaders=Message-ID&metadataHeaders=Subject`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!threadRes.ok) return null;

  const threadData = (await threadRes.json()) as { messages?: GmailMessageMeta[] };
  const messages = threadData.messages ?? [];
  const latest = messages[messages.length - 1];
  const headers = latest?.payload?.headers;
  const lastMessageId = getHeader(headers, 'Message-ID');
  const subject = getHeader(headers, 'Subject').replace(/^Re:\s*/i, '');

  return {
    threadId,
    lastMessageId,
    subject,
  };
}

/**
 * Sends a follow-up email via Gmail API. If threadId / lastMessageId exist,
 * sends as an RFC 2822 reply inside the exact same Gmail thread.
 * When calendarInvite is provided, attaches an RFC-5545 invite.ics part directly in the thread.
 */
export async function sendThreadedFollowUpEmail(
  params: SendThreadedEmailParams
): Promise<SendThreadedEmailResult> {
  const cleanTo = sanitizeHeaderValue(params.toEmail);
  if (!cleanTo || !cleanTo.includes('@')) {
    throw new Error('A valid recipient email address is required before sending via Gmail.');
  }

  const baseSubject = sanitizeHeaderValue(params.subject).replace(/^Re:\s*/i, '');
  const headerSubject = params.threadId ? `Re: ${baseSubject}` : baseSubject;
  const cleanBody = params.body.replaceAll('—', ', ').replaceAll('–', '-');

  const lines: string[] = [
    `To: ${cleanTo}`,
    `Subject: ${headerSubject}`,
    'MIME-Version: 1.0',
  ];

  if (params.lastMessageId) {
    const cleanMsgId = sanitizeHeaderValue(params.lastMessageId);
    lines.push(`In-Reply-To: ${cleanMsgId}`);
    lines.push(`References: ${cleanMsgId}`);
  }

  if (params.calendarInvite) {
    const boundary = `hcp_invite_${Date.now().toString(36)}`;
    const icsPayload = buildIcsCalendarPayload(params.calendarInvite, params.organizerEmail);
    const icsBase64 = encodeBase64Standard(icsPayload);

    lines.push(`Content-Type: multipart/mixed; boundary="${boundary}"`);
    lines.push('');
    lines.push(`--${boundary}`);
    lines.push('Content-Type: text/plain; charset="UTF-8"');
    lines.push('Content-Transfer-Encoding: 8bit');
    lines.push('');
    lines.push(cleanBody);
    lines.push('');
    lines.push(`--${boundary}`);
    lines.push('Content-Type: text/calendar; charset="UTF-8"; method=REQUEST; name="invite.ics"');
    lines.push('Content-Disposition: attachment; filename="invite.ics"');
    lines.push('Content-Transfer-Encoding: base64');
    lines.push('');
    lines.push(icsBase64);
    lines.push('');
    lines.push(`--${boundary}--`);
  } else {
    lines.push('Content-Type: text/plain; charset="UTF-8"');
    lines.push('');
    lines.push(cleanBody);
  }

  const raw = encodeBase64Url(lines.join('\r\n'));

  const payload: { raw: string; threadId?: string } = { raw };
  if (params.threadId) {
    payload.threadId = params.threadId;
  }

  const sendRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!sendRes.ok) {
    const errText = await sendRes.text().catch(() => '');
    throw new Error(`Gmail send failed (${sendRes.status}): ${errText || sendRes.statusText}`);
  }

  const sent = (await sendRes.json()) as { id?: string; threadId?: string };
  const sentId = sent.id || '';
  const finalThreadId = sent.threadId || params.threadId || '';
  let rfcMessageId = params.lastMessageId || '';

  if (sentId) {
    try {
      const metaRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
          sentId
        )}?format=metadata&metadataHeaders=Message-ID`,
        {
          headers: { Authorization: `Bearer ${params.accessToken}` },
        }
      );
      if (metaRes.ok) {
        const meta = (await metaRes.json()) as GmailMessageMeta;
        const foundId = getHeader(meta.payload?.headers, 'Message-ID');
        if (foundId) rfcMessageId = foundId;
      }
    } catch {
      // Keep previous message ID if metadata lookup fails
    }
  }

  return {
    threadId: finalThreadId,
    gmailMessageId: sentId,
    rfcMessageId,
    subject: baseSubject,
  };
}
