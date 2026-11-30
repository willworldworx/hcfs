import Combine
import SwiftData
import SwiftUI

struct CaptureView: View {
    @Environment(\.modelContext) private var modelContext
    @Query(sort: \ClientIssue.createdAt, order: .reverse) private var issues: [ClientIssue]
    @Query(sort: \SiteWalkthrough.createdAt, order: .reverse) private var walkthroughs: [SiteWalkthrough]

    @State private var mode: Int = 0 // 0 = Voice Issues, 1 = Site Walkthrough

    // Voice Issues state
    @State private var selectedCategory: IssueCategory = .leadVolume
    @State private var issueHeadline: String = ""
    @State private var issueTranscript: String = ""

    // Walkthrough state
    @State private var walkLocation: String = ""
    @State private var complexity: SiteComplexity = .standard
    @State private var isWalking: Bool = false
    @State private var walkSeconds: Int = 0
    @State private var markedZones: [String] = []

    private let coach = WalkthroughMotionCoach.shared
    private let walkTimer = Timer.publish(every: 1, on: .main, in: .common).autoconnect()

    var body: some View {
        NavigationStack {
            List {
                Section {
                    Picker("Capture Mode", selection: $mode) {
                        Text("Voice Issues (\(issues.count))").tag(0)
                        Text("Site Walkthrough (\(walkthroughs.count))").tag(1)
                    }
                    .pickerStyle(.segmented)
                    .listRowBackground(Color.clear)
                    .listRowInsets(EdgeInsets(top: 4, leading: 0, bottom: 4, trailing: 0))
                }

                if mode == 0 {
                    Section("Capture Client Issue") {
                        Picker("Category", selection: $selectedCategory) {
                            ForEach(IssueCategory.allCases) { cat in
                                Text(cat.rawValue).tag(cat)
                            }
                        }
                        TextField("Short issue headline", text: $issueHeadline)
                        TextField("Dictate or type client statement with consent...", text: $issueTranscript, axis: .vertical)
                            .lineLimit(3...6)
                        Button("Create Client Issue Card") {
                            let issue = ClientIssue(
                                category: selectedCategory,
                                clientFacingHeadline: issueHeadline.isEmpty ? "\(selectedCategory.rawValue): Field Priority" : issueHeadline,
                                rawVoiceTranscript: issueTranscript.isEmpty ? "Client described commercial lead and visibility bottlenecks." : issueTranscript
                            )
                            modelContext.insert(issue)
                            try? modelContext.save()
                            issueHeadline = ""
                            issueTranscript = ""
                        }
                        .buttonStyle(.borderedProminent)
                    }

                    Section("Client Issue Cards & Guided Questions") {
                        ForEach(issues) { issue in
                            ClientIssueExpansionRow(issue: issue)
                        }
                    }
                } else {
                    Section("Guided Walk-Slow Site Walkthrough") {
                        if !isWalking {
                            TextField("Site / Facility Label", text: $walkLocation)
                            Picker("Complexity", selection: $complexity) {
                                ForEach(SiteComplexity.allCases) { c in
                                    Text(c.rawValue).tag(c)
                                }
                            }
                            .pickerStyle(.segmented)

                            Button {
                                isWalking = true
                                walkSeconds = 0
                                markedZones = []
                                coach.startCoaching()
                            } label: {
                                Label("Start Guided Walkthrough", systemImage: "video.fill")
                                    .frame(maxWidth: .infinity)
                            }
                            .buttonStyle(.borderedProminent)
                            .tint(.red)
                        } else {
                            let est = SiteWalkthrough.estimateMinutes(
                                walkthroughSeconds: walkSeconds,
                                zoneCount: markedZones.count,
                                complexity: complexity
                            )
                            let promptIdx = min(markedZones.count, HeritageCPPlaybookData.walkthroughZonePrompts.count - 1)

                            VStack(alignment: .leading, spacing: 10) {
                                HStack {
                                    Label(String(format: "REC %02d:%02d", walkSeconds / 60, walkSeconds % 60), systemImage: "record.circle.fill")
                                        .foregroundStyle(.red)
                                        .font(.subheadline.bold())
                                        .monospacedDigit()
                                    Spacer()
                                    Text("Est. \(est) min")
                                        .font(.subheadline.bold())
                                        .monospacedDigit()
                                        .foregroundStyle(Color.accentColor)
                                }

                                Label(
                                    coach.isPanningTooFast ? "Slow down your pan for clear detail." : "Good steady pace. Walk slowly.",
                                    systemImage: coach.isPanningTooFast ? "exclamationmark.triangle.fill" : "figure.walk"
                                )
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(coach.isPanningTooFast ? .orange : .green)

                                Text(HeritageCPPlaybookData.walkthroughZonePrompts[promptIdx])
                                    .font(.subheadline)

                                HStack {
                                    Button("Mark Zone (\(markedZones.count + 1))") {
                                        markedZones.append("Zone \(markedZones.count + 1) (\(String(format: "%02d:%02d", walkSeconds / 60, walkSeconds % 60)))")
                                    }
                                    .buttonStyle(.borderedProminent)

                                    Button("Test Pan Alert") {
                                        coach.simulateFastPanToggle()
                                    }
                                    .buttonStyle(.bordered)

                                    Button("Stop & Save") {
                                        coach.stopCoaching()
                                        let wt = SiteWalkthrough(
                                            locationLabel: walkLocation.isEmpty ? "Commercial Site #\(walkthroughs.count + 1)" : walkLocation,
                                            walkthroughDurationSeconds: max(walkSeconds, 15),
                                            zoneLabels: markedZones.isEmpty ? ["Main Area (00:15)"] : markedZones,
                                            complexity: complexity,
                                            fastPanWarningCount: coach.fastPanWarningCount
                                        )
                                        modelContext.insert(wt)
                                        try? modelContext.save()
                                        walkLocation = ""
                                        isWalking = false
                                    }
                                    .buttonStyle(.borderedProminent)
                                    .tint(.red)
                                }
                                .font(.caption.weight(.semibold))
                            }
                            .padding(.vertical, 6)
                        }
                    }

                    Section("Saved Walkthrough Estimates") {
                        ForEach(walkthroughs) { wt in
                            HStack {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(wt.locationLabel).font(.subheadline.weight(.semibold))
                                    Text("\(wt.zoneLabels.count) zones · \(wt.complexityRaw)")
                                        .font(.caption)
                                        .foregroundStyle(.secondary)
                                }
                                Spacer()
                                Text("\(wt.estimatedCaptureMinutes) min")
                                    .font(.headline)
                                    .monospacedDigit()
                                    .foregroundStyle(Color.accentColor)
                            }
                        }
                    }
                }
            }
            .navigationTitle("Field Capture")
            .onReceive(walkTimer) { _ in
                if isWalking { walkSeconds += 1 }
            }
        }
    }
}

struct ClientIssueExpansionRow: View {
    @Environment(\.modelContext) private var modelContext
    @Bindable var issue: ClientIssue

    var body: some View {
        let questions = HeritageCPPlaybookData.guidedQuestionsByCategory[issue.category] ?? []
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(issue.clientFacingHeadline)
                    .font(.subheadline.weight(.semibold))
                Spacer()
                Text("\(issue.answers.count)/\(questions.count)")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(issue.answers.count >= questions.count ? .green : .orange)
            }
            Text("\"\(issue.rawVoiceTranscript)\"")
                .font(.caption)
                .foregroundStyle(.secondary)

            ForEach(Array(questions.enumerated()), id: \.offset) { qIdx, prompt in
                VStack(alignment: .leading, spacing: 4) {
                    Text("\(qIdx + 1). \(prompt.question)")
                        .font(.caption.weight(.medium))
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 6) {
                            ForEach(prompt.quickChips, id: \.self) { chip in
                                let selected = issue.answers[qIdx] == chip
                                Button(chip) {
                                    var updated = issue.answers
                                    updated[qIdx] = chip
                                    issue.answers = updated
                                    try? modelContext.save()
                                }
                                .buttonStyle(.bordered)
                                .tint(selected ? .accentColor : .secondary)
                                .font(.caption2.weight(.semibold))
                            }
                        }
                    }
                }
            }
        }
        .padding(.vertical, 4)
    }
}
