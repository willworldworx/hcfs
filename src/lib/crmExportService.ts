import type {
  AccountProgress,
  AuditedAccount,
  CallLog,
  ClientMood,
  SalesStage,
  WorkProficiency,
} from '../types';

export type CrmPresetKey =
  | 'universal'
  | 'hubspot'
  | 'salesforce'
  | 'pipedrive'
  | 'servicetitan';

export type ExportDatasetScope =
  | 'accountsWithCalls'
  | 'workedAndCustom'
  | 'callLogs';

export interface CrmFieldMapping {
  sourceField: string;
  crmHeader: string;
  description: string;
  keyField?: boolean;
}

export interface CrmExportPreset {
  id: CrmPresetKey;
  name: string;
  shortName: string;
  audience: string;
  fileSuffix: string;
  accountMappings: CrmFieldMapping[];
  callLogMappings: CrmFieldMapping[];
}

export interface BuildCrmExportParams {
  presetKey: CrmPresetKey;
  scope: ExportDatasetScope;
  accounts: AuditedAccount[];
  callLogs: CallLog[];
  progressByCrmId: Record<string, AccountProgress>;
  includeOutOfTerritory?: boolean;
}

export interface CrmExportResult {
  preset: CrmExportPreset;
  scope: ExportDatasetScope;
  filename: string;
  headers: string[];
  rows: string[][];
  csvContent: string;
  exportedAccountCrmIds: string[];
  rowCount: number;
  columnCount: number;
  recordsWithDealValue: number;
  recordsWithContactDate: number;
  totalEstimatedDealValue: number;
}

const STAGE_LABELS: Record<SalesStage, string> = {
  initialContact: 'Initial Contact',
  discovery: 'Discovery',
  proofPilotPitch: 'Proof Pilot Pitch',
  followUp: 'Follow-Up',
  onboarding: 'Onboarding',
};

const HUBSPOT_DEAL_STAGE: Record<SalesStage, string> = {
  initialContact: 'Appointment Scheduled',
  discovery: 'Qualified to Buy',
  proofPilotPitch: 'Presentation Scheduled',
  followUp: 'Decision Maker Bought-In',
  onboarding: 'Closed Won',
};

const SALESFORCE_STAGE: Record<SalesStage, string> = {
  initialContact: 'Prospecting',
  discovery: 'Qualification',
  proofPilotPitch: 'Value Proposition',
  followUp: 'Proposal/Price Quote',
  onboarding: 'Closed Won',
};

const PIPEDRIVE_STAGE: Record<SalesStage, string> = {
  initialContact: 'Lead In',
  discovery: 'Contact Made',
  proofPilotPitch: 'Proposal Made',
  followUp: 'Negotiations Started',
  onboarding: 'Won',
};

const OUTCOME_LABELS: Record<CallLog['outcome'], string> = {
  connected: 'Connected',
  voicemail: 'Voicemail',
  meetingBooked: 'Meeting Booked',
  callback: 'Callback Requested',
  notInterested: 'Not Interested',
};

const MOOD_LABELS: Record<ClientMood, string> = {
  busy: 'Busy / Direct',
  skeptical: 'Skeptical / Proof-Driven',
  overwhelmed: 'Overwhelmed / Needs Simplicity',
  readyToMove: 'Ready to Move',
};

const PROFICIENCY_LABELS: Record<WorkProficiency, string> = {
  fieldOwnerSimple: 'Field Owner (Simple)',
  hasOfficeManager: 'Has Office Manager',
  systemsSavvy: 'Systems Savvy',
};

function sanitizeText(value: string | number | undefined | null): string {
  if (value === undefined || value === null) return '';
  return String(value)
    .replaceAll('—', ', ')
    .replaceAll('–', '-')
    .replace(/\r\n/g, ' ')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function cleanPlaceholder(value: string | undefined | null): string {
  const cleaned = sanitizeText(value);
  if (!cleaned) return '';
  const lower = cleaned.toLowerCase();
  if (
    lower === 'not listed' ||
    lower === 'unknown' ||
    lower === 'n/a' ||
    lower === 'none' ||
    lower === 'tbd'
  ) {
    return '';
  }
  return cleaned;
}

function splitContactName(fullName: string | undefined): {
  firstName: string;
  lastName: string;
} {
  const clean = cleanPlaceholder(fullName);
  if (!clean) return { firstName: '', lastName: '' };
  const stripped = clean.replace(/\(.*?\)/g, '').trim();
  const parts = stripped.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: parts[0], lastName: '' };
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  };
}

function formatIsoDate(raw: string | undefined | null): string {
  if (!raw) return '';
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatDurationMinutes(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

function resolveEstimatedDealValue(account: AuditedAccount | undefined): number | null {
  if (!account) return null;
  if (typeof account.estimatedDealValue === 'number' && account.estimatedDealValue > 0) {
    return Math.round(account.estimatedDealValue);
  }
  if (typeof account.preBuildValue === 'number' && account.preBuildValue > 0) {
    return Math.round(account.preBuildValue);
  }
  return null;
}

function resolveLastContactIso(
  account: AuditedAccount | undefined,
  accountLogs: CallLog[],
  progress: AccountProgress | undefined
): string {
  const candidates: number[] = [];

  for (const log of accountLogs) {
    const ts = Date.parse(log.startedAt);
    if (Number.isFinite(ts)) candidates.push(ts);
    if (log.followUpSentAt) {
      const fts = Date.parse(log.followUpSentAt);
      if (Number.isFinite(fts)) candidates.push(fts);
    }
  }

  if (account?.lastEmailSentAt) {
    const ts = Date.parse(account.lastEmailSentAt);
    if (Number.isFinite(ts)) candidates.push(ts);
  }
  if (account?.threadStartedAt) {
    const ts = Date.parse(account.threadStartedAt);
    if (Number.isFinite(ts)) candidates.push(ts);
  }
  if (progress?.timestamps) {
    for (const rawTs of Object.values(progress.timestamps)) {
      const ts = Date.parse(rawTs);
      if (Number.isFinite(ts)) candidates.push(ts);
    }
  }

  if (candidates.length === 0) return '';
  const latest = Math.max(...candidates);
  return formatIsoDate(new Date(latest).toISOString());
}

function resolveLatestCall(accountLogs: CallLog[]): CallLog | undefined {
  if (accountLogs.length === 0) return undefined;
  return [...accountLogs].sort(
    (a, b) => (Date.parse(b.startedAt) || 0) - (Date.parse(a.startedAt) || 0)
  )[0];
}

function composeStageNotes(progress: AccountProgress | undefined): string {
  if (!progress?.notes) return '';
  const parts: string[] = [];
  for (let i = 0; i < 5; i += 1) {
    const note = sanitizeText(progress.notes[i]);
    if (note) {
      parts.push(`S${i + 1}: ${note}`);
    }
  }
  return parts.join(' | ');
}

function composeCombinedNotes(
  account: AuditedAccount | undefined,
  latestCall: CallLog | undefined,
  progress: AccountProgress | undefined
): string {
  const segments: string[] = [];
  const summary = sanitizeText(latestCall?.extractedSummary);
  if (summary) segments.push(`Call Summary: ${summary}`);
  const finding = sanitizeText(account?.auditFinding);
  if (finding) segments.push(`Audit: ${finding}`);
  const stageNotes = composeStageNotes(progress);
  if (stageNotes) segments.push(`Playbook Notes: ${stageNotes}`);
  return segments.join(' | ');
}

function neutralizeCsvFormula(cell: string): string {
  if (!cell) return '';
  const startsWithDangerous = /^[=@\t\r]/.test(cell);
  const startsWithFormulaSign = /^[+-](?!\d[\d\s().-]*$)/.test(cell);
  if (startsWithDangerous || startsWithFormulaSign) {
    return `'${cell}`;
  }
  return cell;
}

function escapeCsvCell(value: string): string {
  const safe = neutralizeCsvFormula(sanitizeText(value));
  const escaped = safe.replaceAll('"', '""');
  return `"${escaped}"`;
}

export function serializeToCsv(headers: string[], rows: string[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}

export const CRM_EXPORT_PRESETS: Record<CrmPresetKey, CrmExportPreset> = {
  universal: {
    id: 'universal',
    name: 'Standard Partner CRM (Universal)',
    shortName: 'Universal CRM',
    audience: 'Clean standardized schema for any commercial partner CRM or spreadsheet import',
    fileSuffix: 'universal_crm',
    accountMappings: [
      { sourceField: 'account.crmId', crmHeader: 'CRM ID', description: 'Unique Heritage account identifier' },
      { sourceField: 'account.company', crmHeader: 'Company Name', description: 'Commercial business name' },
      { sourceField: 'account.decisionMaker', crmHeader: 'Decision Maker', description: 'Primary owner or buyer contact' },
      { sourceField: 'account.phone', crmHeader: 'Phone', description: 'Direct commercial line' },
      { sourceField: 'account.email', crmHeader: 'Email', description: 'Verified outreach email' },
      { sourceField: 'account.county', crmHeader: 'County', description: 'Central Indiana service territory' },
      { sourceField: 'account.vertical', crmHeader: 'Industry / Trade', description: 'Commercial trade vertical' },
      { sourceField: 'account.stage', crmHeader: 'Pipeline Stage', description: 'Current sales stage' },
      {
        sourceField: 'account.estimatedDealValue || preBuildValue',
        crmHeader: 'Estimated Deal Value',
        description: 'Projected USD contract or pre-build value',
        keyField: true,
      },
      {
        sourceField: 'latest(callLogs, emails, stage timestamps)',
        crmHeader: 'Last Contact Date',
        description: 'Most recent touchpoint in YYYY-MM-DD',
        keyField: true,
      },
      { sourceField: 'latestCall.outcome', crmHeader: 'Last Call Outcome', description: 'Outcome from most recent logged call' },
      { sourceField: 'callLogs.length', crmHeader: 'Total Calls Logged', description: 'Cumulative call touches on account' },
      { sourceField: 'progress.completedStages', crmHeader: 'Playbook Stages Completed', description: 'Completed outreach stages out of 5' },
      { sourceField: 'latestCall.extractedSummary', crmHeader: 'Extracted Call Summary', description: 'AI-structured or manual call takeaways', keyField: true },
      { sourceField: 'account.auditFinding', crmHeader: 'Site Audit Finding', description: 'Technical website or GBP audit finding' },
      { sourceField: 'account.website', crmHeader: 'Website', description: 'Company domain URL' },
      { sourceField: 'account.mood', crmHeader: 'Client Mood', description: 'Observed buyer communication stance' },
      { sourceField: 'account.proficiency', crmHeader: 'Work Style', description: 'Operational systems proficiency' },
      { sourceField: 'account.gmailThreadId', crmHeader: 'Gmail Thread Status', description: 'Whether follow-up thread is locked' },
    ],
    callLogMappings: [
      { sourceField: 'log.id', crmHeader: 'Call Log ID', description: 'Unique call activity identifier' },
      { sourceField: 'log.accountCrmId', crmHeader: 'CRM ID', description: 'Linked parent account ID' },
      { sourceField: 'log.company', crmHeader: 'Company Name', description: 'Commercial prospect name' },
      { sourceField: 'log.contact', crmHeader: 'Decision Maker', description: 'Spoken contact on call' },
      { sourceField: 'account.phone', crmHeader: 'Phone', description: 'Account phone number' },
      { sourceField: 'account.email', crmHeader: 'Email', description: 'Account email address' },
      { sourceField: 'log.county', crmHeader: 'County', description: 'Service county' },
      { sourceField: 'log.trade', crmHeader: 'Industry / Trade', description: 'Commercial trade vertical' },
      { sourceField: 'log.stage', crmHeader: 'Pipeline Stage', description: 'Stage at time of call' },
      {
        sourceField: 'account.estimatedDealValue || preBuildValue',
        crmHeader: 'Estimated Deal Value',
        description: 'Mapped USD deal value from parent account',
        keyField: true,
      },
      {
        sourceField: 'latest(account touches)',
        crmHeader: 'Last Contact Date',
        description: 'Latest activity date across account (YYYY-MM-DD)',
        keyField: true,
      },
      { sourceField: 'log.startedAt', crmHeader: 'Call Date', description: 'Date this call occurred (YYYY-MM-DD)' },
      { sourceField: 'log.durationSeconds', crmHeader: 'Call Duration', description: 'Formatted call length' },
      { sourceField: 'log.outcome', crmHeader: 'Call Outcome', description: 'Logged call disposition' },
      { sourceField: 'log.followUpShared', crmHeader: 'Follow-Up Sent', description: 'Whether 15-min follow-up was shared' },
      { sourceField: 'log.extractedSummary', crmHeader: 'Extracted Call Summary', description: 'Categorized project interest & budget takeaways', keyField: true },
      { sourceField: 'log.callerName', crmHeader: 'Rep / Caller', description: 'Team seat that placed the call' },
    ],
  },
  hubspot: {
    id: 'hubspot',
    name: 'HubSpot CRM',
    shortName: 'HubSpot',
    audience: 'Native HubSpot Contacts + Deals CSV import headers',
    fileSuffix: 'hubspot',
    accountMappings: [
      { sourceField: 'account.company', crmHeader: 'Company name', description: 'HubSpot Company Name property' },
      { sourceField: 'account.decisionMaker (first)', crmHeader: 'First Name', description: 'Contact First Name' },
      { sourceField: 'account.decisionMaker (last)', crmHeader: 'Last Name', description: 'Contact Last Name' },
      { sourceField: 'account.phone', crmHeader: 'Phone Number', description: 'Primary contact phone' },
      { sourceField: 'account.email', crmHeader: 'Email', description: 'Unique HubSpot contact identifier' },
      { sourceField: 'account.county', crmHeader: 'County / Region', description: 'Territory assignment property' },
      { sourceField: 'account.vertical', crmHeader: 'Industry', description: 'Commercial trade vertical' },
      { sourceField: 'account.stage', crmHeader: 'Deal Stage', description: 'Mapped to HubSpot Deal Stage' },
      {
        sourceField: 'account.estimatedDealValue || preBuildValue',
        crmHeader: 'Amount',
        description: 'HubSpot Deal Amount (numeric USD)',
        keyField: true,
      },
      {
        sourceField: 'latest(callLogs, emails, stage timestamps)',
        crmHeader: 'Last Contacted',
        description: 'HubSpot Last Contacted date (YYYY-MM-DD)',
        keyField: true,
      },
      { sourceField: 'latestCall.outcome', crmHeader: 'Call Outcome', description: 'Latest call disposition' },
      { sourceField: 'latestCall.extractedSummary + audit', crmHeader: 'Notes / Call Summary', description: 'Combined call summary & audit context', keyField: true },
      { sourceField: 'account.website', crmHeader: 'Website URL', description: 'Company domain URL' },
      { sourceField: 'account.crmId', crmHeader: 'External CRM ID', description: 'Cross-reference ID' },
    ],
    callLogMappings: [
      { sourceField: 'log.company', crmHeader: 'Company name', description: 'Associated HubSpot company' },
      { sourceField: 'log.contact (first)', crmHeader: 'First Name', description: 'Contact First Name' },
      { sourceField: 'log.contact (last)', crmHeader: 'Last Name', description: 'Contact Last Name' },
      { sourceField: 'account.email', crmHeader: 'Email', description: 'Contact email for association' },
      { sourceField: 'account.phone', crmHeader: 'Phone Number', description: 'Contact phone' },
      { sourceField: 'log.stage', crmHeader: 'Deal Stage', description: 'Mapped HubSpot Deal Stage' },
      {
        sourceField: 'account.estimatedDealValue || preBuildValue',
        crmHeader: 'Amount',
        description: 'Deal Amount in USD',
        keyField: true,
      },
      {
        sourceField: 'latest(account touches)',
        crmHeader: 'Last Contacted',
        description: 'Latest contact date (YYYY-MM-DD)',
        keyField: true,
      },
      { sourceField: 'log.startedAt', crmHeader: 'Activity date', description: 'Call activity timestamp (YYYY-MM-DD)' },
      { sourceField: 'log.outcome', crmHeader: 'Call outcome', description: 'HubSpot call outcome' },
      { sourceField: 'log.durationSeconds', crmHeader: 'Call duration', description: 'Duration of call' },
      { sourceField: 'log.extractedSummary', crmHeader: 'Call notes', description: 'Structured call takeaways', keyField: true },
    ],
  },
  salesforce: {
    id: 'salesforce',
    name: 'Salesforce Data Loader',
    shortName: 'Salesforce',
    audience: 'Salesforce Account, Opportunity, and Task/Call import headers',
    fileSuffix: 'salesforce',
    accountMappings: [
      { sourceField: 'account.crmId', crmHeader: 'External_Id__c', description: 'Upsert external key' },
      { sourceField: 'account.company', crmHeader: 'Account Name', description: 'Salesforce Account Name' },
      { sourceField: 'account.decisionMaker', crmHeader: 'Contact Name', description: 'Primary Contact full name' },
      { sourceField: 'account.phone', crmHeader: 'Phone', description: 'Account phone' },
      { sourceField: 'account.email', crmHeader: 'Email', description: 'Contact email' },
      { sourceField: 'account.county', crmHeader: 'Billing County', description: 'Territory county' },
      { sourceField: 'account.vertical', crmHeader: 'Industry', description: 'Salesforce Industry field' },
      { sourceField: 'account.stage', crmHeader: 'StageName', description: 'Mapped Opportunity StageName' },
      {
        sourceField: 'account.estimatedDealValue || preBuildValue',
        crmHeader: 'Amount',
        description: 'Opportunity Amount (numeric USD)',
        keyField: true,
      },
      {
        sourceField: 'latest(callLogs, emails, stage timestamps)',
        crmHeader: 'LastActivityDate',
        description: 'Salesforce LastActivityDate (YYYY-MM-DD)',
        keyField: true,
      },
      { sourceField: 'latestCall.outcome', crmHeader: 'CallDisposition', description: 'Latest call result' },
      { sourceField: 'latestCall.extractedSummary + audit', crmHeader: 'Description', description: 'Account / Opportunity description notes', keyField: true },
      { sourceField: 'account.website', crmHeader: 'Website', description: 'Account website URL' },
    ],
    callLogMappings: [
      { sourceField: 'log.accountCrmId', crmHeader: 'External_Id__c', description: 'Related Account External ID' },
      { sourceField: 'log.company', crmHeader: 'Account Name', description: 'Related Account' },
      { sourceField: 'log.contact', crmHeader: 'WhoId Name', description: 'Contact spoken with' },
      { sourceField: 'account.phone', crmHeader: 'Phone', description: 'Dialed phone number' },
      { sourceField: 'log.stage', crmHeader: 'StageName', description: 'Opportunity StageName' },
      {
        sourceField: 'account.estimatedDealValue || preBuildValue',
        crmHeader: 'Amount',
        description: 'Opportunity Amount (numeric USD)',
        keyField: true,
      },
      {
        sourceField: 'latest(account touches)',
        crmHeader: 'LastActivityDate',
        description: 'Most recent account activity date',
        keyField: true,
      },
      { sourceField: 'log.startedAt', crmHeader: 'ActivityDate', description: 'Call task date (YYYY-MM-DD)' },
      { sourceField: 'log.outcome', crmHeader: 'CallDisposition', description: 'Call disposition' },
      { sourceField: 'log.durationSeconds', crmHeader: 'CallDurationInSeconds', description: 'Raw duration in seconds' },
      { sourceField: 'log.extractedSummary', crmHeader: 'Description', description: 'Call summary & key takeaways', keyField: true },
    ],
  },
  pipedrive: {
    id: 'pipedrive',
    name: 'Pipedrive CRM',
    shortName: 'Pipedrive',
    audience: 'Pipedrive Organization + Person + Deal single-sheet CSV import',
    fileSuffix: 'pipedrive',
    accountMappings: [
      { sourceField: 'account.company', crmHeader: 'Organization - Name', description: 'Pipedrive Organization name' },
      { sourceField: 'account.decisionMaker', crmHeader: 'Person - Name', description: 'Linked Person contact' },
      { sourceField: 'account.phone', crmHeader: 'Person - Phone', description: 'Contact phone' },
      { sourceField: 'account.email', crmHeader: 'Person - Email', description: 'Contact email' },
      { sourceField: 'account.county', crmHeader: 'Organization - County', description: 'Territory custom field' },
      { sourceField: 'account.company + vertical', crmHeader: 'Deal - Title', description: 'Structured deal title' },
      { sourceField: 'account.stage', crmHeader: 'Deal - Stage', description: 'Mapped Pipedrive pipeline stage' },
      {
        sourceField: 'account.estimatedDealValue || preBuildValue',
        crmHeader: 'Deal - Value',
        description: 'Numeric deal value for Pipedrive',
        keyField: true,
      },
      { sourceField: 'USD (constant)', crmHeader: 'Deal - Currency', description: 'ISO currency code (USD)' },
      {
        sourceField: 'latest(callLogs, emails, stage timestamps)',
        crmHeader: 'Last Activity Date',
        description: 'Last touch date (YYYY-MM-DD)',
        keyField: true,
      },
      { sourceField: 'latestCall.outcome', crmHeader: 'Activity - Outcome', description: 'Latest logged call outcome' },
      { sourceField: 'latestCall.extractedSummary + audit', crmHeader: 'Note - Content', description: 'Pinned note on Organization/Deal', keyField: true },
    ],
    callLogMappings: [
      { sourceField: 'log.company', crmHeader: 'Organization - Name', description: 'Pipedrive Organization' },
      { sourceField: 'log.contact', crmHeader: 'Person - Name', description: 'Pipedrive Person' },
      { sourceField: 'account.phone', crmHeader: 'Person - Phone', description: 'Contact phone' },
      { sourceField: 'log.stage', crmHeader: 'Deal - Stage', description: 'Mapped pipeline stage' },
      {
        sourceField: 'account.estimatedDealValue || preBuildValue',
        crmHeader: 'Deal - Value',
        description: 'Estimated deal value (USD)',
        keyField: true,
      },
      { sourceField: 'USD (constant)', crmHeader: 'Deal - Currency', description: 'ISO currency code' },
      {
        sourceField: 'latest(account touches)',
        crmHeader: 'Last Activity Date',
        description: 'Latest account contact date',
        keyField: true,
      },
      { sourceField: 'log.startedAt', crmHeader: 'Activity - Done Date', description: 'Date call completed' },
      { sourceField: 'log.outcome', crmHeader: 'Activity - Outcome', description: 'Call result' },
      { sourceField: 'log.extractedSummary', crmHeader: 'Note - Content', description: 'Call summary & takeaways', keyField: true },
    ],
  },
  servicetitan: {
    id: 'servicetitan',
    name: 'ServiceTitan / Jobber',
    shortName: 'ServiceTitan / Jobber',
    audience: 'Commercial contractor & trades partner CRM import structure',
    fileSuffix: 'trades_crm',
    accountMappings: [
      { sourceField: 'account.crmId', crmHeader: 'Account Reference ID', description: 'Partner cross-reference key' },
      { sourceField: 'account.company', crmHeader: 'Customer / Company Name', description: 'Commercial client company' },
      { sourceField: 'account.decisionMaker', crmHeader: 'Primary Contact', description: 'Owner or estimator contact' },
      { sourceField: 'account.phone', crmHeader: 'Phone', description: 'Office or mobile number' },
      { sourceField: 'account.email', crmHeader: 'Email', description: 'Billing / outreach email' },
      { sourceField: 'account.county', crmHeader: 'Service Area (County)', description: 'Central Indiana service county' },
      { sourceField: 'account.vertical', crmHeader: 'Trade Category', description: 'Commercial trade discipline' },
      { sourceField: 'account.stage', crmHeader: 'Estimate / Pipeline Stage', description: 'Current commercial bid stage' },
      {
        sourceField: 'account.estimatedDealValue || preBuildValue',
        crmHeader: 'Estimated Deal Value',
        description: 'Estimated commercial project/contract value (USD)',
        keyField: true,
      },
      {
        sourceField: 'latest(callLogs, emails, stage timestamps)',
        crmHeader: 'Last Contact Date',
        description: 'Most recent call or email date (YYYY-MM-DD)',
        keyField: true,
      },
      { sourceField: 'latestCall.outcome', crmHeader: 'Last Call Result', description: 'Latest outreach outcome' },
      { sourceField: 'latestCall.extractedSummary', crmHeader: 'Call Summary & Takeaways', description: 'Project interest, budget, and next steps', keyField: true },
      { sourceField: 'account.auditFinding', crmHeader: 'Site Audit Notes', description: 'Technical findings & opportunities' },
    ],
    callLogMappings: [
      { sourceField: 'log.accountCrmId', crmHeader: 'Account Reference ID', description: 'Linked commercial account ID' },
      { sourceField: 'log.company', crmHeader: 'Customer / Company Name', description: 'Commercial client company' },
      { sourceField: 'log.contact', crmHeader: 'Primary Contact', description: 'Spoken contact' },
      { sourceField: 'account.phone', crmHeader: 'Phone', description: 'Dialed line' },
      { sourceField: 'log.county', crmHeader: 'Service Area (County)', description: 'County territory' },
      { sourceField: 'log.trade', crmHeader: 'Trade Category', description: 'Trade category' },
      { sourceField: 'log.stage', crmHeader: 'Estimate / Pipeline Stage', description: 'Pipeline stage' },
      {
        sourceField: 'account.estimatedDealValue || preBuildValue',
        crmHeader: 'Estimated Deal Value',
        description: 'Estimated deal value (USD)',
        keyField: true,
      },
      {
        sourceField: 'latest(account touches)',
        crmHeader: 'Last Contact Date',
        description: 'Most recent touchpoint on account',
        keyField: true,
      },
      { sourceField: 'log.startedAt', crmHeader: 'Call Date', description: 'Date of logged call' },
      { sourceField: 'log.outcome', crmHeader: 'Call Result', description: 'Logged call disposition' },
      { sourceField: 'log.extractedSummary', crmHeader: 'Call Summary & Takeaways', description: 'Structured call takeaways', keyField: true },
    ],
  },
};

export const CRM_PRESET_LIST: CrmExportPreset[] = [
  CRM_EXPORT_PRESETS.universal,
  CRM_EXPORT_PRESETS.hubspot,
  CRM_EXPORT_PRESETS.salesforce,
  CRM_EXPORT_PRESETS.pipedrive,
  CRM_EXPORT_PRESETS.servicetitan,
];

function buildAccountRow(
  presetKey: CrmPresetKey,
  account: AuditedAccount,
  accountLogs: CallLog[],
  progress: AccountProgress | undefined
): string[] {
  const latestCall = resolveLatestCall(accountLogs);
  const dealValue = resolveEstimatedDealValue(account);
  const dealValueStr = dealValue !== null ? String(dealValue) : '';
  const lastContactDate = resolveLastContactIso(account, accountLogs, progress);
  const contactName = cleanPlaceholder(account.decisionMaker);
  const { firstName, lastName } = splitContactName(account.decisionMaker);
  const phone = cleanPlaceholder(account.phone);
  const email = cleanPlaceholder(account.email);
  const outcomeStr = latestCall ? OUTCOME_LABELS[latestCall.outcome] : '';
  const summaryStr = sanitizeText(latestCall?.extractedSummary);
  const combinedNotes = composeCombinedNotes(account, latestCall, progress);
  const stagesDone = `${progress?.completedStages.length ?? 0}/5`;
  const threadStatus = account.gmailThreadId ? 'Locked' : 'Not Started';

  switch (presetKey) {
    case 'universal':
      return [
        account.crmId,
        account.company,
        contactName,
        phone,
        email,
        account.county,
        account.vertical,
        STAGE_LABELS[account.stage] || account.stage,
        dealValueStr,
        lastContactDate,
        outcomeStr,
        String(accountLogs.length),
        stagesDone,
        summaryStr,
        sanitizeText(account.auditFinding),
        cleanPlaceholder(account.website),
        MOOD_LABELS[account.mood] || account.mood,
        PROFICIENCY_LABELS[account.proficiency] || account.proficiency,
        threadStatus,
      ];

    case 'hubspot':
      return [
        account.company,
        firstName,
        lastName,
        phone,
        email,
        `${account.county} County, IN`,
        account.vertical,
        HUBSPOT_DEAL_STAGE[account.stage] || STAGE_LABELS[account.stage],
        dealValueStr,
        lastContactDate,
        outcomeStr,
        combinedNotes,
        cleanPlaceholder(account.website),
        account.crmId,
      ];

    case 'salesforce':
      return [
        account.crmId,
        account.company,
        contactName,
        phone,
        email,
        `${account.county} County`,
        account.vertical,
        SALESFORCE_STAGE[account.stage] || STAGE_LABELS[account.stage],
        dealValueStr,
        lastContactDate,
        outcomeStr,
        combinedNotes,
        cleanPlaceholder(account.website),
      ];

    case 'pipedrive':
      return [
        account.company,
        contactName,
        phone,
        email,
        `${account.county} County`,
        `${account.company} - ${account.vertical}`,
        PIPEDRIVE_STAGE[account.stage] || STAGE_LABELS[account.stage],
        dealValueStr,
        'USD',
        lastContactDate,
        outcomeStr,
        combinedNotes,
      ];

    case 'servicetitan':
      return [
        account.crmId,
        account.company,
        contactName,
        phone,
        email,
        `${account.county} County`,
        account.vertical,
        STAGE_LABELS[account.stage] || account.stage,
        dealValueStr,
        lastContactDate,
        outcomeStr,
        summaryStr,
        sanitizeText(account.auditFinding),
      ];
  }
}

function buildCallLogRow(
  presetKey: CrmPresetKey,
  log: CallLog,
  account: AuditedAccount | undefined,
  accountLogs: CallLog[],
  progress: AccountProgress | undefined
): string[] {
  const dealValue = resolveEstimatedDealValue(account);
  const dealValueStr = dealValue !== null ? String(dealValue) : '';
  const lastContactDate =
    resolveLastContactIso(account, accountLogs, progress) || formatIsoDate(log.startedAt);
  const callDate = formatIsoDate(log.startedAt);
  const contactName = cleanPlaceholder(log.contact || account?.decisionMaker);
  const { firstName, lastName } = splitContactName(contactName);
  const phone = cleanPlaceholder(account?.phone);
  const email = cleanPlaceholder(account?.email);
  const outcomeStr = OUTCOME_LABELS[log.outcome] || log.outcome;
  const summaryStr = sanitizeText(log.extractedSummary) || sanitizeText(log.transcript).slice(0, 280);

  switch (presetKey) {
    case 'universal':
      return [
        log.id,
        log.accountCrmId,
        log.company,
        contactName,
        phone,
        email,
        log.county,
        log.trade,
        STAGE_LABELS[log.stage] || log.stage,
        dealValueStr,
        lastContactDate,
        callDate,
        formatDurationMinutes(log.durationSeconds),
        outcomeStr,
        log.followUpShared ? 'Yes' : 'Pending',
        summaryStr,
        sanitizeText(log.callerName),
      ];

    case 'hubspot':
      return [
        log.company,
        firstName,
        lastName,
        email,
        phone,
        HUBSPOT_DEAL_STAGE[log.stage] || STAGE_LABELS[log.stage],
        dealValueStr,
        lastContactDate,
        callDate,
        outcomeStr,
        formatDurationMinutes(log.durationSeconds),
        summaryStr,
      ];

    case 'salesforce':
      return [
        log.accountCrmId,
        log.company,
        contactName,
        phone,
        SALESFORCE_STAGE[log.stage] || STAGE_LABELS[log.stage],
        dealValueStr,
        lastContactDate,
        callDate,
        outcomeStr,
        String(Math.max(0, Math.round(log.durationSeconds))),
        summaryStr,
      ];

    case 'pipedrive':
      return [
        log.company,
        contactName,
        phone,
        PIPEDRIVE_STAGE[log.stage] || STAGE_LABELS[log.stage],
        dealValueStr,
        'USD',
        lastContactDate,
        callDate,
        outcomeStr,
        summaryStr,
      ];

    case 'servicetitan':
      return [
        log.accountCrmId,
        log.company,
        contactName,
        phone,
        `${log.county} County`,
        log.trade,
        STAGE_LABELS[log.stage] || log.stage,
        dealValueStr,
        lastContactDate,
        callDate,
        outcomeStr,
        summaryStr,
      ];
  }
}

export function buildCrmExport({
  presetKey,
  scope,
  accounts,
  callLogs,
  progressByCrmId,
  includeOutOfTerritory = false,
}: BuildCrmExportParams): CrmExportResult {
  const preset = CRM_EXPORT_PRESETS[presetKey];
  const accountById = new Map<string, AuditedAccount>();
  for (const acc of accounts) {
    accountById.set(acc.crmId, acc);
  }

  const logsByCrmId = new Map<string, CallLog[]>();
  for (const log of callLogs) {
    const bucket = logsByCrmId.get(log.accountCrmId) ?? [];
    bucket.push(log);
    logsByCrmId.set(log.accountCrmId, bucket);
  }

  const dateStamp = formatIsoDate(new Date().toISOString()) || 'export';

  if (scope === 'callLogs') {
    const mappings = preset.callLogMappings;
    const headers = mappings.map((m) => m.crmHeader);
    const sortedLogs = [...callLogs].sort(
      (a, b) => (Date.parse(b.startedAt) || 0) - (Date.parse(a.startedAt) || 0)
    );

    const seenAccountIds = new Set<string>();
    let recordsWithDealValue = 0;
    let recordsWithContactDate = 0;
    let totalEstimatedDealValue = 0;
    const countedDealValueAccounts = new Set<string>();

    const rows = sortedLogs.map((log) => {
      const account = accountById.get(log.accountCrmId);
      const accountLogs = logsByCrmId.get(log.accountCrmId) ?? [log];
      const progress = progressByCrmId[log.accountCrmId];
      if (account) seenAccountIds.add(account.crmId);

      const dealVal = resolveEstimatedDealValue(account);
      if (dealVal !== null) {
        recordsWithDealValue += 1;
        if (account && !countedDealValueAccounts.has(account.crmId)) {
          countedDealValueAccounts.add(account.crmId);
          totalEstimatedDealValue += dealVal;
        }
      }
      if (resolveLastContactIso(account, accountLogs, progress) || formatIsoDate(log.startedAt)) {
        recordsWithContactDate += 1;
      }

      return buildCallLogRow(presetKey, log, account, accountLogs, progress);
    });

    const csvContent = serializeToCsv(headers, rows);
    return {
      preset,
      scope,
      filename: `heritagecp_${preset.fileSuffix}_call_logs_${dateStamp}.csv`,
      headers,
      rows,
      csvContent,
      exportedAccountCrmIds: Array.from(seenAccountIds),
      rowCount: rows.length,
      columnCount: headers.length,
      recordsWithDealValue,
      recordsWithContactDate,
      totalEstimatedDealValue,
    };
  }

  // Account-based export scopes
  const filteredAccounts = accounts.filter((acc) => {
    if (!includeOutOfTerritory && acc.trackKey === 'X') return false;
    if (scope === 'workedAndCustom') {
      const hasCalls = (logsByCrmId.get(acc.crmId)?.length ?? 0) > 0;
      const hasStages = (progressByCrmId[acc.crmId]?.completedStages.length ?? 0) > 0;
      const hasEmail = Boolean(acc.lastEmailSentAt || acc.gmailThreadId);
      return Boolean(acc.isCustomLead || hasCalls || hasStages || hasEmail);
    }
    return true;
  });

  const mappings = preset.accountMappings;
  const headers = mappings.map((m) => m.crmHeader);

  let recordsWithDealValue = 0;
  let recordsWithContactDate = 0;
  let totalEstimatedDealValue = 0;

  const rows = filteredAccounts.map((acc) => {
    const accountLogs = logsByCrmId.get(acc.crmId) ?? [];
    const progress = progressByCrmId[acc.crmId];

    const dealVal = resolveEstimatedDealValue(acc);
    if (dealVal !== null) {
      recordsWithDealValue += 1;
      totalEstimatedDealValue += dealVal;
    }
    if (resolveLastContactIso(acc, accountLogs, progress)) {
      recordsWithContactDate += 1;
    }

    return buildAccountRow(presetKey, acc, accountLogs, progress);
  });

  const csvContent = serializeToCsv(headers, rows);
  const scopeSlug = scope === 'workedAndCustom' ? 'worked_leads' : 'accounts';

  return {
    preset,
    scope,
    filename: `heritagecp_${preset.fileSuffix}_${scopeSlug}_${dateStamp}.csv`,
    headers,
    rows,
    csvContent,
    exportedAccountCrmIds: filteredAccounts.map((a) => a.crmId),
    rowCount: rows.length,
    columnCount: headers.length,
    recordsWithDealValue,
    recordsWithContactDate,
    totalEstimatedDealValue,
  };
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
