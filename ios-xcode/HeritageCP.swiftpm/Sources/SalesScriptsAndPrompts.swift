import Foundation

struct StageScriptContent: Identifiable {
    let stage: SalesStage
    let hook: String
    let talkingPoints: [String]
    let objections: [(question: String, answer: String)]
    let nextStepCTA: String
    var id: String { stage.rawValue }
}

struct GuidedPromptSeed: Hashable {
    let question: String
    let quickChips: [String]
}

struct SprintPhaseInfo: Identifiable {
    let id: String
    let startMinute: Int
    let endMinute: Int
    let title: String
    let detail: String
}

struct PersonalizedFollowUpDraft: Equatable {
    var subject: String
    var messageBody: String
    var actionItems: [String]
}

enum HeritageCPPlaybookData {
    static let centralIndianaCounties: [String] = [
        "Marion", "Hamilton", "Hendricks", "Johnson", "Boone", "Hancock", "Morgan"
    ]

    static let commercialTrades: [String] = [
        "Commercial Roofing",
        "Commercial HVAC & Mechanical",
        "Commercial Electrical",
        "Commercial Plumbing & Grease Traps",
        "Commercial Paving & Concrete",
        "Commercial Janitorial & Restoration"
    ]

    static let sprintPhases: [SprintPhaseInfo] = [
        SprintPhaseInfo(id: "warmup", startMinute: 0, endMinute: 5, title: "00-05m Warm-Up", detail: "Verify Track A/B bugs and dial first 2 priority owners"),
        SprintPhaseInfo(id: "power", startMinute: 5, endMinute: 15, title: "05-15m Core Power Dials", detail: "Tier 0 and Tier 1 decision makers (3-4 direct dials)"),
        SprintPhaseInfo(id: "momentum", startMinute: 15, endMinute: 25, title: "15-25m Callbacks", detail: "Stage 2-4 callbacks and county exclusivity holds"),
        SprintPhaseInfo(id: "wrapup", startMinute: 25, endMinute: 30, title: "25-30m Debrief & 15m Queue", detail: "Log call notes and send personalized post-call recaps")
    ]

    static let walkthroughZonePrompts: [String] = [
        "Zone 1: Exterior & Signage. Hold 3 seconds on the street view and building front.",
        "Zone 2: Main Floor / Work Area. Walk slowly down the center and pan smoothly.",
        "Zone 3: Equipment & Focal Points. Pause 3 seconds on key trucks or problem areas.",
        "Zone 4: Secondary Rooms & Access. Capture loading docks, offices, or tight access."
    ]

    static func stageActions(for trackKey: String) -> [(title: String, action: String)] {
        switch trackKey {
        case "A":
            return [
                ("Stage 1: Day 1 - First Touch", "LinkedIn connect + local (317) intro noting 5.0-star Maps rating with zero website"),
                ("Stage 2: Day 3 - Value Drop", "Send private preview link + 60-sec Loom walkthrough"),
                ("Stage 3: Day 5 - Local (317) Call", "Call (317) phone referencing preview link sent"),
                ("Stage 4: Day 8-12 - Follow-Up & Close", "4-day nudge before archiving staging link"),
                ("Stage 5: Upsell Bridge", "Launch Handoff Call -> $1,250/mo 30-Day Proof Pilot")
            ]
        case "B":
            return [
                ("Stage 1: Day 1 - First Touch", "LinkedIn connect citing exact live bug found on their site"),
                ("Stage 2: Day 3 - Value Drop", "Send side-by-side Before/After Loom + live working preview URL"),
                ("Stage 3: Day 5 - Local (317) Call", "Call (317) phone walking owner through live bugs and fixed preview"),
                ("Stage 4: Day 8-12 - Follow-Up & Close", "4-day nudge + flat-fee checklist email"),
                ("Stage 5: Upsell Bridge", "Launch Handoff Call -> $1,250/mo Pilot -> $2,200/mo Retainer")
            ]
        case "C":
            return [
                ("Stage 1: Day 1 - First Touch", "LinkedIn DM or Email pointing out specific small bug or feature hook"),
                ("Stage 2: Day 3 - Value Drop", "Send 45-sec Loom showing the quick fix + commercial buyer list sample"),
                ("Stage 3: Day 5 - Local (317) Call", "Call (317) phone pitching 1-partner-per-county commercial calling"),
                ("Stage 4: Day 8-12 - Follow-Up & Close", "Book 15-min County Availability consult"),
                ("Stage 5: Upsell Bridge", "Direct into $1,250/mo 30-Day Pilot or $2,200/mo Retainer")
            ]
        default:
            return [
                ("Stage 1: Day 1 - First Touch", "30-sec browser check of HTTPS site + LinkedIn connect"),
                ("Stage 2: Day 3 - Value Drop", "Direct work email or LinkedIn DM pitching Central IN commercial buyer list"),
                ("Stage 3: Day 5 - Local (317) Call", "Local (317) outbound call to decision maker"),
                ("Stage 4: Day 8-12 - Follow-Up & Close", "Multi-touch callback + 45-Day Guarantee one-pager"),
                ("Stage 5: Upsell Bridge", "Direct into $1,250/mo Pilot, $2,200/mo Growth, or $3,500+/mo Mid-Market")
            ]
        }
    }

    static func script(for stage: SalesStage) -> StageScriptContent {
        switch stage {
        case .initialContact:
            return StageScriptContent(
                stage: .initialContact,
                hook: "Hi [Contact Name], this is William with Heritage Commercial Partners here in Central Indiana. I am calling because our exclusive [Trade] partner slot for [County] County is currently open, and before we offer it to another contractor in your area, I wanted to see if you are taking on new commercial bids this quarter.",
                talkingPoints: [
                    "Confirm they handle commercial work in [County] County and have capacity for additional estimate appointments.",
                    "Reference their verified audit finding: [Audit Finding].",
                    "Explain 1-partner-per-trade-per-county exclusivity across 7 Central Indiana counties.",
                    "Keep the first call under 3 minutes; book a 15-minute discovery review."
                ],
                objections: [
                    ("We already get enough referrals.", "Referrals are great. The gap is when a commercial property manager searches Google in [County] County and calls whoever shows up first. Locking the county slot keeps your competitor out."),
                    ("Send me an email.", "Happy to send our [County] County overview in 15 minutes right after we hang up. What is the best email, and is Thursday morning or Friday afternoon better for 10 minutes?"),
                    ("We got burned by an agency before.", "That is why we offer a 30-Day Proof Pilot with a 45-Day Make-Money Refund Guarantee so you see real showed-up commercial meetings first.")
                ],
                nextStepCTA: "Let us put 15 minutes on the calendar to review your [County] County slot and commercial lead flow."
            )
        case .discovery:
            return StageScriptContent(
                stage: .discovery,
                hook: "Thanks for making time, [Contact Name]. Before I show you anything on our side, I want to hear what is actually happening with your commercial pipeline in [County] County right now so we capture every bottleneck accurately.",
                talkingPoints: [
                    "Open Capture -> Voice Issues so the client records bottlenecks in their own words.",
                    "Lock in 3 numbers: average commercial job value, close rate, and target monthly estimates.",
                    "If on site, run a 60-second Guided Site Walkthrough to estimate onsite capture time."
                ],
                objections: [
                    ("Commercial deals take months to close.", "That is normal. Our focus is getting you into showed-up commercial walkthroughs and ensuring your Google Business Profile and website convert buyers during bid evaluation.")
                ],
                nextStepCTA: "Let us plug your average job value into the ROI calculator right now to test the 30-Day Proof Pilot."
            )
        case .proofPilotPitch:
            return StageScriptContent(
                stage: .proofPilotPitch,
                hook: "[Contact Name], based on your numbers, here is the cleanest way to test this without risk: our 30-Day Proof Pilot for [County] County [Trade].",
                talkingPoints: [
                    "30-Day Proof Pilot: $1,250/mo + $200 per showed-up commercial meeting.",
                    "Commercial Growth: $2,200/mo flat. Mid-Market Multi-County: $3,500+/mo.",
                    "Backed by the 45-Day Make-Money Refund Guarantee and 1-partner-per-county exclusivity."
                ],
                objections: [
                    ("I need to talk to my partner first.", "Makes total sense. I will send the exact ROI summary and county slot status in 15 minutes so your partner sees every number clearly.")
                ],
                nextStepCTA: "Let us mark your [County] County [Trade] slot as Pending today and choose a Proof Pilot start date."
            )
        case .followUp:
            return StageScriptContent(
                stage: .followUp,
                hook: "Hi [Contact Name], William with Heritage Commercial Partners checking back in on the [County] County [Trade] Proof Pilot we reviewed. Any questions on the ROI numbers or the 45-day guarantee?",
                talkingPoints: [
                    "Reference the exact audit finding or client issue recorded in Discovery.",
                    "Give a calm, honest update on [County] County slot availability.",
                    "Either lock kickoff this week or release the hold cleanly."
                ],
                objections: [
                    ("We are comparing another agency.", "Two quick questions to ask them: do they lock your county exclusively, and do they back the first 45 days with a refund guarantee?")
                ],
                nextStepCTA: "Ready to lock [County] County and schedule a 20-minute onboarding kickoff?"
            )
        case .onboarding:
            return StageScriptContent(
                stage: .onboarding,
                hook: "Welcome aboard, [Contact Name]. Your [County] County [Trade] slot is officially locked exclusively for [Company Name]. Today takes 20 minutes to collect your service areas, Google Business Profile access, calendar link, and onsite capture window.",
                talkingPoints: [
                    "Confirm ideal commercial job size and disqualified work.",
                    "Collect Google Business Profile manager access and booking calendar link.",
                    "Schedule the onsite capture session using your Site Walkthrough estimate ([Estimated Capture Minutes] minutes)."
                ],
                objections: [
                    ("I do not know our GBP login.", "No problem. We can walk through requesting manager access together in 2 minutes right after this call.")
                ],
                nextStepCTA: "Sending your onboarding recap in 15 minutes so we can launch Week 1 outreach."
            )
        }
    }

    static func fillPlaceholders(_ text: String, lead: ProspectLead, captureMinutes: Int) -> String {
        let cleanContact = lead.contactName.lowercased().contains("verify")
            ? "there"
            : lead.contactName.components(separatedBy: CharacterSet(charactersIn: ";(")).first?.trimmingCharacters(in: .whitespaces) ?? lead.contactName
        return text
            .replacingOccurrences(of: "[Contact Name]", with: cleanContact)
            .replacingOccurrences(of: "[Company Name]", with: lead.companyName)
            .replacingOccurrences(of: "[County]", with: lead.countyName)
            .replacingOccurrences(of: "[Trade]", with: lead.tradeName)
            .replacingOccurrences(of: "[Audit Finding]", with: lead.auditFinding)
            .replacingOccurrences(of: "[Estimated Capture Minutes]", with: "\(captureMinutes)")
    }

    static let guidedQuestionsByCategory: [IssueCategory: [GuidedPromptSeed]] = [
        .leadVolume: [
            GuidedPromptSeed(question: "How many qualified commercial estimates are you getting per month right now?", quickChips: ["0 to 2", "3 to 5", "6 to 10", "10+"]),
            GuidedPromptSeed(question: "What is the average value of one commercial job for your team?", quickChips: ["$10,000", "$25,000", "$65,000", "$150,000"]),
            GuidedPromptSeed(question: "Which Central Indiana county do you want to win more bids in first?", quickChips: centralIndianaCounties)
        ],
        .gbpVisibility: [
            GuidedPromptSeed(question: "What is the main issue you see on Google Maps today?", quickChips: ["Not in top 3", "Wrong service area", "Few reviews", "Unverified"]),
            GuidedPromptSeed(question: "Do you currently have owner or manager access to Google Business Profile?", quickChips: ["Yes, full access", "Not sure", "No profile yet"]),
            GuidedPromptSeed(question: "Do you have recent job-site photos ready to upload?", quickChips: ["Yes", "A few old ones", "Need onsite capture"])
        ],
        .websiteConversion: [
            GuidedPromptSeed(question: "What happens when a commercial buyer visits your current website?", quickChips: ["Looks outdated", "No trade pages", "Hard to request bid", "No website"]),
            GuidedPromptSeed(question: "Are you showing up when buyers ask AI search or Google for your trade?", quickChips: ["No", "Rarely", "Not sure"]),
            GuidedPromptSeed(question: "What is the #1 action you want commercial buyers to take?", quickChips: ["Book walkthrough", "Call directly", "Request quote"])
        ],
        .followUpSpeed: [
            GuidedPromptSeed(question: "How quickly does someone usually call back a new commercial inquiry?", quickChips: ["Under 15 min", "Same day", "1 to 3 days", "Often missed"]),
            GuidedPromptSeed(question: "Who handles callbacks and estimate scheduling today?", quickChips: ["Owner in field", "Office manager", "Sales rep", "Voicemail"]),
            GuidedPromptSeed(question: "Roughly how many commercial quotes go cold each month?", quickChips: ["1 to 2", "3 to 5", "6+", "Not tracked"])
        ],
        .territoryCompetition: [
            GuidedPromptSeed(question: "Which competitors currently take the top commercial spots in your county?", quickChips: ["National franchises", "1 to 2 local shops", "Out-of-county", "Not sure"]),
            GuidedPromptSeed(question: "What sets your crew apart once you get on site to bid?", quickChips: ["Faster turnaround", "Commercial focus", "Longer warranty", "Local team"]),
            GuidedPromptSeed(question: "How important is locking exclusive county protection?", quickChips: ["Must-have", "Very important", "Nice to have"])
        ],
        .other: [
            GuidedPromptSeed(question: "How much is this costing your team in missed commercial revenue each month?", quickChips: ["Under $5k", "$5k to $20k", "$20k+", "Owner time"]),
            GuidedPromptSeed(question: "How soon do you want this solved?", quickChips: ["This month", "30 to 60 days", "Next quarter"]),
            GuidedPromptSeed(question: "Who else needs to see our recommendation before deciding?", quickChips: ["Just me", "Partner", "Operations / Estimator"])
        ]
    ]

    static func buildFollowUp(
        contactName: String,
        companyName: String,
        countyName: String,
        tradeName: String,
        mood: ClientMood,
        proficiency: WorkProficiency,
        captureMinutes: Int = 60
    ) -> PersonalizedFollowUpDraft {
        let cleanContact = contactName.lowercased().contains("verify")
            ? "there"
            : contactName.components(separatedBy: CharacterSet(charactersIn: ";(")).first?.trimmingCharacters(in: .whitespaces) ?? contactName

        let intro: String
        switch mood {
        case .busy:
            intro = "Hi \(cleanContact), keeping this brief following our call about \(companyName) in \(countyName) County."
        case .skeptical:
            intro = "Hi \(cleanContact), thanks for your time today. Our 30-Day Proof Pilot is $1,250/mo + $200 per showed-up meeting, backed by our 45-Day Make-Money Refund Guarantee and 1-partner-per-county exclusivity."
        case .overwhelmed:
            intro = "Hi \(cleanContact), great speaking with you about \(companyName). We organized what needs done into a simple, stress-free checklist so your crew stays focused in the field."
        case .readyToMove:
            intro = "Hi \(cleanContact), excited to lock exclusive \(countyName) County \(tradeName) rights for \(companyName)."
        }

        let items: [String]
        switch proficiency {
        case .fieldOwnerSimple:
            items = [
                "1. Reply with a 10-minute window tomorrow so I can walk you through clicking Accept on Google Maps access.",
                "2. Pick a \(captureMinutes)-minute window for our onsite walkthrough capture."
            ]
        case .hasOfficeManager:
            items = [
                "1. Forward this checklist to your office manager to grant Google Business Profile manager access.",
                "2. Share your commercial estimate booking calendar link.",
                "3. Confirm a \(captureMinutes)-minute onsite photo and video capture window."
            ]
        case .systemsSavvy:
            items = [
                "1. Review our Published Rates ($1,250/mo + $200/showed-up meeting) and FAQPage AEO setup at https://heritagecommercialpartners.com.",
                "2. Add william@heritagecommercialpartners.com as Google Business Profile manager.",
                "3. Confirm kickoff date to lock exclusive \(countyName) County rights."
            ]
        }

        let body = "\(intro)\n\nWhat needs done next:\n\(items.joined(separator: "\n"))\n\nFull details: https://heritagecommercialpartners.com\nBest,\nWilliam Heritage, Heritage Commercial Partners"
        return PersonalizedFollowUpDraft(
            subject: "\(countyName) County \(tradeName) Next Steps",
            messageBody: body,
            actionItems: items
        )
    }
}
