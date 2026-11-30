export type FollowUpTemplateCategory =
  | 'Initial Outreach'
  | 'Budget Discussion'
  | 'Site Visit Scheduled';

export const FOLLOW_UP_TEMPLATE_CATEGORIES: FollowUpTemplateCategory[] = [
  'Initial Outreach',
  'Budget Discussion',
  'Site Visit Scheduled',
];

export interface FollowUpEmailTemplate {
  id: string;
  category: FollowUpTemplateCategory;
  title: string;
  summary: string;
  subjectTemplate: string;
  bodyTemplate: string;
  isCustom?: boolean;
}

export interface FollowUpTemplateContext {
  contactName?: string;
  companyName: string;
  county: string;
  trade: string;
  auditFinding?: string;
  estimatedDealValue?: number;
  captureMinutes?: number;
}

const CUSTOM_TEMPLATES_STORAGE_KEY = 'heritagecp_custom_followup_templates_v1';

export const DEFAULT_FOLLOW_UP_TEMPLATES: FollowUpEmailTemplate[] = [
  // --- Initial Outreach ---
  {
    id: 'tpl-init-audit-exclusivity',
    category: 'Initial Outreach',
    title: 'Site Audit & County Exclusivity Intro',
    summary: 'Leads with their verified website/GBP finding and 1-partner-per-county protection.',
    subjectTemplate: '{{companyName}} ({{county}} County {{trade}}) Quick Audit Notes',
    bodyTemplate:
      'Hi {{contactFirstName}},\n\n' +
      'Thanks for taking a minute to connect today about {{companyName}}. During our Central Indiana commercial audit, we noted one immediate opportunity: {{auditFinding}}\n\n' +
      'We partner with only one {{trade}} operator per county so we never send commercial bid requests to your competitors in {{county}} County. Before we spend time on a longer call, I would love to share a quick 3-minute walkthrough of what property managers are seeing when they search your trade locally.\n\n' +
      'Would tomorrow morning or Thursday afternoon work better for a quick 10-minute look?\n\n' +
      'Best,\nHeritage Commercial Partners',
  },
  {
    id: 'tpl-init-voicemail-recap',
    category: 'Initial Outreach',
    title: 'Voicemail Recap & Quick Preview Offer',
    summary: 'Short, respectful follow-up after leaving a voicemail on a commercial line.',
    subjectTemplate: 'Quick note from our call regarding {{companyName}} in {{county}} County',
    bodyTemplate:
      'Hi {{contactFirstName}},\n\n' +
      'Just left you a quick voicemail from our (317) line. We are opening our single exclusive {{trade}} slot for {{county}} County and pulled a short commercial visibility audit for {{companyName}}.\n\n' +
      'Key finding: {{auditFinding}}\n\n' +
      'Happy to send over the 2-minute summary link with zero obligation. Just reply "send it" and I will drop it straight in this thread.\n\n' +
      'Best,\nHeritage Commercial Partners',
  },
  {
    id: 'tpl-init-discovery-recap',
    category: 'Initial Outreach',
    title: 'Post-Call Discovery Recap',
    summary: 'Summarizes first conversation and proposes a focused review meeting.',
    subjectTemplate: 'Following up on our {{county}} County conversation for {{companyName}}',
    bodyTemplate:
      'Hi {{contactFirstName}},\n\n' +
      'Appreciate you speaking with me today about {{companyName}} and your {{trade}} work across {{county}} County.\n\n' +
      'As discussed, our focus is putting your team directly in front of commercial facility managers and keeping your {{county}} County territory exclusive so every qualified estimate request goes only to you.\n\n' +
      'I have penciled in a quick review of our local audit and 30-Day Proof Pilot numbers whenever fits your schedule this week. Reply with two times that work best and I will lock it in.\n\n' +
      'Best,\nHeritage Commercial Partners',
  },

  // --- Budget Discussion ---
  {
    id: 'tpl-budget-proof-pilot',
    category: 'Budget Discussion',
    title: '30-Day Proof Pilot Published Rates',
    summary: 'Clearly lays out $1,250/mo + $200 per showed-up meeting and 45-Day Guarantee.',
    subjectTemplate: '{{companyName}} 30-Day Proof Pilot & Published Rates Summary',
    bodyTemplate:
      'Hi {{contactFirstName}},\n\n' +
      'Here are the exact Published Rates we discussed for {{companyName}} in {{county}} County so you have everything cleanly in writing:\n\n' +
      '- 30-Day Proof Pilot: $1,250/mo base + $200 per showed-up commercial estimate meeting\n' +
      '- Territory Protection: Exclusive {{trade}} partner in {{county}} County\n' +
      '- Guarantee: Backed by our 45-Day Make-Money Refund Guarantee\n\n' +
      'With an average commercial job around {{estimatedDealValue}}, closing even a single qualified opportunity pays for the pilot multiple times over. Let me know if you want to hold the {{county}} County slot pending while you review.\n\n' +
      'Best,\nHeritage Commercial Partners',
  },
  {
    id: 'tpl-budget-tier-comparison',
    category: 'Budget Discussion',
    title: 'Proof Pilot vs. Commercial Growth Comparison',
    summary: 'Side-by-side pricing breakdown for buyers weighing flat retainer vs. pilot.',
    subjectTemplate: '{{companyName}} Pricing Options: Proof Pilot vs. Commercial Growth',
    bodyTemplate:
      'Hi {{contactFirstName}},\n\n' +
      'To make your budget review simple, here is the side-by-side breakdown of our two single-county Published Rate options for {{companyName}}:\n\n' +
      '1. 30-Day Proof Pilot: $1,250/mo + $200 per showed-up commercial meeting (ideal for validating {{county}} County demand with minimal upfront risk).\n' +
      '2. Commercial Growth Retainer: $2,200/mo flat (predictable monthly budget with full exclusive {{trade}} coverage across {{county}} County).\n' +
      '3. Mid-Market Multi-County: Starting at $3,500/mo (+$750 per county over 2) if you decide to expand beyond {{county}} County.\n\n' +
      'Every plan includes our 45-Day Make-Money Refund Guarantee and zero long-term lock-in traps. Which structure fits your budget planning best?\n\n' +
      'Best,\nHeritage Commercial Partners',
  },
  {
    id: 'tpl-budget-roi-guarantee',
    category: 'Budget Discussion',
    title: 'ROI & 45-Day Refund Guarantee Recap',
    summary: 'Concise financial summary designed for owners or partners reviewing ROI.',
    subjectTemplate: '{{companyName}} Commercial ROI Breakdown ({{county}} County)',
    bodyTemplate:
      'Hi {{contactFirstName}},\n\n' +
      'Thanks for walking through your commercial project numbers today. Based on an average {{trade}} job value of {{estimatedDealValue}} in {{county}} County, our goal is straightforward: deliver qualified commercial meetings where a single won bid covers the entire engagement.\n\n' +
      'To remove downside risk during budget sign-off, your first 45 days are protected by our 45-Day Make-Money Refund Guarantee. We can start on the $1,250/mo Proof Pilot and scale into the $2,200/mo flat retainer only after you see real commercial estimates on your calendar.\n\n' +
      'Reply here with any budget questions or let me know if you are ready for the one-page pilot agreement.\n\n' +
      'Best,\nHeritage Commercial Partners',
  },

  // --- Site Visit Scheduled ---
  {
    id: 'tpl-visit-confirmation',
    category: 'Site Visit Scheduled',
    title: 'Onsite Walkthrough & Capture Confirmation',
    summary: 'Confirms scheduled visit window and estimated onsite filming time.',
    subjectTemplate: 'Confirmed: Onsite Walkthrough for {{companyName}} ({{county}} County)',
    bodyTemplate:
      'Hi {{contactFirstName}},\n\n' +
      'We have your onsite walkthrough and media capture for {{companyName}} locked on our calendar. Based on our site scoping, please plan on roughly {{captureMinutes}} minutes onsite so we can capture clean facility, fleet, and commercial capability visuals without disrupting your crew.\n\n' +
      'What we will cover onsite:\n' +
      '- Quick 5-minute walk with you or your site lead to confirm key areas\n' +
      '- Exterior signage, commercial fleet/equipment, and active service bays\n' +
      '- Brief positioning notes to highlight your {{trade}} credibility across {{county}} County\n\n' +
      'Reply to this thread if you need to adjust the arrival window or add gate/parking instructions.\n\n' +
      'Best,\nHeritage Commercial Partners',
  },
  {
    id: 'tpl-visit-prep-checklist',
    category: 'Site Visit Scheduled',
    title: 'Pre-Visit Facility & Crew Prep Checklist',
    summary: '4-point prep list so the scheduled site visit runs smoothly and quickly.',
    subjectTemplate: 'Quick Prep List for Our {{companyName}} Site Visit',
    bodyTemplate:
      'Hi {{contactFirstName}},\n\n' +
      'Looking forward to visiting {{companyName}} for our scheduled walkthrough ({{captureMinutes}} min estimated onsite window). No heavy staging needed, just four quick items so we stay out of your crew way:\n\n' +
      '1. One clean branded commercial vehicle or focal piece of equipment parked in good light if available\n' +
      '2. Access to your main exterior signage and primary shop or yard zone\n' +
      '3. Direct contact number for whoever is meeting us at the front door\n' +
      '4. Any safety gear requirements (hard hat, vest, closed-toe boots) we should bring along\n\n' +
      'Everything else is on us. See you soon!\n\n' +
      'Best,\nHeritage Commercial Partners',
  },
  {
    id: 'tpl-visit-post-recap',
    category: 'Site Visit Scheduled',
    title: 'Post-Site-Visit Next Steps & Territory Lock',
    summary: 'Confirms deliverables and exclusive county slot protection right after a visit.',
    subjectTemplate: 'Great meeting onsite at {{companyName}} - Next Steps & Launch Timeline',
    bodyTemplate:
      'Hi {{contactFirstName}},\n\n' +
      'Thank you for hosting us at {{companyName}} today. Seeing your {{trade}} operation firsthand gives us everything we need to represent your team properly to commercial property managers in {{county}} County.\n\n' +
      'Next steps from our side:\n' +
      '- Your {{county}} County {{trade}} exclusivity slot is locked to {{companyName}}\n' +
      '- We are assembling your updated visual assets and commercial outreach campaign from today capture\n' +
      '- You will receive a preview link right inside this thread for final sign-off before anything goes live\n\n' +
      'Reply here anytime if you think of an extra commercial service line or case study you want highlighted.\n\n' +
      'Best,\nHeritage Commercial Partners',
  },
];

function cleanNoEmDash(input: string): string {
  return input.replaceAll('—', ', ').replaceAll('–', '-');
}

function resolveFirstName(contactName?: string): string {
  const clean = (contactName || '').trim();
  if (
    !clean ||
    ['not listed', 'unknown', 'owner', 'n/a', 'tbd'].includes(clean.toLowerCase())
  ) {
    return 'there';
  }
  const stripped = clean.replace(/\(.*?\)/g, '').trim();
  const first = stripped.split(/\s+/)[0];
  return first || 'there';
}

export function renderFollowUpTemplate(
  template: FollowUpEmailTemplate,
  context: FollowUpTemplateContext
): { subject: string; body: string } {
  const firstName = resolveFirstName(context.contactName);
  const fullContact =
    context.contactName &&
    !['not listed', 'unknown', 'n/a'].includes(context.contactName.trim().toLowerCase())
      ? context.contactName.trim()
      : 'Team';
  const dealValStr =
    context.estimatedDealValue && context.estimatedDealValue > 0
      ? `$${Math.round(context.estimatedDealValue).toLocaleString()}`
      : '$15,000+';
  const captureMins = String(
    context.captureMinutes && context.captureMinutes > 0 ? context.captureMinutes : 60
  );
  const auditFinding =
    context.auditFinding && context.auditFinding.trim().length > 0
      ? context.auditFinding.trim()
      : 'key commercial search and website conversion gaps we flagged in our local review.';

  const replacements: Record<string, string> = {
    '{{contactFirstName}}': firstName,
    '{{contactName}}': fullContact,
    '{{companyName}}': context.companyName || 'your company',
    '{{county}}': context.county || 'Marion',
    '{{trade}}': context.trade || 'commercial trade',
    '{{auditFinding}}': auditFinding,
    '{{estimatedDealValue}}': dealValStr,
    '{{captureMinutes}}': captureMins,
  };

  let subject = template.subjectTemplate;
  let body = template.bodyTemplate;

  for (const [token, value] of Object.entries(replacements)) {
    subject = subject.replaceAll(token, value);
    body = body.replaceAll(token, value);
  }

  return {
    subject: cleanNoEmDash(subject),
    body: cleanNoEmDash(body),
  };
}

export function loadCustomEmailTemplates(): FollowUpEmailTemplate[] {
  try {
    const raw = localStorage.getItem(CUSTOM_TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FollowUpEmailTemplate =>
        Boolean(
          item &&
            typeof item.id === 'string' &&
            typeof item.title === 'string' &&
            typeof item.subjectTemplate === 'string' &&
            typeof item.bodyTemplate === 'string' &&
            FOLLOW_UP_TEMPLATE_CATEGORIES.includes(item.category)
        )
    );
  } catch {
    return [];
  }
}

export function saveCustomEmailTemplates(templates: FollowUpEmailTemplate[]): void {
  try {
    localStorage.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(templates));
  } catch {
    // Ignore storage quota issues cleanly
  }
}
