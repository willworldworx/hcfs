import Foundation
import FoundationModels

@Generable
struct PersonalizedNextStepMessage: Equatable {
    @Guide(description: "Short email or SMS subject line with zero em dashes")
    var subject: String

    @Guide(description: "Concise 2 to 4 sentence follow-up tailored to client mood and work proficiency, strictly zero em dashes")
    var messageBody: String

    @Guide(description: "1 to 3 concrete, actionable next steps for what needs done")
    var actionItems: [String]
}

struct ProspectFollowUpProfile: LanguageModelSession.DynamicProfile {
    var mood: ClientMood
    var proficiency: WorkProficiency

    var body: some LanguageModelSession.DynamicProfile {
        Profile {
            // Static prefix at the top to preserve Apple's KV cache across turns
            "You write concise, warm, direct B2B follow-up messages for Heritage Commercial Partners in Central Indiana."
            "Strict rule: never use em dashes. Use periods, commas, hyphens, or parentheses instead."
            "Published rates: 30-Day Proof Pilot is $1,250/mo + $200 per showed-up meeting; Commercial Growth is $2,200/mo flat; Mid-Market Multi-County is $3,500+/mo. All plans include the 45-Day Make-Money Refund Guarantee and 1-partner-per-trade-per-county exclusivity."
            "Website: https://heritagecommercialpartners.com"

            // Conditional mood and proficiency rules at the bottom
            switch mood {
            case .busy:
                "Keep the entire message under 3 short sentences with a single low-friction next step."
            case .skeptical:
                "Lead with concrete Proof Pilot math, county exclusivity, and the 45-Day Make-Money Refund Guarantee."
            case .overwhelmed:
                "Use a calm, reassuring tone and organize what needs done into a simple, stress-free checklist."
            case .readyToMove:
                "Use a direct kickoff tone focused on locking the county slot and confirming the onsite capture window."
            }

            switch proficiency {
            case .fieldOwnerSimple:
                "Avoid technical jargon. Explain Google Business Profile or calendar steps in plain 1-click language."
            case .hasOfficeManager:
                "Format the action items as a clean checklist the owner can forward directly to their office manager."
            case .systemsSavvy:
                "Include concrete ROI figures, FAQPage AEO structure, and direct links without oversimplifying."
            }
        }
    }
}

@MainActor
final class FollowUpMessageService {
    func generateFollowUp(
        contactName: String,
        countyName: String,
        tradeName: String,
        stage: SalesStage,
        transcriptSummary: String,
        mood: ClientMood,
        proficiency: WorkProficiency
    ) async -> PersonalizedNextStepMessage {
        let model = SystemLanguageModel.default
        guard case .available = model.availability else {
            return fallbackTemplate(
                contactName: contactName,
                countyName: countyName,
                tradeName: tradeName,
                mood: mood,
                proficiency: proficiency
            )
        }

        do {
            let profile = ProspectFollowUpProfile(mood: mood, proficiency: proficiency)
            let session = LanguageModelSession(profile: profile)
            let prompt = "Draft the 15-minute post-call follow-up for \(contactName) (\(countyName) County, \(tradeName), Stage: \(stage.rawValue)). Call summary: \(transcriptSummary)"
            let response = try await session.respond(to: prompt, generating: PersonalizedNextStepMessage.self)
            return response.content
        } catch {
            return fallbackTemplate(
                contactName: contactName,
                countyName: countyName,
                tradeName: tradeName,
                mood: mood,
                proficiency: proficiency
            )
        }
    }

    func fallbackTemplate(
        contactName: String,
        countyName: String,
        tradeName: String,
        mood: ClientMood,
        proficiency: WorkProficiency
    ) -> PersonalizedNextStepMessage {
        let items: [String]
        switch proficiency {
        case .fieldOwnerSimple:
            items = [
                "Reply with a 10-minute window tomorrow so I can walk you through clicking Accept on Google Maps access.",
                "Pick a 60-minute window for our onsite walkthrough capture."
            ]
        case .hasOfficeManager:
            items = [
                "Forward this checklist to your office manager to grant Google Business Profile manager access.",
                "Share your commercial estimate booking calendar link.",
                "Confirm an onsite photo and video capture window."
            ]
        case .systemsSavvy:
            items = [
                "Review our Proof Pilot rates ($1,250/mo + $200/showed-up meeting) and FAQPage AEO setup at https://heritagecommercialpartners.com.",
                "Add william@heritagecommercialpartners.com as Google Business Profile manager.",
                "Confirm kickoff date to lock exclusive \(countyName) County rights."
            ]
        }

        let body = "Hi \(contactName), great speaking with you about \(countyName) County \(tradeName). Here is your quick recap and what needs done next. Full details are at https://heritagecommercialpartners.com. Best, William Heritage, Heritage Commercial Partners"
        return PersonalizedNextStepMessage(
            subject: "\(countyName) County \(tradeName) Next Steps",
            messageBody: body,
            actionItems: items
        )
    }
}
