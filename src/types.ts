export type NavTab = 'calls' | 'territories' | 'capture' | 'roi' | 'portfolio';

export type TrackKey = 'A' | 'B' | 'C' | 'D' | 'X';

export type SalesStage =
  | 'initialContact'
  | 'discovery'
  | 'proofPilotPitch'
  | 'followUp'
  | 'onboarding';

export type ClientMood = 'busy' | 'skeptical' | 'overwhelmed' | 'readyToMove';

export type WorkProficiency =
  | 'fieldOwnerSimple'
  | 'hasOfficeManager'
  | 'systemsSavvy';

export type TerritoryStatus = 'open' | 'pending' | 'claimed';

export type ServiceTier = 'proofPilot' | 'commercialGrowth' | 'midMarket';

export type SiteComplexity = 'standard' | 'detailed' | 'multiArea';

export type IssueCategoryKey =
  | 'leadVolume'
  | 'gbpVisibility'
  | 'websiteConversion'
  | 'followUpSpeed'
  | 'territoryCompetition'
  | 'other';

export interface AuditedAccount {
  priority: number;
  crmId: string;
  company: string;
  vertical: string;
  location: string;
  county: string;
  tier: string;
  website: string;
  siteStatus: string;
  lastUpdated: string;
  track: string;
  auditFinding: string;
  decisionMaker: string;
  email: string;
  phone: string;
  trackKey: TrackKey;
  preBuildValue: number;
  stage: SalesStage;
  mood: ClientMood;
  proficiency: WorkProficiency;
  exportedToCRM?: boolean;
  isCustomLead?: boolean;
}

export interface AccountProgress {
  completedStages: number[];
  notes: Record<number, string>;
  timestamps: Record<number, string>;
}

export interface TerritorySlot {
  id: string;
  county: string;
  trade: string;
  status: TerritoryStatus;
  partnerNotes: string;
  updatedAt: string;
}

export interface CallLog {
  id: string;
  accountCrmId: string;
  company: string;
  contact: string;
  county: string;
  trade: string;
  stage: SalesStage;
  startedAt: string;
  durationSeconds: number;
  transcript: string;
  outcome: 'connected' | 'voicemail' | 'meetingBooked' | 'callback' | 'notInterested';
  followUpDueAt: number; // epoch ms
  followUpShared: boolean;
  mood: ClientMood;
  proficiency: WorkProficiency;
  sprintSessionId?: 'morning' | 'afternoon';
}

export interface CallSprintBlock {
  id: 'morning' | 'afternoon';
  label: string;
  scheduledWindow: string; // e.g. "09:00 AM - 09:30 AM"
  durationSeconds: number; // 1800 = 30 minutes
  elapsedSeconds: number;
  status: 'idle' | 'running' | 'paused' | 'completed';
  startedAt?: string;
  completedAt?: string;
  dialsCount: number;
  connectedCount: number;
  meetingsBooked: number;
}

export interface ClientIssue {
  id: string;
  category: IssueCategoryKey;
  headline: string;
  transcript: string;
  answers: Record<number, string>;
  customNotes?: string;
  createdAt: string;
}

export interface SiteWalkthrough {
  id: string;
  location: string;
  durationSeconds: number;
  zones: string[];
  complexity: SiteComplexity;
  estimatedCaptureMinutes: number;
  fastPanWarnings: number;
  createdAt: string;
}

export interface ROIConfig {
  tier: ServiceTier;
  avgDealValue: number;
  monthlyMeetings: number;
  closeRatePercent: number;
  countyCount: number;
}

export interface PortfolioItem {
  id: string;
  title: string;
  trade: string;
  url: string;
  summary: string;
  highlights: string[];
  featured?: boolean;
  layoutKind: 'broadsheet' | 'trade' | 'aeo';
}
