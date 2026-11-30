import Foundation
import SwiftData

enum SalesStage: String, Codable, CaseIterable, Identifiable {
    case initialContact = "Initial Contact"
    case discovery = "Discovery"
    case proofPilotPitch = "Proof Pilot Pitch"
    case followUp = "Follow-Up"
    case onboarding = "Onboarding"
    var id: String { rawValue }
}

enum ClientMood: String, Codable, CaseIterable, Identifiable {
    case busy = "Busy / Short on Time"
    case skeptical = "Skeptical / Proof-Driven"
    case overwhelmed = "Overwhelmed"
    case readyToMove = "Warm / Ready to Move"
    var id: String { rawValue }
}

enum WorkProficiency: String, Codable, CaseIterable, Identifiable {
    case fieldOwnerSimple = "Field Owner (Simple Steps)"
    case hasOfficeManager = "Has Office Manager"
    case systemsSavvy = "Systems-Savvy"
    var id: String { rawValue }
}

enum TerritoryStatus: String, Codable, CaseIterable, Identifiable {
    case open = "Open"
    case pending = "Pending"
    case claimed = "Claimed"
    var id: String { rawValue }
}

enum ServiceTier: String, Codable, CaseIterable, Identifiable {
    case proofPilot = "30-Day Proof Pilot"
    case commercialGrowth = "Commercial Growth"
    case midMarket = "Mid-Market Multi-County"
    var id: String { rawValue }
}

enum SiteComplexity: String, Codable, CaseIterable, Identifiable {
    case standard = "Standard (1.0x)"
    case detailed = "Detailed (1.5x)"
    case multiArea = "Multi-Area (2.0x)"
    var id: String { rawValue }

    var multiplier: Double {
        switch self {
        case .standard: return 1.0
        case .detailed: return 1.5
        case .multiArea: return 2.0
        }
    }
}

@Model
final class TerritorySlot {
    var countyName: String
    var tradeName: String
    var statusRaw: String
    var partnerNotes: String
    var updatedAt: Date

    var status: TerritoryStatus {
        get { TerritoryStatus(rawValue: statusRaw) ?? .open }
        set { statusRaw = newValue.rawValue; updatedAt = .now }
    }

    init(countyName: String, tradeName: String, status: TerritoryStatus = .open, partnerNotes: String = "") {
        self.countyName = countyName
        self.tradeName = tradeName
        self.statusRaw = status.rawValue
        self.partnerNotes = partnerNotes
        self.updatedAt = .now
    }
}

@Model
final class ProspectLead {
    var companyName: String
    var contactName: String
    var phone: String
    var email: String
    var countyName: String
    var tradeName: String
    var salesStageRaw: String
    var clientMoodRaw: String
    var workProficiencyRaw: String
    var recommendedTierRaw: String
    var estimatedDealValue: Double
    var notes: String
    var createdAt: Date
    var exportedToCRM: Bool

    var salesStage: SalesStage {
        get { SalesStage(rawValue: salesStageRaw) ?? .initialContact }
        set { salesStageRaw = newValue.rawValue }
    }

    var clientMood: ClientMood {
        get { ClientMood(rawValue: clientMoodRaw) ?? .busy }
        set { clientMoodRaw = newValue.rawValue }
    }

    var workProficiency: WorkProficiency {
        get { WorkProficiency(rawValue: workProficiencyRaw) ?? .fieldOwnerSimple }
        set { workProficiencyRaw = newValue.rawValue }
    }

    init(
        companyName: String,
        contactName: String,
        phone: String = "",
        email: String = "",
        countyName: String = "Marion",
        tradeName: String = "Commercial Trade 1",
        salesStage: SalesStage = .initialContact,
        clientMood: ClientMood = .busy,
        workProficiency: WorkProficiency = .fieldOwnerSimple,
        recommendedTier: ServiceTier = .proofPilot,
        estimatedDealValue: Double = 25000,
        notes: String = ""
    ) {
        self.companyName = companyName
        self.contactName = contactName
        self.phone = phone
        self.email = email
        self.countyName = countyName
        self.tradeName = tradeName
        self.salesStageRaw = salesStage.rawValue
        self.clientMoodRaw = clientMood.rawValue
        self.workProficiencyRaw = workProficiency.rawValue
        self.recommendedTierRaw = recommendedTier.rawValue
        self.estimatedDealValue = estimatedDealValue
        self.notes = notes
        self.createdAt = .now
        self.exportedToCRM = false
    }
}

@Model
final class CallLog {
    var companyName: String
    var contactName: String
    var countyName: String
    var tradeName: String
    var salesStageRaw: String
    var startedAt: Date
    var durationSeconds: Int
    var transcriptText: String
    var followUpDueAt: Date
    var generatedFollowUpText: String
    var followUpShared: Bool

    init(
        companyName: String,
        contactName: String,
        countyName: String,
        tradeName: String,
        salesStage: SalesStage,
        durationSeconds: Int,
        transcriptText: String
    ) {
        self.companyName = companyName
        self.contactName = contactName
        self.countyName = countyName
        self.tradeName = tradeName
        self.salesStageRaw = salesStage.rawValue
        self.startedAt = .now
        self.durationSeconds = durationSeconds
        self.transcriptText = transcriptText
        self.followUpDueAt = Date().addingTimeInterval(900) // 15 minutes after call
        self.generatedFollowUpText = ""
        self.followUpShared = false
    }
}

@Model
final class ClientIssue {
    var categoryTitle: String
    var clientFacingHeadline: String
    var rawVoiceTranscript: String
    var answersSummary: String
    var isExpandedComplete: Bool
    var createdAt: Date

    init(categoryTitle: String, clientFacingHeadline: String, rawVoiceTranscript: String) {
        self.categoryTitle = categoryTitle
        self.clientFacingHeadline = clientFacingHeadline
        self.rawVoiceTranscript = rawVoiceTranscript
        self.answersSummary = ""
        self.isExpandedComplete = false
        self.createdAt = .now
    }
}

@Model
final class SiteWalkthrough {
    var locationLabel: String
    var videoRelativePath: String
    var walkthroughDurationSeconds: Int
    var zoneLabels: [String]
    var complexityRaw: String
    var estimatedCaptureMinutes: Int
    var fastPanWarningCount: Int
    var createdAt: Date

    init(
        locationLabel: String,
        videoRelativePath: String,
        walkthroughDurationSeconds: Int,
        zoneLabels: [String],
        complexity: SiteComplexity,
        fastPanWarningCount: Int = 0
    ) {
        self.locationLabel = locationLabel
        self.videoRelativePath = videoRelativePath
        self.walkthroughDurationSeconds = walkthroughDurationSeconds
        self.zoneLabels = zoneLabels
        self.complexityRaw = complexity.rawValue
        self.fastPanWarningCount = fastPanWarningCount
        self.createdAt = .now
        self.estimatedCaptureMinutes = SiteWalkthrough.estimateMinutes(
            walkthroughSeconds: walkthroughDurationSeconds,
            zoneCount: zoneLabels.count,
            complexity: complexity
        )
    }

    static func estimateMinutes(walkthroughSeconds: Int, zoneCount: Int, complexity: SiteComplexity) -> Int {
        let setupBuffer = 20.0
        let walkMinutes = max(1.0, Double(walkthroughSeconds) / 60.0)
        let activeZones = max(1, zoneCount)
        let rawCapture = (Double(activeZones) * 12.0) + (walkMinutes * 4.0)
        let total = setupBuffer + (rawCapture * complexity.multiplier)
        return Int(ceil(total / 15.0) * 15.0)
    }
}
