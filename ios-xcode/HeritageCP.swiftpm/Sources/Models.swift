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

enum CallOutcome: String, Codable, CaseIterable, Identifiable {
    case connected = "Connected"
    case meetingBooked = "Meeting Booked"
    case callback = "Callback"
    case voicemail = "Voicemail"
    case notInterested = "Not Interested"
    var id: String { rawValue }
}

enum SprintStatus: String, Codable, CaseIterable, Identifiable {
    case idle = "Idle"
    case running = "Running"
    case paused = "Paused"
    case completed = "Completed"
    var id: String { rawValue }
}

enum IssueCategory: String, Codable, CaseIterable, Identifiable {
    case leadVolume = "Low Commercial Lead Volume"
    case gbpVisibility = "Google Business Profile Visibility"
    case websiteConversion = "Website Conversion"
    case followUpSpeed = "Follow-Up Speed"
    case territoryCompetition = "Territory Competition"
    case other = "Other Priority"
    var id: String { rawValue }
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
    var priority: Int
    var crmId: String
    var companyName: String
    var contactName: String
    var phone: String
    var email: String
    var countyName: String
    var locationLabel: String
    var tradeName: String
    var tierLabel: String
    var websiteURL: String
    var siteStatus: String
    var trackKey: String
    var trackLabel: String
    var auditFinding: String
    var preBuildValue: Int
    var salesStageRaw: String
    var clientMoodRaw: String
    var workProficiencyRaw: String
    var recommendedTierRaw: String
    var estimatedDealValue: Double
    var completedStages: [Int]
    var stageNotesJSON: String
    var notes: String
    var createdAt: Date
    var exportedToCRM: Bool
    var isCustomLead: Bool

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

    var stageNotes: [Int: String] {
        get {
            guard let data = stageNotesJSON.data(using: .utf8),
                  let decoded = try? JSONDecoder().decode([Int: String].self, from: data) else {
                return [:]
            }
            return decoded
        }
        set {
            if let data = try? JSONEncoder().encode(newValue),
               let str = String(data: data, encoding: .utf8) {
                stageNotesJSON = str
            }
        }
    }

    init(
        priority: Int = 0,
        crmId: String = UUID().uuidString,
        companyName: String,
        contactName: String,
        phone: String = "",
        email: String = "",
        countyName: String = "Marion",
        locationLabel: String = "Indianapolis, IN",
        tradeName: String = "Commercial Roofing",
        tierLabel: String = "Tier 1",
        websiteURL: String = "None",
        siteStatus: String = "Field Intake",
        trackKey: String = "D",
        trackLabel: String = "Track D: Direct Outbound",
        auditFinding: String = "",
        preBuildValue: Int = 0,
        salesStage: SalesStage = .initialContact,
        clientMood: ClientMood = .busy,
        workProficiency: WorkProficiency = .fieldOwnerSimple,
        recommendedTier: ServiceTier = .proofPilot,
        estimatedDealValue: Double = 25000,
        notes: String = "",
        isCustomLead: Bool = false
    ) {
        self.priority = priority
        self.crmId = crmId
        self.companyName = companyName
        self.contactName = contactName
        self.phone = phone
        self.email = email
        self.countyName = countyName
        self.locationLabel = locationLabel
        self.tradeName = tradeName
        self.tierLabel = tierLabel
        self.websiteURL = websiteURL
        self.siteStatus = siteStatus
        self.trackKey = trackKey
        self.trackLabel = trackLabel
        self.auditFinding = auditFinding
        self.preBuildValue = preBuildValue
        self.salesStageRaw = salesStage.rawValue
        self.clientMoodRaw = clientMood.rawValue
        self.workProficiencyRaw = workProficiency.rawValue
        self.recommendedTierRaw = recommendedTier.rawValue
        self.estimatedDealValue = estimatedDealValue
        self.completedStages = []
        self.stageNotesJSON = "{}"
        self.notes = notes
        self.createdAt = .now
        self.exportedToCRM = false
        self.isCustomLead = isCustomLead
    }
}

@Model
final class CallSprintSession {
    var blockId: String // "morning" or "afternoon"
    var label: String
    var scheduledWindow: String
    var dateStamp: String
    var durationSeconds: Int
    var elapsedSeconds: Int
    var statusRaw: String
    var dialsCount: Int
    var connectedCount: Int
    var meetingsBooked: Int

    var status: SprintStatus {
        get { SprintStatus(rawValue: statusRaw) ?? .idle }
        set { statusRaw = newValue.rawValue }
    }

    init(
        blockId: String,
        label: String,
        scheduledWindow: String,
        dateStamp: String,
        durationSeconds: Int = 1800
    ) {
        self.blockId = blockId
        self.label = label
        self.scheduledWindow = scheduledWindow
        self.dateStamp = dateStamp
        self.durationSeconds = durationSeconds
        self.elapsedSeconds = 0
        self.statusRaw = SprintStatus.idle.rawValue
        self.dialsCount = 0
        self.connectedCount = 0
        self.meetingsBooked = 0
    }
}

@Model
final class CallLog {
    var companyName: String
    var contactName: String
    var countyName: String
    var tradeName: String
    var salesStageRaw: String
    var outcomeRaw: String
    var sprintBlockId: String
    var startedAt: Date
    var durationSeconds: Int
    var transcriptText: String
    var followUpDueAt: Date
    var generatedFollowUpText: String
    var followUpShared: Bool
    var clientMoodRaw: String
    var workProficiencyRaw: String

    var salesStage: SalesStage {
        get { SalesStage(rawValue: salesStageRaw) ?? .initialContact }
        set { salesStageRaw = newValue.rawValue }
    }

    var outcome: CallOutcome {
        get { CallOutcome(rawValue: outcomeRaw) ?? .connected }
        set { outcomeRaw = newValue.rawValue }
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
        countyName: String,
        tradeName: String,
        salesStage: SalesStage,
        outcome: CallOutcome = .connected,
        sprintBlockId: String = "morning",
        durationSeconds: Int,
        transcriptText: String,
        mood: ClientMood = .busy,
        proficiency: WorkProficiency = .fieldOwnerSimple
    ) {
        self.companyName = companyName
        self.contactName = contactName
        self.countyName = countyName
        self.tradeName = tradeName
        self.salesStageRaw = salesStage.rawValue
        self.outcomeRaw = outcome.rawValue
        self.sprintBlockId = sprintBlockId
        self.startedAt = .now
        self.durationSeconds = durationSeconds
        self.transcriptText = transcriptText
        self.followUpDueAt = Date().addingTimeInterval(900)
        self.generatedFollowUpText = ""
        self.followUpShared = false
        self.clientMoodRaw = mood.rawValue
        self.workProficiencyRaw = proficiency.rawValue
    }
}

@Model
final class ClientIssue {
    var categoryRaw: String
    var clientFacingHeadline: String
    var rawVoiceTranscript: String
    var answersJSON: String
    var isExpandedComplete: Bool
    var createdAt: Date

    var category: IssueCategory {
        get { IssueCategory(rawValue: categoryRaw) ?? .leadVolume }
        set { categoryRaw = newValue.rawValue }
    }

    var answers: [Int: String] {
        get {
            guard let data = answersJSON.data(using: .utf8),
                  let decoded = try? JSONDecoder().decode([Int: String].self, from: data) else {
                return [:]
            }
            return decoded
        }
        set {
            if let data = try? JSONEncoder().encode(newValue),
               let str = String(data: data, encoding: .utf8) {
                answersJSON = str
                isExpandedComplete = newValue.count >= 3
            }
        }
    }

    init(category: IssueCategory, clientFacingHeadline: String, rawVoiceTranscript: String) {
        self.categoryRaw = category.rawValue
        self.clientFacingHeadline = clientFacingHeadline
        self.rawVoiceTranscript = rawVoiceTranscript
        self.answersJSON = "{}"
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
        videoRelativePath: String = "",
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
