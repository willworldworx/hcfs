import AppIntents
import SwiftData

enum CentralIndianaCounty: String, AppEnum {
    case marion = "Marion"
    case hamilton = "Hamilton"
    case hendricks = "Hendricks"
    case johnson = "Johnson"
    case boone = "Boone"
    case hancock = "Hancock"
    case morgan = "Morgan"

    static var typeDisplayRepresentation: TypeDisplayRepresentation { "Central Indiana County" }
    static var caseDisplayRepresentations: [CentralIndianaCounty: DisplayRepresentation] {
        [
            .marion: "Marion County",
            .hamilton: "Hamilton County",
            .hendricks: "Hendricks County",
            .johnson: "Johnson County",
            .boone: "Boone County",
            .hancock: "Hancock County",
            .morgan: "Morgan County"
        ]
    }
}

struct CheckTerritoryAvailabilityIntent: AppIntent {
    static var title: LocalizedStringResource { "Check County Territory Availability" }
    static var description: IntentDescription {
        "Checks open, pending, and claimed commercial trade slots in a Central Indiana county."
    }

    @Parameter(title: "County")
    var county: CentralIndianaCounty

    @Dependency
    var modelContainer: ModelContainer

    @MainActor
    func perform() async throws -> some IntentResult & ProvidesDialog {
        let target = county.rawValue
        let descriptor = FetchDescriptor<TerritorySlot>(predicate: #Predicate { $0.countyName == target })
        let slots = (try? modelContainer.mainContext.fetch(descriptor)) ?? []
        let openCount = slots.filter { $0.status == .open }.count
        let pendingCount = slots.filter { $0.status == .pending }.count
        return .result(dialog: "\(target) County has \(openCount) open trade slots and \(pendingCount) pending.")
    }
}

struct HeritageCPShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: CheckTerritoryAvailabilityIntent(),
            phrases: [
                "Check \(\.$county) availability in \(.applicationName)",
                "Are slots open in \(\.$county) in \(.applicationName)"
            ],
            shortTitle: "Check Territory",
            systemImageName: "map"
        )
    }
}
