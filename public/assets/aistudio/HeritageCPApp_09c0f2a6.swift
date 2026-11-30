import AppIntents
import SwiftData
import SwiftUI

@main
struct HeritageCPApp: App {
    let modelContainer: ModelContainer

    init() {
        do {
            let container = try ModelContainer(for:
                TerritorySlot.self,
                ProspectLead.self,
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
            Tab("Portfolio", systemImage: "rectangle.stack") {
                NavigationStack {
                    ContentUnavailableView(
                        "Portfolio Ready",
                        systemImage: "rectangle.stack",
                        description: Text("Drop your bundled offline V5 Broadsheet and commercial trade assets into Assets.xcassets.")
                    )
                    .navigationTitle("Portfolio")
                }
            }

            Tab("Territories", systemImage: "map") {
                NavigationStack {
                    ContentUnavailableView(
                        "7 Counties x 6 Trades",
                        systemImage: "map",
                        description: Text("Track Marion, Hamilton, Hendricks, Johnson, Boone, Hancock, and Morgan slots via SwiftData.")
                    )
                    .navigationTitle("Territories")
                }
            }

            Tab("Calls", systemImage: "phone") {
                NavigationStack {
                    ContentUnavailableView(
                        "88-Account Calls & Scripts",
                        systemImage: "phone.arrow.up.right.fill",
                        description: Text("87 active Central Indiana accounts are seeded automatically on launch via HeritageCP88AccountSeeder.")
                    )
                    .navigationTitle("Calls")
                }
            }

            Tab("Capture", systemImage: "video") {
                NavigationStack {
                    ContentUnavailableView(
                        "Voice Issues & Walkthroughs",
                        systemImage: "waveform.badge.mic",
                        description: Text("Connect SpeechAnalyzer, AVCaptureMovieFileOutput, and WalkthroughMotionCoach.shared.")
                    )
                    .navigationTitle("Capture")
                }
            }

            Tab("ROI & Intake", systemImage: "chart.line.uptrend.xyaxis") {
                NavigationStack {
                    ROICalculatorView()
                }
            }
        }
        .tabViewStyle(.sidebarAdaptable)
    }
}
