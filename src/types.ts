export type NavTab =
  | 'training'
  | 'territories'
  | 'calls'
  | 'capture'
  | 'portfolio'
  | 'team';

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

export type TeamRole = 'admin' | 'caller';

export interface TeamMember {
  seatId: string;
  name: string;
  email: string;
  role: TeamRole;
  status: 'active' | 'invited';
  assignedCounties: string;
  uid?: string;
  createdAt?: string;
  updatedAt?: string;
}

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
  estimatedDealValue?: number;
  // Canonical email thread state (ensures every follow-up uses the exact same thread)
  gmailThreadId?: string;
  lastMessageId?: string;
  threadSubject?: string;
  threadStartedAt?: string;
  lastEmailSentAt?: string;
  emailCount?: number;
  notes?: string;
  notesSyncedAt?: string;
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

export interface ExtractedCallIntake {
  summary: string;
  decisionMaker: string;
  phone: string;
  email: string;
  county: string;
  vertical: string;
  estimatedDealValue: number;
  mood: ClientMood;
  proficiency: WorkProficiency;
  outcome: CallLog['outcome'];
  holdCountySlotPending: boolean;
  auditNoteToAppend: string;
  detectedIssue: {
    hasIssue: boolean;
    category: IssueCategoryKey;
    headline: string;
  };
  followUpSubject: string;
  followUpBody: string;
}

export interface StructuredCallSummary {
  overview: string;
  projectInterest: {
    level: string;
    detail: string;
  };
  budgetStatus: {
    status: string;
    detail: string;
  };
  decisionTimeline: {
    window: string;
    detail: string;
  };
  keyPainPoints: string[];
  nextSteps: string[];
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
  transcriptionMethod?: 'gemini-audio' | 'live-speech' | 'manual';
  outcome: 'connected' | 'voicemail' | 'meetingBooked' | 'callback' | 'notInterested';
  followUpDueAt: number; // epoch ms
  followUpShared: boolean;
  followUpSentAt?: string;
  intakeApproved?: boolean;
  extractedIntake?: ExtractedCallIntake;
  extractedSummary?: string;
  followUpDraftSubject?: string;
  followUpDraftBody?: string;
  gmailThreadId?: string;
  gmailMessageId?: string;
  mood: ClientMood;
  proficiency: WorkProficiency;
  sprintSessionId?: 'morning' | 'afternoon';
  callerUid?: string;
  callerName?: string;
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

export interface TrainingScriptChapter {
  id: string;
  timecode: string;
  heading: string;
  screenCue: string;
  spokenText: string;
}

export interface TrainingChecklistStep {
  id: string;
  label: string;
  detail: string;
  practiceTab: NavTab;
}

export interface TrainingQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface TrainingModuleDefinition {
  id: string;
  order: number;
  title: string;
  subtitle: string;
  durationLabel: string;
  practiceTab: NavTab;
  practiceCtaLabel: string;
  chapters: TrainingScriptChapter[];
  steps: TrainingChecklistStep[];
  quiz: TrainingQuizQuestion[];
}

export interface TrainingModuleVideoConfig {
  moduleId: string;
  videoUrl: string;
  videoTitle: string;
  updatedAt?: string;
}

export interface TrainingProgressRecord {
  moduleId: string;
  completedStepIds: string[];
  quizPassed: boolean;
  quizScore?: number;
  userId?: string;
  userName?: string;
  updatedAt?: string;
}
