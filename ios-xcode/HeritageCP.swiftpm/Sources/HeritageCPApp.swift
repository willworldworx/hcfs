import AppIntents
import SwiftData
import SwiftUI

@main
struct HeritageCPApp: App {
    let modelContainer: ModelContainer

    init() {
        do {
            let container = try ModelContainer(
                for: TerritorySlot.self,
                ProspectLead.self,
                CallSprintSession.self,
                CallLog.self,
                ClientIssue.self,
                SiteWalkthrough.self
            )
            self.modelContainer = container
            AppDependencyManager.shared.add(dependency: container)
            HeritageCP88AccountSeeder.seedIfNeeded(context: container.mainContext)
        } catch {
            fatalError("Failed to initialize SwiftData ModelContainer: \(error)")
        }
    }

    var body: some Scene {
        WindowGroup {
            RootTabView()
        }
        .modelContainer(modelContainer)
    }
}

struct RootTabView: View {
    var body: some View {
        TabView {
            // 1. Calls FIRST (88-Account Queue + Twice-Daily 30-Min Sprint Timeline)
            CallsView()
                .tabItem {
                    Label("Calls", systemImage: "phone.fill")
                }

            // 2. Territories (7 Counties x 6 Trades)
            TerritoriesView()
                .tabItem {
                    Label("Territories", systemImage: "map")
                }

            // 3. Field Capture (Voice Issues + Walk-Slow Site Walkthroughs)
            CaptureView()
                .tabItem {
                    Label("Capture", systemImage: "video")
                }

            // 4. ROI Calculator & Offline Prospect Intake
            ROIIntakeView()
                .tabItem {
                    Label("ROI & Intake", systemImage: "chart.line.uptrend.xyaxis")
                }

            // 5. Portfolio LAST
            PortfolioView()
                .tabItem {
                    Label("Portfolio", systemImage: "rectangle.stack")
                }
        }
    }
}
