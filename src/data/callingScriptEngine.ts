import type {
  AuditedAccount,
  ClientMood,
  SalesStage,
  WorkProficiency,
} from '../types';
import { TRACK_PROCESSES } from './accounts88';
import { MOOD_OPTIONS, PROFICIENCY_OPTIONS, STAGE_SCRIPTS } from './scriptsAndSeeds';

export type IndustryArchetypeKey =
  | 'roofingExteriors'
  | 'hvacMechanical'
  | 'electricalPower'
  | 'fireProtection'
  | 'plumbingKitchen'
  | 'pavingConcreteFlooring'
  | 'janitorialExteriorCleaning'
  | 'groundsSiteServices'
  | 'industrialManufacturing'
  | 'commercialSpecialty';

export interface IndustryScriptProfile {
  key: IndustryArchetypeKey;
  label: string;
  buyerTitles: string;
  commercialWorkExamples: string;
  typicalBidRange: string;
  stageLeadIns: Record<SalesStage, string>;
  industryTalkingPoint: string;
  discoveryQuestions: string[];
  industryObjection: { q: string; a: string };
  voicemailAngle: string;
}

export interface ContextAwareCallScript {
  stage: SalesStage;
  stageLabel: string;
  industry: IndustryScriptProfile;
  contactDisplayName: string;
  trackLabel: string;
  trackOfferNote: string;
  pacingCue: {
    moodLabel: string;
    proficiencyLabel: string;
    guidance: string;
  };
  estimatedCallLength: string;
  openingHook: string;
  industryBridge: string;
  auditContext: string;
  talkingPoints: { id: string; text: string; source: 'stage' | 'industry' | 'track' }[];
  discoveryQuestions: string[];
  objections: { q: string; a: string; source: 'industry' | 'stage' }[];
  voicemailScript: string;
  closingCta: string;
  brandVoiceGuardrails: string[];
}

const INDUSTRY_PROFILES: Record<IndustryArchetypeKey, IndustryScriptProfile> = {
  roofingExteriors: {
    key: 'roofingExteriors',
    label: 'Commercial Roofing & Exteriors',
    buyerTitles: 'commercial property managers, warehouse owners, and facility directors',
    commercialWorkExamples: 'flat roof inspections, TPO/EPDM replacements, and multi-building maintenance bids',
    typicalBidRange: '$25,000 to $150,000+ per commercial roof',
    stageLeadIns: {
      initialContact:
        'When a facility director in [County] County searches for flat roof repair or TPO bids, we make sure your shop is the first verified local commercial roofer they call.',
      discovery:
        'Most commercial roofers we talk to in Central Indiana have strong referral crews, but lose high-margin flat roof and restoration bids to whoever ranks first on Google Maps.',
      proofPilotPitch:
        'One commercial flat roof or coating bid typically pays for an entire year of our Proof Pilot, and locking [County] County keeps neighboring roofers out of your territory.',
      followUp:
        'Commercial roof inspections and capital budgets move fast once leaks start, so getting your [County] County commercial visibility locked in now puts you ahead of bid season.',
      onboarding:
        'During our onsite capture we will highlight your commercial roofing trucks, safety gear, and completed flat-roof systems so facility directors trust your crew before they even dial.',
    },
    industryTalkingPoint:
      'Highlight commercial-only buyer targeting (property managers and warehouse directors requesting TPO, EPDM, and metal roof inspections, not small residential shingle repairs).',
    discoveryQuestions: [
      'What split of your revenue right now is commercial flat roof and restoration versus residential?',
      'When a warehouse or retail plaza owner in [County] County needs an inspection, how do they find you today?',
      'What is your ideal minimum commercial roof size or ticket value for a new bid walkthrough?',
    ],
    industryObjection: {
      q: 'We only want commercial flat roofs, not residential shingle storm chasers.',
      a: 'That is exactly why we built Heritage Commercial Partners strictly for B2B commercial trades. Our outreach and Google Business Profile positioning filter for facility managers and commercial building owners, not residential repair calls.',
    },
    voicemailAngle:
      'commercial flat roof and restoration estimate appointments with local property managers',
  },
  hvacMechanical: {
    key: 'hvacMechanical',
    label: 'Commercial HVAC & Mechanical',
    buyerTitles: 'facility managers, building engineers, and multi-site operations directors',
    commercialWorkExamples: 'rooftop unit (RTU) replacements, preventative maintenance agreements, and commercial refrigeration retrofits',
    typicalBidRange: '$15,000 to $85,000+ per RTU or PM contract',
    stageLeadIns: {
      initialContact:
        'We help one commercial mechanical shop per county capture high-value RTU replacements and annual preventative maintenance contracts directly from [County] County facility managers.',
      discovery:
        'Commercial HVAC shops rarely need more residential service calls. The real growth comes from recurring PM contracts and rooftop unit changeouts with local facility directors.',
      proofPilotPitch:
        'Landing just one commercial RTU replacement or multi-building PM contract in [County] County covers the 30-Day Proof Pilot several times over.',
      followUp:
        'Facility directors lock in seasonal preventative maintenance and replacement budgets early, so claiming the [County] County mechanical slot now protects your commercial pipeline.',
      onboarding:
        'We will align your Google Business Profile categories and onsite visuals around commercial RTUs, chillers, and maintenance fleets so building managers know you handle commercial tonnage.',
    },
    industryTalkingPoint:
      'Position around recurring commercial preventative maintenance contracts and rooftop unit (RTU) replacement walkthroughs in [County] County.',
    discoveryQuestions: [
      'Are you looking to add more recurring commercial PM contracts, or focus on RTU and mechanical changeout bids?',
      'Which commercial property types fit your techs best (warehouses, offices, cold storage, or restaurants)?',
      'What is the average first-year value of a commercial mechanical account for your team?',
    ],
    industryObjection: {
      q: 'Our techs are already slammed with emergency service calls.',
      a: 'We hear that constantly from strong mechanical shops. The goal is not flooding your dispatch with low-margin emergency tickets. It is booking planned commercial PM walkthroughs and RTU replacement quotes that build predictable revenue.',
    },
    voicemailAngle:
      'planned commercial HVAC maintenance contracts and RTU replacement walkthroughs',
  },
  electricalPower: {
    key: 'electricalPower',
    label: 'Commercial Electrical & Power Systems',
    buyerTitles: 'general contractors, industrial plant managers, and commercial facility directors',
    commercialWorkExamples: 'tenant build-outs, 3-phase service upgrades, commercial generator installs, and low-voltage security projects',
    typicalBidRange: '$18,000 to $120,000+ per commercial build-out or upgrade',
    stageLeadIns: {
      initialContact:
        'We partner with one commercial electrical contractor per Central Indiana county to book direct bid walkthroughs with local GCs, warehouse managers, and facility directors.',
      discovery:
        'Most commercial electrical teams rely on a handful of general contractors, which creates gaps whenever a GC slows down. Direct facility relationships balance out that pipeline.',
      proofPilotPitch:
        'One tenant build-out, panel upgrade, or backup power project in [County] County covers the Proof Pilot immediately, with full county exclusivity against rival electrical shops.',
      followUp:
        'Commercial build-outs and backup power upgrades go to the electrical contractors who show up first and respond fastest during bid evaluation.',
      onboarding:
        'We will verify your licensing visibility, commercial capability pages, and direct commercial estimate intake so plant managers and GCs can book a site walk without friction.',
    },
    industryTalkingPoint:
      'Emphasize direct commercial tenant build-outs, industrial service upgrades, and backup power walkthroughs so they are not solely dependent on GC bid lists.',
    discoveryQuestions: [
      'How much of your commercial electrical work comes direct from building owners versus bidding through GCs?',
      'What commercial job size or voltage scope makes a site walkthrough worth sending your estimator out?',
      'Are there specific industrial parks or commercial corridors in [County] County you want to win more work in?',
    ],
    industryObjection: {
      q: 'Most of our commercial electrical work comes from GCs we already know.',
      a: 'GC relationships are the backbone of commercial electrical, and we never replace them. What we add is direct facility-owner demand for service upgrades, lighting retrofits, and backup power where margins are higher and you are not competing against five low-bid subs.',
    },
    voicemailAngle:
      'direct commercial electrical walkthroughs with local facility directors and general contractors',
  },
  fireProtection: {
    key: 'fireProtection',
    label: 'Fire Protection & Life Safety',
    buyerTitles: 'commercial property managers, safety directors, and warehouse compliance managers',
    commercialWorkExamples: 'annual NFPA inspections, sprinkler system retrofits, alarm monitoring, and fire suppression contracts',
    typicalBidRange: '$8,000 to $65,000+ per recurring inspection or retrofit account',
    stageLeadIns: {
      initialContact:
        'When a commercial building manager in [County] County needs an NFPA inspection vendor or sprinkler retrofit, we put your team first in line as our exclusive local fire protection partner.',
      discovery:
        'In fire protection, winning the recurring inspection account opens the door to every repair, deficiency quote, and tenant build-out for years.',
      proofPilotPitch:
        'Because fire protection accounts renew annually, locking the [County] County slot builds compounding recurring commercial revenue backed by our 45-day guarantee.',
      followUp:
        'Compliance deadlines never pause for commercial buildings, so keeping your shop visible on Google Maps and in direct buyer outreach captures accounts switching away from slow national chains.',
      onboarding:
        'We will spotlight your local Central Indiana response times, inspection credentials, and commercial suppression capabilities so safety managers choose a responsive local team.',
    },
    industryTalkingPoint:
      'Focus on recurring commercial NFPA inspection contracts and deficiency repair pipelines where local responsiveness beats slow national life-safety chains.',
    discoveryQuestions: [
      'Are you targeting more recurring commercial inspection contracts, or larger sprinkler and suppression retrofit bids?',
      'What frustrates local property managers most about the national fire protection chains in [County] County?',
      'What is the typical annual value of a multi-building commercial fire protection account for you?',
    ],
    industryObjection: {
      q: 'Building owners stay locked into national fire protection vendors.',
      a: 'They stay until a missed inspection window or a slow deficiency quote puts their occupancy compliance at risk. Putting your local Central Indiana crew right in front of those facility managers is how our partners win switching accounts.',
    },
    voicemailAngle:
      'recurring commercial fire protection inspection accounts and local retrofit bids',
  },
  plumbingKitchen: {
    key: 'plumbingKitchen',
    label: 'Commercial Plumbing, Grease & Kitchen Systems',
    buyerTitles: 'multi-unit restaurant operators, hospitality managers, and commercial facility directors',
    commercialWorkExamples: 'grease trap servicing, NFPA 96 hood cleaning, commercial kitchen equipment repair, and commercial repipes',
    typicalBidRange: '$6,000 to $45,000+ per commercial service contract or project',
    stageLeadIns: {
      initialContact:
        'We work with one commercial plumbing and kitchen-service partner per county to capture recurring multi-location restaurant, school, and facility accounts in [County] County.',
      discovery:
        'Commercial plumbing and kitchen maintenance buyers care about two things: showing up on schedule so they pass health and fire inspections, and having one dependable local number.',
      proofPilotPitch:
        'Adding even two recurring multi-unit restaurant or commercial facility accounts in [County] County turns the 30-Day Proof Pilot cash-positive fast.',
      followUp:
        'Multi-location operators regularly review their grease trap, hood, and commercial plumbing vendors each quarter, so having your [County] County lane locked keeps competitors out.',
      onboarding:
        'We will highlight your commercial-grade equipment, clean inspection documentation, and rapid response coverage across [County] County.',
    },
    industryTalkingPoint:
      'Anchor on recurring commercial service routes (restaurants, schools, medical, and hospitality facilities) that generate predictable monthly or quarterly billing.',
    discoveryQuestions: [
      'Which commercial accounts bring the best recurring value for your crews (restaurants, healthcare, schools, or commercial offices)?',
      'How many multi-location commercial groups could your current service routes add this quarter?',
      'When an operator fails a grease or hood inspection in [County] County, do you show up first on Google Maps?',
    ],
    industryObjection: {
      q: 'We do not want one-off residential drain calls.',
      a: 'Agreed. Everything we build and every appointment we set is filtered strictly for commercial kitchens, property managers, and facility directors looking for recurring commercial service.',
    },
    voicemailAngle:
      'recurring commercial plumbing and kitchen maintenance accounts with multi-unit operators',
  },
  pavingConcreteFlooring: {
    key: 'pavingConcreteFlooring',
    label: 'Commercial Paving, Concrete & Industrial Coatings',
    buyerTitles: 'commercial property managers, HOA/retail asset managers, and warehouse operations leads',
    commercialWorkExamples: 'asphalt paving, parking lot sealcoating, commercial concrete flatwork, epoxy industrial flooring, and commercial painting',
    typicalBidRange: '$20,000 to $110,000+ per lot, slab, or facility coating job',
    stageLeadIns: {
      initialContact:
        'Commercial property managers in [County] County are actively budgeting lot paving, concrete repair, and facility coating bids, and our exclusive local slot for your trade is currently open.',
      discovery:
        'High-ticket paving, concrete, and industrial coating jobs are won when your crew gets invited to walk the site early before three competitors submit cookie-cutter bids.',
      proofPilotPitch:
        'One commercial parking lot, warehouse floor coating, or commercial repaint pays for our entire Proof Pilot many times over, and locks [County] County exclusively for [Company Name].',
      followUp:
        'Commercial capital improvement projects get scheduled weeks in advance around weather and tenant shutdowns, so locking your [County] County pipeline now keeps your crews booked solid.',
      onboarding:
        'Our onsite walkthrough capture will showcase your heavy equipment, finish quality, and active commercial crews so property managers immediately see commercial scale.',
    },
    industryTalkingPoint:
      'Emphasize high-ticket commercial site walks (retail lots, industrial slabs, warehouse epoxy, and commercial repaints) booked directly with asset and property managers.',
    discoveryQuestions: [
      'What is your sweet-spot commercial square footage or bid size for paving, concrete, or coating projects?',
      'How far ahead are you trying to book commercial crews for the upcoming capital budget cycle?',
      'Do property managers in [County] County currently see recent commercial project photos on your Google Business Profile?',
    ],
    industryObjection: {
      q: 'Commercial paving and painting are seasonal and weather-dependent.',
      a: 'Exactly why building the bid calendar ahead of peak season matters. Booking commercial walkthroughs now fills your schedule with higher-margin commercial lots and indoor warehouse coatings instead of scrambling mid-season.',
    },
    voicemailAngle:
      'commercial lot, concrete, and facility coating bid walkthroughs with property managers',
  },
  janitorialExteriorCleaning: {
    key: 'janitorialExteriorCleaning',
    label: 'Commercial Janitorial, Restoration & Exterior Care',
    buyerTitles: 'commercial building managers, medical/office administrators, and fleet directors',
    commercialWorkExamples: 'recurring commercial janitorial contracts, commercial water/fire mitigation, building exterior washing, and fleet wash routes',
    typicalBidRange: '$18,000 to $75,000+ annualized commercial contract value',
    stageLeadIns: {
      initialContact:
        'We partner with one commercial facility-care operator per county to book direct walkthroughs with [County] County office, medical, and industrial building managers.',
      discovery:
        'In commercial janitorial, restoration, and fleet care, buyers switch vendors when communication slips. Showing up consistently and professionally on the first touch wins the walkthrough.',
      proofPilotPitch:
        'One recurring commercial building contract or fleet wash route in [County] County pays for the Proof Pilot month after month, with strict county exclusivity.',
      followUp:
        'Building managers routinely re-bid facility care contracts when service drops off, so keeping your name in front of [County] County decision makers captures those switches cleanly.',
      onboarding:
        'We will set clear commercial minimums (square footage, shift requirements, or fleet count) before Week 1 outreach launches so every booked walkthrough fits your crew.',
    },
    industryTalkingPoint:
      'Highlight annualized recurring contract value and strict pre-qualification (minimum square footage, fleet count, or commercial-only facilities) before booking a walkthrough.',
    discoveryQuestions: [
      'What is your minimum monthly contract size or building square footage to make a commercial walkthrough worthwhile?',
      'Which facilities are your highest-retention accounts right now (medical offices, industrial warehouses, or multi-tenant commercial)?',
      'How quickly does your team follow up when a commercial building manager requests a walkthrough?',
    ],
    industryObjection: {
      q: 'Commercial cleaning bids always turn into a race to the bottom on price.',
      a: 'That happens on public bid portals. When we put you directly in front of local facility managers who are frustrated with an unreliable current vendor, the conversation starts around reliability and accountability, not lowest price.',
    },
    voicemailAngle:
      'qualified commercial facility walkthroughs and recurring service contracts',
  },
  groundsSiteServices: {
    key: 'groundsSiteServices',
    label: 'Commercial Grounds, Access & Site Services',
    buyerTitles: 'industrial park managers, commercial property managers, and logistics facility directors',
    commercialWorkExamples: 'commercial snow & grounds contracts, automated gate & perimeter fencing, loading dock/overhead door service, and commercial roll-off dumpsters',
    typicalBidRange: '$15,000 to $90,000+ per commercial site contract or install',
    stageLeadIns: {
      initialContact:
        'Logistics hubs and commercial properties across [County] County rely on dependable local site-service vendors, and our exclusive slot for your trade in [County] County is open right now.',
      discovery:
        'Whether it is a stuck loading dock, commercial perimeter gate, roll-off schedule, or snow contract, industrial managers value local Central Indiana reliability above everything else.',
      proofPilotPitch:
        'One industrial park contract, loading dock package, or multi-site snow/grounds agreement in [County] County pays back the Proof Pilot immediately.',
      followUp:
        'Commercial property managers lock in site-service and access vendors ahead of operational peaks, so holding the [County] County slot keeps your local rivals out of that lane.',
      onboarding:
        'We will map your exact commercial service radius, equipment capacity, and response SLA so every booked site walkthrough matches your crews.',
    },
    industryTalkingPoint:
      'Target logistics parks, distribution centers, and multi-site commercial properties in [County] County that need dependable local response and multi-year site contracts.',
    discoveryQuestions: [
      'Are you targeting more multi-site commercial contracts or larger commercial installation and replacement jobs?',
      'Which industrial corridors or business parks in [County] County are easiest for your crews to service profitably?',
      'What is the average commercial account value over a 12-month period for your shop?',
    ],
    industryObjection: {
      q: 'Most industrial sites already have a vendor for docks, gates, or grounds.',
      a: 'They usually do until a delayed repair stalls a loading bay or a winter storm exposes slow response. Showing up first on Google Maps and staying top-of-mind with local logistics managers wins you the call the moment their incumbent slips.',
    },
    voicemailAngle:
      'commercial site-service contracts and industrial facility walkthroughs',
  },
  industrialManufacturing: {
    key: 'industrialManufacturing',
    label: 'Industrial Manufacturing, Fabrication & Automation',
    buyerTitles: 'plant managers, VP of operations, procurement engineers, and manufacturing directors',
    commercialWorkExamples: 'precision CNC machining, custom metal fabrication, industrial robotics integration, and turnkey automation cells',
    typicalBidRange: '$35,000 to $250,000+ per commercial program or integration',
    stageLeadIns: {
      initialContact:
        'Central Indiana plant managers and procurement engineers vet local fabrication and automation partners online before sending out RFQs, and our exclusive [County] County industrial slot is open.',
      discovery:
        'High-precision shops do incredible work on the floor, yet their digital footprint and outbound pipeline rarely reflect the caliber of their machines and engineering.',
      proofPilotPitch:
        'In precision manufacturing and automation, a single new commercial RFQ relationship in Central Indiana dwarfs the cost of our 30-Day Proof Pilot.',
      followUp:
        'Engineering and procurement teams take time to qualify new local suppliers, so starting visibility and direct buyer introductions now pays off across the entire year.',
      onboarding:
        'Our onsite capture focuses on your shop floor tolerances, CNC/automation capabilities, and quality processes so procurement directors immediately recognize an audit-ready local partner.',
    },
    industryTalkingPoint:
      'Speak peer-to-peer about commercial RFQ volume, plant-director credibility, and showcasing real shop-floor capabilities (tolerances, capacity, and local Indiana turnaround).',
    discoveryQuestions: [
      'What type of commercial OEM or plant RFQ fits your shop capacity and margins best right now?',
      'When an Indiana procurement engineer checks your site and Google profile before issuing an RFQ, does it match the quality of your shop floor?',
      'How many new qualified commercial accounts per quarter would noticeably move the needle on machine utilization?',
    ],
    industryObjection: {
      q: 'Industrial buyers do not find precision fab or automation shops through Google.',
      a: 'They may start with a referral, but every procurement engineer checks Google and your website before approving a new vendor for an RFQ. On top of that, we pair visibility with direct B2B outreach to Central Indiana plant and operations directors.',
    },
    voicemailAngle:
      'qualified Central Indiana commercial RFQ introductions with plant and operations directors',
  },
  commercialSpecialty: {
    key: 'commercialSpecialty',
    label: 'Commercial B2B Services & Specialty Trades',
    buyerTitles: 'business owners, operations directors, and commercial facility managers',
    commercialWorkExamples: 'managed commercial contracts, fleet branding programs, and multi-site B2B service agreements',
    typicalBidRange: '$12,000 to $60,000+ per commercial account',
    stageLeadIns: {
      initialContact:
        'We partner with one B2B commercial specialist per trade in each Central Indiana county to put your team directly in front of local operations directors and decision makers.',
      discovery:
        'Strong B2B operators win once they get in the room. The real bottleneck is consistently generating qualified commercial meetings without pulling leadership away from delivery.',
      proofPilotPitch:
        'One new commercial account in [County] County covers the 30-Day Proof Pilot, and our 45-Day Make-Money Refund Guarantee removes the downside risk.',
      followUp:
        'Keeping your [County] County slot exclusive means every dollar of local outreach and Google Business Profile optimization works strictly for [Company Name].',
      onboarding:
        'We will define your exact ideal commercial buyer profile, minimum deal size, and booking calendar rules before launching Week 1 outreach.',
    },
    industryTalkingPoint:
      'Emphasize B2B decision-maker appointments in [County] County paired with clean Google Business Profile and website conversion proof.',
    discoveryQuestions: [
      'Who is your ideal commercial buyer in [County] County (owner, operations director, or facility manager)?',
      'What is the average annual value of one new commercial client for your business?',
      'Where do most commercial prospects currently drop off before booking a consultation?',
    ],
    industryObjection: {
      q: 'Our B2B service is specialized and hard for an outside partner to pitch.',
      a: 'We never pretend to be your technical engineer on the phone. Our job is sparking the local Central Indiana business conversation, verifying commercial fit, and putting a showed-up decision maker onto your calendar.',
    },
    voicemailAngle:
      'qualified commercial decision-maker meetings across Central Indiana',
  },
};

export function resolveIndustryProfile(vertical: string): IndustryScriptProfile {
  const v = (vertical || '').toLowerCase();

  if (v.includes('roof') || v.includes('exterior') && !v.includes('clean')) {
    return INDUSTRY_PROFILES.roofingExteriors;
  }
  if (v.includes('hvac') || v.includes('mechanical') || v.includes('refrigeration')) {
    return INDUSTRY_PROFILES.hvacMechanical;
  }
  if (v.includes('fire')) {
    return INDUSTRY_PROFILES.fireProtection;
  }
  if (
    v.includes('electrical') ||
    v.includes('generator') ||
    v.includes('security')
  ) {
    return INDUSTRY_PROFILES.electricalPower;
  }
  if (
    v.includes('plumb') ||
    v.includes('grease') ||
    v.includes('kitchen') ||
    v.includes('hood')
  ) {
    return INDUSTRY_PROFILES.plumbingKitchen;
  }
  if (
    v.includes('paving') ||
    v.includes('concrete') ||
    v.includes('foundation') ||
    v.includes('flooring') ||
    v.includes('coating') ||
    v.includes('painting')
  ) {
    return INDUSTRY_PROFILES.pavingConcreteFlooring;
  }
  if (
    v.includes('janitorial') ||
    v.includes('restoration') ||
    v.includes('mitigation') ||
    v.includes('cleaning') ||
    v.includes('washing') ||
    v.includes('wildlife')
  ) {
    return INDUSTRY_PROFILES.janitorialExteriorCleaning;
  }
  if (
    v.includes('snow') ||
    v.includes('grounds') ||
    v.includes('gate') ||
    v.includes('fenc') ||
    v.includes('dock') ||
    v.includes('door') ||
    v.includes('dumpster')
  ) {
    return INDUSTRY_PROFILES.groundsSiteServices;
  }
  if (
    v.includes('cnc') ||
    v.includes('metal') ||
    v.includes('fab') ||
    v.includes('machin') ||
    v.includes('manufactur') ||
    v.includes('robot') ||
    v.includes('automation')
  ) {
    return INDUSTRY_PROFILES.industrialManufacturing;
  }

  return INDUSTRY_PROFILES.commercialSpecialty;
}

const MOOD_GUIDANCE: Record<ClientMood, string> = {
  busy: 'Keep the opening under 25 seconds. Lead immediately with county exclusivity and ask for a tight 10-minute window.',
  skeptical: 'Stay calm and proof-first. Anchor on Published Rates ($1,250/mo + $200/showed-up meeting) and the 45-Day Make-Money Refund Guarantee.',
  overwhelmed: 'Reassure them we do the heavy lifting. Present one simple next step so their field crew stays focused on jobs.',
  readyToMove: 'Skip long background setup. Confirm county availability, review kickoff timing, and lock the slot pending.',
};

const PROFICIENCY_GUIDANCE: Record<WorkProficiency, string> = {
  fieldOwnerSimple: 'Use plain job-site language, avoid marketing jargon, and offer to handle GBP/site setup together on a 5-minute call.',
  hasOfficeManager: 'Ask if their office manager or estimator should be copied on the 15-minute recap email to speed up scheduling.',
  systemsSavvy: 'Share concrete metrics, FAQPage AEO/GBP structure, and direct Published Rates transparency without fluff.',
};

const STAGE_DURATION_ESTIMATE: Record<SalesStage, string> = {
  initialContact: '2 to 3 min dial',
  discovery: '12 to 15 min review',
  proofPilotPitch: '10 to 15 min offer call',
  followUp: '3 to 5 min check-in',
  onboarding: '20 min kickoff',
};

const BRAND_VOICE_GUARDRAILS: Record<SalesStage, string[]> = {
  initialContact: [
    'Sound like a local Central Indiana partner, never a high-pressure boiler room.',
    'Reference the real site audit finding so they know this is not a mass cold list.',
    'Do not pitch full pricing on cold contact; sell only the 15-minute discovery review.',
  ],
  discovery: [
    'Listen 70% of the call and capture their exact wording for the 15-minute recap.',
    'Confirm three real numbers: average commercial job value, close rate, and target bids/month.',
    'Zero artificial urgency; state county exclusivity calmly and factually.',
  ],
  proofPilotPitch: [
    'Quote Published Rates clearly: $1,250/mo + $200 per showed-up commercial meeting.',
    'Always pair the Proof Pilot with the 45-Day Make-Money Refund Guarantee and 1-per-county lock.',
    'Keep follow-up emails em-dash-free and inside the exact same Gmail thread.',
  ],
  followUp: [
    'Open with a calm status check tied to their last audit finding or discovery note.',
    'Be direct and respectful: either lock a kickoff date or release the county hold cleanly.',
    'Send the same-thread written summary within 15 minutes of hanging up.',
  ],
  onboarding: [
    'Confirm minimum commercial job size and disqualified work before Week 1 dials begin.',
    'Keep Google Business Profile manager access and onsite capture scheduling friction-free.',
    'Set clear Week 1 through Week 4 expectations so the partner feels taken care of.',
  ],
};

function sanitizeEmDashes(text: string): string {
  return text.replaceAll('—', ', ').replaceAll('–', '-');
}

function getCleanContactName(decisionMaker: string): string {
  if (!decisionMaker || decisionMaker.toLowerCase().includes('verify')) {
    return 'there';
  }
  const firstSegment = decisionMaker.split(/[;(]/)[0].trim();
  return firstSegment || 'there';
}

function interpolateTokens(
  raw: string,
  account: AuditedAccount,
  contactName: string,
  latestCaptureMinutes: number
): string {
  return sanitizeEmDashes(
    raw
      .replaceAll('[Contact Name]', contactName)
      .replaceAll('[Company Name]', account.company)
      .replaceAll('[County]', account.county)
      .replaceAll('[Trade]', account.vertical)
      .replaceAll('[Audit Finding]', account.auditFinding)
      .replaceAll('[Estimated Capture Minutes]', String(latestCaptureMinutes))
  );
}

function getTrackBridgePoint(account: AuditedAccount): {
  label: string;
  offerNote: string;
  pointText: string | null;
} {
  const proc = TRACK_PROCESSES[account.trackKey] ?? TRACK_PROCESSES.D;
  switch (account.trackKey) {
    case 'A':
      return {
        label: 'Track A · $1,500 Pre-Build',
        offerNote: proc.offer,
        pointText: `Track A Priority Angle: We already spotted a missing or broken site ("${account.auditFinding}"). Mention the ready-to-launch $1,500 commercial website pre-build before bridging into the Proof Pilot.`,
      };
    case 'B':
      return {
        label: 'Track B · $950 Site Fix',
        offerNote: proc.offer,
        pointText: `Track B Priority Angle: Lead with the specific conversion bug on their current site ("${account.auditFinding}") and the fast $950 fix or commercial landing page upgrade.`,
      };
    case 'C':
      return {
        label: 'Track C · Outreach Hook',
        offerNote: proc.offer,
        pointText: `Track C Priority Angle: Their site exists, so lead with commercial lead generation, Google Maps visibility, and county exclusivity rather than a full redesign.`,
      };
    case 'D':
      return {
        label: 'Track D · Direct Outbound',
        offerNote: proc.offer,
        pointText: `Track D Priority Angle: Position the 30-Day Proof Pilot ($1,250/mo + $200/showed-up meeting) to add direct commercial meetings in ${account.county} County.`,
      };
    case 'X':
      return {
        label: 'Out of Territory (AZ)',
        offerNote: 'Flagged out of Central Indiana 7-county footprint. Do not dial.',
        pointText: null,
      };
  }
}

export function deriveRecommendedStage(
  account: AuditedAccount,
  completedStages: number[]
): SalesStage {
  if (completedStages.length === 0) return account.stage;
  if (completedStages.includes(4)) return 'onboarding';
  if (completedStages.includes(3)) return 'followUp';
  if (completedStages.includes(2)) return 'proofPilotPitch';
  if (completedStages.includes(1)) return 'discovery';
  return account.stage;
}

export function buildContextAwareCallScript(params: {
  account: AuditedAccount;
  stage: SalesStage;
  latestCaptureMinutes: number;
}): ContextAwareCallScript {
  const { account, stage, latestCaptureMinutes } = params;
  const stageDef = STAGE_SCRIPTS[stage];
  const industry = resolveIndustryProfile(account.vertical);
  const contactDisplayName = getCleanContactName(account.decisionMaker);
  const trackBridge = getTrackBridgePoint(account);

  const moodMeta =
    MOOD_OPTIONS.find((m) => m.id === account.mood) ?? MOOD_OPTIONS[0];
  const profMeta =
    PROFICIENCY_OPTIONS.find((p) => p.id === account.proficiency) ??
    PROFICIENCY_OPTIONS[0];

  const fill = (text: string) =>
    interpolateTokens(text, account, contactDisplayName, latestCaptureMinutes);

  const talkingPoints: ContextAwareCallScript['talkingPoints'] = [
    ...stageDef.points.map((pt, idx) => ({
      id: `stage-${stage}-${idx}`,
      text: fill(pt),
      source: 'stage' as const,
    })),
    {
      id: `industry-${industry.key}`,
      text: fill(industry.industryTalkingPoint),
      source: 'industry' as const,
    },
  ];

  if (trackBridge.pointText && (stage === 'initialContact' || stage === 'discovery' || stage === 'followUp')) {
    talkingPoints.splice(1, 0, {
      id: `track-${account.trackKey}`,
      text: sanitizeEmDashes(trackBridge.pointText),
      source: 'track' as const,
    });
  }

  const objections: ContextAwareCallScript['objections'] = [
    {
      q: fill(industry.industryObjection.q),
      a: fill(industry.industryObjection.a),
      source: 'industry',
    },
    ...stageDef.objections.map((obj) => ({
      q: fill(obj.q),
      a: fill(obj.a),
      source: 'stage' as const,
    })),
  ];

  const voicemailScript = fill(
    `Hi [Contact Name], this is William Heritage with Heritage Commercial Partners here in Central Indiana. Calling quickly about [Company Name] because our exclusive [County] County [Trade] partner slot is currently open for ${industry.voicemailAngle}. I am sending a short note to your inbox in the next 15 minutes with what we noticed on your site. My local line is 317-555-0194. Talk soon.`
  );

  return {
    stage,
    stageLabel: stageDef.label,
    industry,
    contactDisplayName,
    trackLabel: trackBridge.label,
    trackOfferNote: trackBridge.offerNote,
    pacingCue: {
      moodLabel: moodMeta.short,
      proficiencyLabel: profMeta.short,
      guidance: sanitizeEmDashes(
        `${MOOD_GUIDANCE[account.mood]} ${PROFICIENCY_GUIDANCE[account.proficiency]}`
      ),
    },
    estimatedCallLength: STAGE_DURATION_ESTIMATE[stage],
    openingHook: fill(stageDef.hook),
    industryBridge: fill(industry.stageLeadIns[stage]),
    auditContext: sanitizeEmDashes(account.auditFinding),
    talkingPoints,
    discoveryQuestions: industry.discoveryQuestions.map(fill),
    objections,
    voicemailScript,
    closingCta: fill(stageDef.cta),
    brandVoiceGuardrails: BRAND_VOICE_GUARDRAILS[stage],
  };
}

export function formatScriptForClipboard(
  script: ContextAwareCallScript,
  account: AuditedAccount
): string {
  const points = script.talkingPoints
    .map((p, idx) => `${idx + 1}. ${p.text}`)
    .join('\n');
  const questions = script.discoveryQuestions
    .map((q, idx) => `${idx + 1}. ${q}`)
    .join('\n');
  const objections = script.objections
    .map((o) => `If they say: "${o.q}"\nRespond: ${o.a}`)
    .join('\n\n');

  return [
    `HERITAGE COMMERCIAL PARTNERS | CALL SCRIPT`,
    `Account: ${account.company} (${account.county} County | ${account.vertical})`,
    `Stage: ${script.stageLabel} | Industry Playbook: ${script.industry.label}`,
    `Pacing (${script.pacingCue.moodLabel} / ${script.pacingCue.proficiencyLabel}): ${script.pacingCue.guidance}`,
    '',
    'OPENING HOOK:',
    `"${script.openingHook}"`,
    '',
    'INDUSTRY VALUE BRIDGE:',
    `"${script.industryBridge}"`,
    '',
    'KEY TALKING POINTS:',
    points,
    '',
    'INDUSTRY DISCOVERY QUESTIONS:',
    questions,
    '',
    'OBJECTION RESPONSES:',
    objections,
    '',
    'CLOSING CTA:',
    script.closingCta,
    '',
    'VOICEMAIL DROP:',
    `"${script.voicemailScript}"`,
  ].join('\n');
}
