import type {
  CallSprintBlock,
  ClientMood,
  IssueCategoryKey,
  PortfolioItem,
  SalesStage,
  SiteComplexity,
  TerritorySlot,
  WorkProficiency,
} from '../types';

export const COUNTIES = [
  'Marion',
  'Hamilton',
  'Hendricks',
  'Johnson',
  'Boone',
  'Hancock',
  'Morgan',
] as const;

export const TRADES = [
  'Commercial Roofing',
  'Commercial HVAC & Mechanical',
  'Commercial Electrical',
  'Commercial Plumbing & Grease Traps',
  'Commercial Paving & Concrete',
  'Commercial Janitorial & Restoration',
] as const;

export interface StageScript {
  key: SalesStage;
  label: string;
  hook: string;
  points: string[];
  objections: { q: string; a: string }[];
  cta: string;
}

export const STAGE_SCRIPTS: Record<SalesStage, StageScript> = {
  initialContact: {
    key: 'initialContact',
    label: 'Initial Contact',
    hook: 'Hi [Contact Name], this is William with Heritage Commercial Partners here in Central Indiana. I am calling because our exclusive [Trade] partner slot for [County] County is currently open, and before we offer it to another contractor in your area, I wanted to see if you are taking on new commercial bids this quarter.',
    points: [
      'Confirm they handle commercial work in [County] County and have capacity for additional estimate appointments.',
      'Reference their specific audit finding: [Audit Finding].',
      'Explain the model in 1 sentence: 1 exclusive commercial [Trade] partner per county across 7 Central Indiana counties, booking showed-up commercial appointments while strengthening Google Business Profile visibility.',
      'Keep the first call under 3 minutes; the only goal is booking a 15-minute discovery review.',
    ],
    objections: [
      {
        q: 'We already get enough referrals.',
        a: 'Referrals are great, and most of our best partners start there. The gap is when a commercial property manager searches Google in [County] County and calls whoever shows up first. Locking the county slot keeps your local competitor out of that lane.',
      },
      {
        q: 'Send me an email.',
        a: 'Happy to send over our [County] County overview and audit summary in about 15 minutes right after we hang up. What is the best email, and if it looks relevant, is Thursday morning or Friday afternoon better for 10 minutes?',
      },
      {
        q: 'We got burned by a marketing agency before.',
        a: 'I hear that a lot in commercial trades. That is why we offer a 30-Day Proof Pilot with a 45-Day Make-Money Refund Guarantee, so you see real showed-up commercial meetings before committing long term.',
      },
    ],
    cta: 'Let us put 15 minutes on the calendar to review your [County] County territory slot and walk through your commercial lead flow.',
  },
  discovery: {
    key: 'discovery',
    label: 'Discovery',
    hook: 'Thanks for making time, [Contact Name]. Before I show you anything on our side, I want to hear what is actually happening with your commercial pipeline in [County] County right now so we capture every bottleneck accurately.',
    points: [
      'Switch to Capture -> Voice Issues so they can describe their commercial lead, Google Business Profile, or site conversion gaps in their own words.',
      'Lock in 3 numbers: average commercial job value, current close rate, and target monthly commercial estimates.',
      'If on site, run a 60-second Guided Site Walkthrough Video in Capture to calculate total onsite media capture time needed.',
    ],
    objections: [
      {
        q: 'Our commercial deals take months to close.',
        a: 'That is normal in commercial work. Our focus is getting you in front of qualified decision-makers on showed-up walkthroughs and making sure your Google Business Profile and site convert them during bid evaluation.',
      },
      {
        q: 'We do not have time to manage another tool.',
        a: 'You will not have to. We handle the outreach, Google Business Profile optimization, and appointment setting. Your team just shows up to booked commercial walkthroughs.',
      },
    ],
    cta: 'Let us plug your average commercial job value into the ROI Calculator right now and test the 30-Day Proof Pilot math.',
  },
  proofPilotPitch: {
    key: 'proofPilotPitch',
    label: 'Proof Pilot Pitch',
    hook: '[Contact Name], based on your numbers, here is the cleanest way to test this without risk: our 30-Day Proof Pilot for [County] County [Trade].',
    points: [
      '30-Day Proof Pilot: $1,250/mo + $200 per showed-up commercial meeting.',
      'Commercial Growth: $2,200/mo flat once proven. Mid-Market Multi-County: $3,500+/mo across Central Indiana.',
      'Backed by our 45-Day Make-Money Refund Guarantee on Published Rates.',
      'Confirm 1-partner-per-trade-per-county exclusivity: once claimed, Heritage Commercial Partners turns away rival [Trade] shops in [County] County.',
    ],
    objections: [
      {
        q: 'Can we pay strictly per closed deal?',
        a: 'We keep our base low ($1,250/mo + $200 per showed-up meeting) so we can fund dedicated Central Indiana outreach and GBP optimization, and we protect your downside with the 45-Day Make-Money Refund Guarantee.',
      },
      {
        q: 'I need to talk to my partner first.',
        a: 'Makes total sense. I will send the exact ROI summary and territory slot status in 15 minutes so your partner sees every number clearly. Can we hold 10 minutes in two days to answer their questions?',
      },
    ],
    cta: 'Let us mark your [County] County [Trade] slot as Pending today and pick a start date for the 30-Day Proof Pilot.',
  },
  followUp: {
    key: 'followUp',
    label: 'Follow-Up',
    hook: 'Hi [Contact Name], William with Heritage Commercial Partners checking back in on the [County] County [Trade] Proof Pilot we reviewed. Did you and your team have any questions on the ROI numbers or the 45-day guarantee?',
    points: [
      'Reference the exact audit finding or client issue recorded in Discovery.',
      'Give a calm, honest update on [County] County slot availability (no artificial urgency).',
      'Either lock the kickoff date this week or release the hold cleanly if timing is not right.',
    ],
    objections: [
      {
        q: 'Things got busy on a big job, call me next month.',
        a: 'Glad the crew is busy. Want me to place a quick calendar hold for next month? Just a heads-up, the [County] County slot remains open until a Proof Pilot is locked in.',
      },
      {
        q: 'We are comparing another agency.',
        a: 'Smart to compare. Two quick questions to ask them: do they lock your county exclusively so they never market your rivals, and do they back the first 45 days with a refund guarantee?',
      },
    ],
    cta: 'Ready to lock [County] County and schedule a 20-minute onboarding kickoff?',
  },
  onboarding: {
    key: 'onboarding',
    label: 'Onboarding',
    hook: 'Welcome aboard, [Contact Name]. Your [County] County [Trade] slot is officially locked exclusively for [Company Name]. Today takes 20 minutes to collect your service areas, Google Business Profile access, calendar link, and onsite capture window.',
    points: [
      'Confirm target commercial property types, minimum job size, and disqualified work.',
      'Confirm calendar availability for showed-up commercial estimates and notification contacts.',
      'Schedule onsite photo and video capture using our Site Walkthrough estimate ([Estimated Capture Minutes] minutes).',
      'Review Week 1 through Week 4 milestones for the 30-Day Proof Pilot.',
    ],
    objections: [
      {
        q: 'I do not know our Google Business Profile login.',
        a: 'No problem. We can walk through requesting manager access together in 2 minutes right after this call and send a 1-click checklist.',
      },
    ],
    cta: 'Sending your onboarding recap in 15 minutes so we can launch Week 1 outreach right away.',
  },
};

export const MOOD_OPTIONS: { id: ClientMood; label: string; short: string }[] = [
  { id: 'busy', label: 'Busy / Short on Time', short: 'Busy' },
  { id: 'skeptical', label: 'Skeptical / Proof-Driven', short: 'Skeptical' },
  { id: 'overwhelmed', label: 'Overwhelmed', short: 'Overwhelmed' },
  { id: 'readyToMove', label: 'Warm / Ready to Move', short: 'Ready' },
];

export const PROFICIENCY_OPTIONS: { id: WorkProficiency; label: string; short: string }[] = [
  { id: 'fieldOwnerSimple', label: 'Field Owner (Simple Steps)', short: 'Field Owner' },
  { id: 'hasOfficeManager', label: 'Has Office Manager', short: 'Office Manager' },
  { id: 'systemsSavvy', label: 'Systems-Savvy', short: 'Systems-Savvy' },
];

/**
 * Generates an em-dash-free personalized 15-minute post-call follow-up message
 * matching the Swift ProspectFollowUpProfile rules.
 */
export function buildPersonalizedFollowUp(params: {
  contactName: string;
  companyName: string;
  countyName: string;
  tradeName: string;
  stage: SalesStage;
  auditFinding?: string;
  mood: ClientMood;
  proficiency: WorkProficiency;
  estimatedCaptureMinutes?: number;
}): { subject: string; body: string; actionItems: string[] } {
  const cleanContact =
    params.contactName && !params.contactName.toLowerCase().includes('verify')
      ? params.contactName.split(/[;(]/)[0].trim()
      : 'there';
  const captureMins = params.estimatedCaptureMinutes ?? 60;

  const openerByMood: Record<ClientMood, string> = {
    busy: `Hi ${cleanContact}, keeping this brief following our call about ${params.companyName} in ${params.countyName} County.`,
    skeptical: `Hi ${cleanContact}, thanks for your time today. Here are the concrete Proof Pilot numbers ($1,250/mo + $200 per showed-up commercial meeting), 1-partner-per-county exclusivity, and our 45-Day Make-Money Refund Guarantee for ${params.countyName} County ${params.tradeName}.`,
    overwhelmed: `Hi ${cleanContact}, great speaking with you about ${params.companyName}. We put what needs done into a simple, stress-free checklist so your crew stays focused in the field.`,
    readyToMove: `Hi ${cleanContact}, excited to move forward and lock exclusive ${params.countyName} County ${params.tradeName} rights for ${params.companyName}.`,
  };

  const findingSentence =
    params.auditFinding && params.stage === 'initialContact'
      ? ` We also noted this quick win from our audit: ${params.auditFinding}.`
      : '';

  let actionItems: string[];
  switch (params.proficiency) {
    case 'fieldOwnerSimple':
      actionItems = [
        'Reply with a 10-minute window tomorrow so I can walk you through clicking Accept on Google Maps access.',
        `Pick a ${captureMins}-minute window for our onsite walkthrough capture.`,
      ];
      break;
    case 'hasOfficeManager':
      actionItems = [
        'Forward this checklist to your office manager to grant Google Business Profile manager access.',
        'Share your commercial estimate booking calendar link.',
        `Confirm a ${captureMins}-minute onsite photo and video capture window.`,
      ];
      break;
    case 'systemsSavvy':
      actionItems = [
        'Review our Published Rates ($1,250/mo + $200/showed-up meeting Proof Pilot) and FAQPage AEO setup at https://heritagecommercialpartners.com.',
        'Add william@heritagecommercialpartners.com as Google Business Profile manager.',
        `Confirm kickoff date to lock exclusive ${params.countyName} County rights.`,
      ];
      break;
  }

  const numberedItems = actionItems.map((item, i) => `${i + 1}. ${item}`).join('\n');
  const body = `${openerByMood[params.mood]}${findingSentence}\n\nWhat needs done next:\n${numberedItems}\n\nFull details are at https://heritagecommercialpartners.com.\nBest,\nWilliam Heritage, Heritage Commercial Partners`;

  return {
    subject: `${params.countyName} County ${params.tradeName} Next Steps (${params.companyName})`,
    body,
    actionItems,
  };
}

export interface GuidedCategoryDef {
  key: IssueCategoryKey;
  label: string;
  prefix: string;
  questions: { q: string; chips: string[]; feedsRoiDeal?: boolean }[];
}

export const GUIDED_ISSUE_CATEGORIES: Record<IssueCategoryKey, GuidedCategoryDef> = {
  leadVolume: {
    key: 'leadVolume',
    label: 'Low Commercial Lead Volume',
    prefix: 'Commercial Pipeline Gap',
    questions: [
      {
        q: 'How many qualified commercial estimates are you getting per month right now?',
        chips: ['0 to 2', '3 to 5', '6 to 10', '10+'],
      },
      {
        q: 'What is the average value of one commercial job for your team?',
        chips: ['$10,000', '$25,000', '$65,000', '$150,000'],
        feedsRoiDeal: true,
      },
      {
        q: 'Which Central Indiana county do you want to win more bids in first?',
        chips: ['Marion', 'Hamilton', 'Hendricks', 'Johnson', 'Boone', 'Hancock', 'Morgan'],
      },
    ],
  },
  gbpVisibility: {
    key: 'gbpVisibility',
    label: 'Google Business Profile Visibility',
    prefix: 'Google Maps & GBP Visibility Issue',
    questions: [
      {
        q: 'What is the main issue you see on Google Maps today?',
        chips: ['Not showing in top 3', 'Wrong service area', 'Few recent reviews', 'Suspended or unverified'],
      },
      {
        q: 'Do you currently have owner or manager access to your Google Business Profile?',
        chips: ['Yes, full access', 'Not sure who owns it', 'No profile yet'],
      },
      {
        q: 'Do you have recent job-site photos and team visuals ready to upload?',
        chips: ['Yes', 'A few old ones', 'No, need onsite capture'],
      },
    ],
  },
  websiteConversion: {
    key: 'websiteConversion',
    label: 'Website Conversion',
    prefix: 'Website & Bid Conversion Gap',
    questions: [
      {
        q: 'What happens when a commercial buyer visits your current website?',
        chips: ['Looks outdated', 'No commercial trade pages', 'Hard to request a bid', 'No website right now'],
      },
      {
        q: 'Are you showing up when buyers ask AI search or Google for your commercial trade?',
        chips: ['No', 'Rarely', 'Not sure'],
      },
      {
        q: 'What is the #1 action you want a commercial prospect to take on your site?',
        chips: ['Book a walkthrough', 'Call directly', 'Request a commercial quote'],
      },
    ],
  },
  followUpSpeed: {
    key: 'followUpSpeed',
    label: 'Follow-Up Speed',
    prefix: 'Lead Response & Follow-Up Bottleneck',
    questions: [
      {
        q: 'How quickly does someone usually call back a new commercial inquiry?',
        chips: ['Under 15 minutes', 'Same day', '1 to 3 days', 'Often missed in the field'],
      },
      {
        q: 'Who handles callbacks and estimate scheduling today?',
        chips: ['Owner in the field', 'Office manager', 'Sales rep', 'Voicemail only'],
      },
      {
        q: 'Roughly how many commercial quotes go cold each month due to slow follow-up?',
        chips: ['1 to 2', '3 to 5', '6+', 'Not tracked'],
      },
    ],
  },
  territoryCompetition: {
    key: 'territoryCompetition',
    label: 'Territory Competition',
    prefix: 'Local Competitor Pressure',
    questions: [
      {
        q: 'Which competitors are currently taking the top commercial spots in your county?',
        chips: ['National franchises', '1 to 2 local shops', 'Out-of-county contractors', 'Not sure'],
      },
      {
        q: 'What sets your crew apart once you get on site to bid?',
        chips: ['Faster turnaround', 'Commercial specialization', 'Longer warranty', 'Local Central Indiana team'],
      },
      {
        q: 'How important is locking exclusive county protection against local rivals?',
        chips: ['Must-have', 'Very important', 'Nice to have'],
      },
    ],
  },
  other: {
    key: 'other',
    label: 'Other Priority',
    prefix: 'Client Priority Note',
    questions: [
      {
        q: 'How much is this issue costing your team in time or missed revenue each month?',
        chips: ['Under $5k', '$5k to $20k', '$20k+', 'Mainly owner time'],
      },
      {
        q: 'How soon do you want this solved?',
        chips: ['Immediately (this month)', 'Within 30 to 60 days', 'Next quarter'],
      },
      {
        q: 'Who else needs to see our recommendation before you decide?',
        chips: ['Just me', 'Business partner', 'Operations / Estimator'],
      },
    ],
  },
};

export const WALKTHROUGH_ZONE_PROMPTS = [
  'Zone 1: Exterior & Signage. Hold 3 seconds on the street view, building front, and logo.',
  'Zone 2: Main Floor / Work Area. Walk slowly down the center and pan smoothly left to right.',
  'Zone 3: Equipment & Focal Points. Pause 3 seconds on key trucks, machinery, or problem areas.',
  'Zone 4: Secondary Rooms & Access. Capture loading docks, offices, or tight access points.',
];

export function estimateCaptureMinutes(
  walkthroughSeconds: number,
  zoneCount: number,
  complexity: SiteComplexity
): number {
  const multiplier = complexity === 'detailed' ? 1.5 : complexity === 'multiArea' ? 2.0 : 1.0;
  const setupBuffer = 20.0;
  const walkMinutes = Math.max(1.0, walkthroughSeconds / 60.0);
  const activeZones = Math.max(1, zoneCount);
  const rawCapture = activeZones * 12.0 + walkMinutes * 4.0;
  const total = setupBuffer + rawCapture * multiplier;
  return Math.ceil(total / 15.0) * 15;
}

export function createInitialTerritorySlots(): TerritorySlot[] {
  const slots: TerritorySlot[] = [];
  const now = new Date().toISOString();
  COUNTIES.forEach((county, ci) => {
    TRADES.forEach((trade, ti) => {
      let status: 'open' | 'pending' | 'claimed' = 'open';
      let partnerNotes = '';
      if (ci === 0 && ti === 0) {
        status = 'claimed';
        partnerNotes = 'Exclusive Marion County commercial roofing partner active on Commercial Growth.';
      } else if (ci === 0 && ti === 1) {
        status = 'pending';
        partnerNotes = 'Proof Pilot review scheduled for commercial HVAC slot.';
      } else if (ci === 1 && ti === 0) {
        status = 'pending';
        partnerNotes = 'Hamilton County discovery call completed; awaiting partner sign-off.';
      }
      slots.push({
        id: `${county}-${ti}`,
        county,
        trade,
        status,
        partnerNotes,
        updatedAt: now,
      });
    });
  });
  return slots;
}

export function createInitialCallSprints(): CallSprintBlock[] {
  return [
    {
      id: 'morning',
      label: 'Morning Call Block',
      scheduledWindow: '09:00 AM - 09:30 AM',
      durationSeconds: 30 * 60,
      elapsedSeconds: 0,
      status: 'idle',
      dialsCount: 0,
      connectedCount: 0,
      meetingsBooked: 0,
    },
    {
      id: 'afternoon',
      label: 'Afternoon Call Block',
      scheduledWindow: '02:00 PM - 02:30 PM',
      durationSeconds: 30 * 60,
      elapsedSeconds: 0,
      status: 'idle',
      dialsCount: 0,
      connectedCount: 0,
      meetingsBooked: 0,
    },
  ];
}

export const SPRINT_TIMELINE_PHASES = [
  {
    id: 'warmup',
    startMin: 0,
    endMin: 5,
    title: '00-05m Warm-Up',
    detail: 'Verify Track A/B bugs & dial first 2 priority owners',
  },
  {
    id: 'power',
    startMin: 5,
    endMin: 15,
    title: '05-15m Core Power Dials',
    detail: 'Tier 0 & Tier 1 decision makers (3-4 direct dials)',
  },
  {
    id: 'momentum',
    startMin: 15,
    endMin: 25,
    title: '15-25m Callbacks & Follow-Up',
    detail: 'Stage 2-4 callbacks & county exclusivity holds',
  },
  {
    id: 'wrapup',
    startMin: 25,
    endMin: 30,
    title: '25-30m Debrief & 15m Queue',
    detail: 'Log notes & queue personalized post-call recaps',
  },
] as const;

export const PORTFOLIO_ITEMS: PortfolioItem[] = [
  {
    id: 'v5',
    title: 'V5 Broadsheet Flagship',
    trade: 'Flagship',
    url: 'https://heritagecommercialpartners.com',
    summary:
      'Editorial broadsheet homepage presenting Published Rates, the 45-Day Make-Money Refund Guarantee, and Central Indiana county exclusivity.',
    highlights: [
      'Static FAQPage JSON-LD structured for AI Search (AEO)',
      'Offline-ready broadsheet typography and layout',
      'Zero em dashes across all published commercial copy',
    ],
    featured: true,
    layoutKind: 'broadsheet',
  },
  {
    id: 't1',
    title: 'Commercial Roofing Trade Page',
    trade: 'Commercial Roofing',
    url: 'https://heritagecommercialpartners.com/commercial-roofing',
    summary:
      'Dedicated county-targeted TPO, EPDM, and commercial restoration landing page designed for facility directors and property managers.',
    highlights: [
      'County-exclusive Central Indiana SEO architecture',
      'Direct commercial roof inspection booking CTA',
      'Google Business Profile category & photo alignment',
    ],
    layoutKind: 'trade',
  },
  {
    id: 't2',
    title: 'Commercial HVAC & Mechanical Page',
    trade: 'Commercial HVAC & Mechanical',
    url: 'https://heritagecommercialpartners.com/commercial-hvac',
    summary:
      'High-trust commercial rooftop unit replacement and preventative maintenance showcase built for rapid mobile RFQ intake.',
    highlights: [
      '44px tap-friendly commercial estimate request flow',
      'Clear Central Indiana service-area authority signals',
      'Offline snapshot ready for field consultations',
    ],
    layoutKind: 'trade',
  },
  {
    id: 't3',
    title: 'AEO & Commercial Buyer FAQ Hub',
    trade: 'All Trades',
    url: 'https://heritagecommercialpartners.com/faq/',
    summary:
      'Structured commercial buyer Q&A engineered for Google Search and AI answer engines with transparent Proof Pilot terms.',
    highlights: [
      'FAQPage schema markup for commercial trade queries',
      'Transparent Published Rates and refund guarantee breakdown',
      'Instant share link for post-call 15-minute recaps',
    ],
    layoutKind: 'aeo',
  },
];
