import type { TrainingModuleDefinition } from '../types';

export const HERITAGE_TRAINING_MODULES: TrainingModuleDefinition[] = [
  {
    id: 'mod-live-calls',
    order: 1,
    title: 'Live Call Scripts, Verified Transcription & 15-Min Same-Thread Follow-Ups',
    subtitle:
      'Master how to start a call with live timing, record verified audio transcripts, approve auto-routed intake fields, and reply inside the same Gmail thread within 15 minutes.',
    durationLabel: '3:45 Script',
    practiceTab: 'calls',
    practiceCtaLabel: 'Practice in Calls Workspace',
    chapters: [
      {
        id: 'c1-1',
        timecode: '00:00',
        heading: '1. Opening the Call & Auto-Starting Timers',
        screenCue: '[SCREEN CUE: Open Calls & Sprints, click an account, tap Start Call & Script]',
        spokenText:
          'Welcome to Heritage Commercial Partners. Every winning call starts right here inside the Calls workspace. Pick your next prioritized Central Indiana account, check their verified site audit finding, and click Start Call and Script. Two things happen automatically the second you click: your Call Clock and your 30-minute sprint timer both start ticking, and verified audio recording begins so zero details slip through the cracks.',
      },
      {
        id: 'c1-2',
        timecode: '00:55',
        heading: '2. Running the Script & Verified Transcription',
        screenCue: '[SCREEN CUE: Switch stage tabs, check off talking points, show Live Transcript box]',
        spokenText:
          'Read the opening hook directly using the prospect name, county, and site audit finding already filled in for you. Check off talking points as you cover them and expand an objection handler if they push back on budget or exclusivity. Meanwhile, keep your phone or laptop mic clear. Because the app captures real audio and runs server-side Gemini transcription when you wrap up, every contact name, direct phone number, email address, and average job value gets transcribed accurately.',
      },
      {
        id: 'c1-3',
        timecode: '01:55',
        heading: '3. Approving Auto-Routed Intake Fields',
        screenCue: '[SCREEN CUE: Tap End & Transcribe, show the Intake Routing & Approval drawer]',
        spokenText:
          'When you hang up, tap End and Transcribe Call. In a few seconds, the companion turns your call transcript into structured intake updates and shows you exactly where each field belongs: updated decision maker or email goes to the Account profile, mentioned average commercial job value feeds the ROI Calculator, county exclusivity interest flags a Pending Territory Hold, and pain points create a Field Capture Issue Card. Review the checkboxes, edit anything you want, and click Approve and Apply.',
      },
      {
        id: 'c1-4',
        timecode: '02:50',
        heading: '4. 15-Minute Follow-Up Approval & Same-Thread Gmail',
        screenCue: '[SCREEN CUE: Highlight live 15:00 countdown badge, open Approval Composer, click Approve & Send via Gmail]',
        spokenText:
          'Notice the 15-minute follow-up timer started counting down immediately after your call ended. Open the prepared follow-up draft, adjust Client Mood and Work Style if needed, and verify zero em dashes. When you click Approve and Send via Gmail, the app checks for an existing conversation with that prospect and automatically replies inside the exact same Gmail thread using the locked subject and reply headers. One continuous thread builds trust and keeps every commercial buyer organized.',
      },
    ],
    steps: [
      {
        id: 'step-calls-1',
        label: 'Start a call to trigger both Call Clock and 30-Minute Sprint Timer automatically',
        detail: 'Always click Start Call & Script so timing and microphone audio capture begin together.',
        practiceTab: 'calls',
      },
      {
        id: 'step-calls-2',
        label: 'Verify audio transcription on call wrap-up',
        detail: 'Click End & Transcribe Call (or upload a recorded call clip) so spoken details become a clean transcript.',
        practiceTab: 'calls',
      },
      {
        id: 'step-calls-3',
        label: 'Review and approve auto-routed intake fields',
        detail: 'Confirm extracted contact info, deal value, territory hold, and issue cards before applying to the CRM.',
        practiceTab: 'calls',
      },
      {
        id: 'step-calls-4',
        label: 'Send approved follow-up inside the exact same Gmail thread before 15:00 expires',
        detail: 'Keep every email to a prospect inside one tracked Gmail thread and watch the live SLA clock.',
        practiceTab: 'calls',
      },
    ],
    quiz: [
      {
        id: 'q-calls-1',
        question: 'What happens automatically the moment you click "Start Call & Script" on an account?',
        options: [
          'Only the script text opens; timers must be started manually',
          'Both the Call Clock and 30-minute sprint timer start, and audio recording begins for transcription',
          'An automatic email is immediately sent to the prospect without approval',
        ],
        correctIndex: 1,
        explanation:
          'Starting a call launches both clocks and activates microphone capture so every spoken intake detail is transcribed accurately.',
      },
      {
        id: 'q-calls-2',
        question: 'Before extracted intake fields overwrite an account or send a follow-up email, what happens?',
        options: [
          'Everything overwrites silently in the background',
          'They are discarded unless you copy them manually',
          'They appear in the Intake & Follow-Up Approval panel for your explicit review and approval',
        ],
        correctIndex: 2,
        explanation:
          'Every extracted CRM field and drafted follow-up email requires human review and approval before updating records or emailing a buyer.',
      },
      {
        id: 'q-calls-3',
        question: 'How does the companion keep all prospect follow-up emails organized?',
        options: [
          'It creates a brand new subject line for every call',
          'It stores the account Gmail threadId and reply headers so every follow-up replies in the exact same thread',
          'It only exports CSV files',
        ],
        correctIndex: 1,
        explanation:
          'Storing the canonical Gmail thread ID, Message-ID, and subject line guarantees every follow-up stays inside one continuous conversation thread.',
      },
    ],
  },
  {
    id: 'mod-territories',
    order: 2,
    title: 'Central Indiana Territory Map & Exclusive County Slots',
    subtitle:
      'Navigate the 7-county Central Indiana Google Map, filter color-coded commercial trade pins, protect exclusivity, and jump straight into county calling.',
    durationLabel: '2:50 Script',
    practiceTab: 'territories',
    practiceCtaLabel: 'Practice on Territory Map',
    chapters: [
      {
        id: 'c2-1',
        timecode: '00:00',
        heading: '1. Clicking Counties on the Central Indiana Map',
        screenCue: '[SCREEN CUE: Open Territories tab, click Marion County polygon, then Hamilton County]',
        spokenText:
          'Heritage Commercial Partners guarantees strict one-partner-per-trade-per-county exclusivity across seven Central Indiana counties: Marion, Hamilton, Hendricks, Johnson, Boone, Hancock, and Madison. Open the Territories tab and click directly on any county outline on the Google Map. The map zooms straight into that county and filters both the exclusive slot matrix and the mapped commercial business list below.',
      },
      {
        id: 'c2-2',
        timecode: '00:50',
        heading: '2. Reading Color-Coded Business Type Pins',
        screenCue: '[SCREEN CUE: Toggle Businesses vs. Territory Slots, click Commercial Roofing and HVAC legend filters]',
        spokenText:
          'Every commercial trade has its own dedicated color pin: Crimson for Commercial Roofing, Blue for HVAC, Amber for Electrical, Teal for Plumbing, Purple for Paving and Concrete, Emerald for Janitorial, Rose for Fire and Security, and Slate for Industrial Services. Toggle between Mapped Businesses and the 42 Territory Slots, or click any legend chip to isolate one trade before you dial.',
      },
      {
        id: 'c2-3',
        timecode: '01:40',
        heading: '3. Pinpointing Storefronts & Updating Slot Status',
        screenCue: '[SCREEN CUE: Click a business pin, tap Pinpoint Address, then switch a slot to Pending Hold]',
        spokenText:
          'When you click any business pin, you see the contact, phone line, and site audit finding immediately. Need their exact verified street location before an onsite visit? Tap Pinpoint Address to pull the exact Google Maps address. As soon as a prospect enters serious talks or books a Proof Pilot, mark their county-and-trade slot Pending Hold or Claimed Exclusive and record their company name in Partner Notes so nobody else on the team double-books that county.',
      },
      {
        id: 'c2-4',
        timecode: '02:20',
        heading: '4. Jumping Straight From Map to Calls',
        screenCue: '[SCREEN CUE: Click Dial Hamilton County from the map overlay card]',
        spokenText:
          'Never waste time re-searching accounts between tabs. Click Open in Calls on any business pin, or Dial County from the floating map card, and the app jumps directly into your Calls workspace pre-filtered to that exact county or business.',
      },
    ],
    steps: [
      {
        id: 'step-terr-1',
        label: 'Click a Central Indiana county on the map to zoom and filter',
        detail: 'Verify open, pending, and claimed exclusive trade slots before pitching exclusivity.',
        practiceTab: 'territories',
      },
      {
        id: 'step-terr-2',
        label: 'Filter the map by color-coded business type pin',
        detail: 'Use the Business Type Color Pins bar to isolate Roofing, HVAC, Electrical, Plumbing, Paving, or Janitorial.',
        practiceTab: 'territories',
      },
      {
        id: 'step-terr-3',
        label: 'Update slot status (Open -> Pending -> Claimed) with Partner Notes',
        detail: 'Always log the partner company name and hold date so the 4-person team stays synced.',
        practiceTab: 'territories',
      },
      {
        id: 'step-terr-4',
        label: 'Launch directly into Calls from a county card or business pin',
        detail: 'Use "Open in Calls" or "Dial County" to eliminate manual search friction.',
        practiceTab: 'territories',
      },
    ],
    quiz: [
      {
        id: 'q-terr-1',
        question: 'How many total exclusive trade slots exist across our 7 Central Indiana counties?',
        options: ['21 slots', '42 slots (7 counties x 6 commercial trades)', '88 slots'],
        correctIndex: 1,
        explanation:
          'We protect 1 exclusive commercial partner per trade across 6 core trades in each of the 7 Central Indiana counties (42 slots total).',
      },
      {
        id: 'q-terr-2',
        question: 'When should you move a territory slot from Open to Pending Hold?',
        options: [
          'Only after a full year of working together',
          'As soon as a qualified prospect enters active Proof Pilot review or requests a hold during a call',
          'Never, leave all slots Open',
        ],
        correctIndex: 1,
        explanation:
          'Marking a slot Pending immediately protects exclusivity across the entire sales team while the prospect finalizes their agreement.',
      },
      {
        id: 'q-terr-3',
        question: 'How do you quickly verify a business exact street address on the map?',
        options: [
          'Click the business pin and tap "Pinpoint Address"',
          'Export a CSV and upload it manually',
          'Switch to the Portfolio tab',
        ],
        correctIndex: 0,
        explanation:
          'Clicking Pinpoint Address inside a business pin verifies the storefront location and provides a direct Google Maps link.',
      },
    ],
  },
  {
    id: 'mod-field-roi',
    order: 3,
    title: 'Field Voice Capture, Paced Site Walkthroughs & Published Rates ROI',
    subtitle:
      'Capture client pain points onsite with consent, run paced site walkthroughs to estimate filming time, and close commercial deals live with the Published Rates ROI Calculator.',
    durationLabel: '3:15 Script',
    practiceTab: 'capture',
    practiceCtaLabel: 'Practice Field Capture & ROI',
    chapters: [
      {
        id: 'c3-1',
        timecode: '00:00',
        heading: '1. Consent-First Field Voice Issues & 3 Required Chips',
        screenCue: '[SCREEN CUE: Open Field Capture -> Voice Issues, select GBP Visibility, tap Start Voice Issue Capture]',
        spokenText:
          'When you are standing in a contractor office or warehouse yard, open Field Capture on your phone. Pick the issue category, confirm visible consent with the owner, and record their exact pain point in their own words. As soon as you save the Client Issue Card, tap the three required guided follow-up chips right underneath. Whenever you select an average job value chip, tap Send to ROI Calc to carry that exact number straight into your pricing conversation.',
      },
      {
        id: 'c3-2',
        timecode: '01:05',
        heading: '2. Walk-Slow Site Walkthrough & 15-Minute Capture Formula',
        screenCue: '[SCREEN CUE: Switch to Site Walkthrough mode, set Detailed 1.5x, tap Start Guided Site Walkthrough & Mark Zone]',
        spokenText:
          'Before scheduling our media team, switch to Site Walkthrough mode. Name the facility, choose Standard, Detailed, or Multi-Area complexity, and start the guided walkthrough. Walk at half speed, hold three full seconds on signage, fleet yards, and focal equipment, and tap Mark Zone as you enter each area. The app applies our exact formula: 20 minutes setup buffer plus 12 minutes per zone and 4 minutes per walk minute times complexity, rounded up to 15-minute blocks—and automatically updates your Onboarding Call Script.',
      },
      {
        id: 'c3-3',
        timecode: '02:05',
        heading: '3. Modeling Published Rates Live in the ROI Calculator',
        screenCue: '[SCREEN CUE: Open ROI & Intake tab, toggle 30-Day Proof Pilot vs. Commercial Growth, drag Average Job Value slider]',
        spokenText:
          'Now turn the phone or laptop toward the decision maker inside ROI and Intake. Never discount off the cuff—model our Published Rates live: 30-Day Proof Pilot at $1,250 a month plus $200 per showed-up meeting, Commercial Growth at $2,200 flat, or Mid-Market Multi-County starting at $3,500. Slide their real average commercial job value, realistic monthly meetings, and conservative bid close rate so they watch their projected net gain and ROI multiple calculate right in front of them, backed by our 45-Day Make-Money Refund Guarantee.',
      },
      {
        id: 'c3-4',
        timecode: '02:50',
        heading: '4. Adding New Field Prospects Straight to Your Call Queue',
        screenCue: '[SCREEN CUE: Fill Add New Prospect form on right side of ROI tab, click Save & Call]',
        spokenText:
          'Spot a commercial truck or referral while driving between appointments? Drop their company name, contact, phone, email, county, and trade into Add New Prospect inside Portfolio under ROI & Intake. Tap Save and Call to place them at the top of your Calls queue immediately.',
      },
    ],
    steps: [
      {
        id: 'step-field-1',
        label: 'Capture a Voice Issue Card and answer all 3 guided expansion chips',
        detail: 'Use "Send to ROI Calc" whenever a job value chip is selected to pre-fill the ROI model.',
        practiceTab: 'capture',
      },
      {
        id: 'step-field-2',
        label: 'Run a paced Site Walkthrough and mark at least 2 facility zones',
        detail: 'Check that the rounded 15-minute onsite capture estimate updates automatically.',
        practiceTab: 'capture',
      },
      {
        id: 'step-field-3',
        label: 'Model a Published Rates scenario live in the ROI Calculator',
        detail: 'Compare 30-Day Proof Pilot ($1,250 + $200/meeting) against Commercial Growth ($2,200 flat).',
        practiceTab: 'portfolio',
      },
      {
        id: 'step-field-4',
        label: 'Add a new field prospect and verify it syncs into the Calls queue',
        detail: 'Capture referral or truck-wrap leads in under 20 seconds from your phone.',
        practiceTab: 'portfolio',
      },
    ],
    quiz: [
      {
        id: 'q-field-1',
        question: 'How does the Site Walkthrough calculator round estimated onsite capture time?',
        options: [
          'Down to the nearest hour',
          'Up to clean 15-minute blocks after applying the 20-minute setup buffer and complexity multiplier',
          'It uses a fixed 30 minutes for every building',
        ],
        correctIndex: 1,
        explanation:
          'Every walkthrough uses 20 min setup + ((12 min x zones + 4 min x walk mins) x complexity), rounded up to 15-minute blocks.',
      },
      {
        id: 'q-field-2',
        question: 'What is the Published Rate for our 30-Day Proof Pilot tier?',
        options: [
          '$1,250/mo + $200 per showed-up commercial meeting',
          '$500 flat with no guarantee',
          '$5,000 setup fee required upfront',
        ],
        correctIndex: 0,
        explanation:
          'The 30-Day Proof Pilot is $1,250/mo + $200 per showed-up meeting, backed by our 45-Day Make-Money Refund Guarantee.',
      },
      {
        id: 'q-field-3',
        question: 'What happens when you answer a deal-value chip inside Field Capture Voice Issues?',
        options: [
          'Nothing happens outside Field Capture',
          'A "Send to ROI Calc" link appears to populate the ROI Calculator with that exact job value',
          'It deletes the issue card',
        ],
        correctIndex: 1,
        explanation:
          'Field Capture connects directly to the ROI Calculator so commercial deal sizes flow seamlessly without retyping.',
      },
    ],
  },
];
