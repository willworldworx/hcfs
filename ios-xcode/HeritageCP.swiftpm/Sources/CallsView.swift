import Combine
import SwiftData
import SwiftUI

struct CallsView: View {
    @Environment(\.modelContext) private var modelContext
    @Query(sort: \ProspectLead.priority) private var leads: [ProspectLead]
    @Query(sort: \CallLog.startedAt, order: .reverse) private var callLogs: [CallLog]
    @Query private var allSprints: [CallSprintSession]
    @Query private var territorySlots: [TerritorySlot]
    @Query(sort: \SiteWalkthrough.createdAt, order: .reverse) private var walkthroughs: [SiteWalkthrough]

    @State private var subTab: Int = 0 // 0 = Call Queue, 1 = Logs & 15m Follow-Ups
    @State private var searchText: String = ""
    @State private var selectedTrack: String = "ALL"
    @State private var activeBlockId: String = "morning"
    @State private var callingLead: ProspectLead?
    @State private var composingFollowUpLog: CallLog?

    private let ticker = Timer.publish(every: 1, on: .main, in: .common).autoconnect()

    private var todayStamp: String { HeritageCP88AccountSeeder.todayStamp() }

    private var todaySprints: [CallSprintSession] {
        allSprints
            .filter { $0.dateStamp == todayStamp }
            .sorted { $0.blockId > $1.blockId } // "morning" before "afternoon"
    }

    private var activeSprint: CallSprintSession? {
        todaySprints.first { $0.blockId == activeBlockId } ?? todaySprints.first
    }

    private var latestCaptureMinutes: Int {
        walkthroughs.first?.estimatedCaptureMinutes ?? 60
    }

    private var filteredLeads: [ProspectLead] {
        leads.filter { lead in
            if selectedTrack != "ALL" && lead.trackKey != selectedTrack { return false }
            if searchText.isEmpty { return true }
            let q = searchText.lowercased()
            return lead.companyName.lowercased().contains(q)
                || lead.countyName.lowercased().contains(q)
                || lead.tradeName.lowercased().contains(q)
                || lead.contactName.lowercased().contains(q)
                || lead.auditFinding.lowercased().contains(q)
        }
    }

    var body: some View {
        NavigationStack {
            List {
                // Section 1: Twice-Daily 30-Minute Call Sprint Timeline
                if let sprint = activeSprint {
                    Section {
                        CallSprintTimelineCard(
                            sprints: todaySprints,
                            activeSprint: sprint,
                            onSelectBlock: { activeBlockId = $0 },
                            onStart: { startSprint($0) },
                            onPause: { pauseSprint($0) },
                            onFinish: { finishSprint($0) },
                            onReset: { resetSprint($0) }
                        )
                    }
                }

                // Section 2: Queue vs Call Logs Segmented Switcher
                Section {
                    Picker("Calls View", selection: $subTab) {
                        Text("88-Account Queue (\(leads.filter { $0.trackKey != "X" }.count))").tag(0)
                        Text("Logs & 15m Follow-Ups (\(callLogs.count))").tag(1)
                    }
                    .pickerStyle(.segmented)
                    .listRowBackground(Color.clear)
                    .listRowInsets(EdgeInsets(top: 4, leading: 0, bottom: 4, trailing: 0))
                }

                if subTab == 0 {
                    // Track Filter Chips
                    Section {
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 8) {
                                ForEach(["ALL", "A", "B", "C", "D", "X"], id: \.self) { key in
                                    Button(trackFilterTitle(key)) {
                                        selectedTrack = key
                                    }
                                    .buttonStyle(.bordered)
                                    .tint(selectedTrack == key ? .accentColor : .secondary)
                                    .font(.caption.weight(.semibold))
                                }
                            }
                            .padding(.vertical, 2)
                        }
                        .listRowBackground(Color.clear)
                        .listRowInsets(EdgeInsets(top: 0, leading: 0, bottom: 0, trailing: 0))
                    }

                    // 88-Account Outreach List
                    Section("Central Indiana Accounts (\(filteredLeads.count))") {
                        ForEach(filteredLeads) { lead in
                            NavigationLink {
                                LeadPlaybookDetailView(
                                    lead: lead,
                                    captureMinutes: latestCaptureMinutes,
                                    onStartCall: { beginCall(for: lead) }
                                )
                            } label: {
                                HStack(alignment: .center, spacing: 12) {
                                    VStack(alignment: .leading, spacing: 3) {
                                        Text("#\(lead.priority) \(lead.companyName)")
                                            .font(.subheadline.weight(.semibold))
                                            .lineLimit(1)
                                        Text("\(lead.tradeName) · \(lead.countyName) Co. · \(lead.trackKey == "X" ? "Skip AZ" : "\(lead.completedStages.count)/5 stages")")
                                            .font(.caption)
                                            .foregroundStyle(.secondary)
                                            .lineLimit(1)
                                    }
                                    Spacer()
                                    if lead.trackKey != "X" {
                                        Button {
                                            beginCall(for: lead)
                                        } label: {
                                            Image(systemName: "phone.arrow.up.right.fill")
                                                .font(.subheadline)
                                                .foregroundStyle(.white)
                                                .frame(width: 36, height: 36)
                                                .background(Color.green, in: Circle())
                                        }
                                        .buttonStyle(.plain)
                                        .accessibilityLabel("Call \(lead.companyName)")
                                    } else {
                                        Text("AZ")
                                            .font(.caption.bold())
                                            .foregroundStyle(.red)
                                    }
                                }
                                .padding(.vertical, 2)
                            }
                        }
                    }
                } else {
                    Section("Recent Call Logs & 15-Min Follow-Ups") {
                        if callLogs.isEmpty {
                            ContentUnavailableView(
                                "No Calls Logged Yet",
                                systemImage: "phone.badge.plus",
                                description: Text("Tap Call on any account to start your 30-minute sprint and open the stage script.")
                            )
                        } else {
                            ForEach(callLogs) { log in
                                VStack(alignment: .leading, spacing: 6) {
                                    HStack {
                                        Text(log.companyName)
                                            .font(.subheadline.weight(.semibold))
                                        Spacer()
                                        Text(log.followUpShared ? "Shared" : "15m Ready")
                                            .font(.caption.weight(.semibold))
                                            .foregroundStyle(log.followUpShared ? .green : .orange)
                                    }
                                    Text("\(log.contactName) · \(log.countyName) Co. · \(log.salesStage.rawValue) · \(log.outcome.rawValue)")
                                        .font(.caption)
                                        .foregroundStyle(.secondary)
                                    Text(log.transcriptText)
                                        .font(.caption)
                                        .foregroundStyle(.secondary)
                                        .lineLimit(2)
                                    Button("Compose 15-Min Follow-Up") {
                                        composingFollowUpLog = log
                                    }
                                    .font(.caption.weight(.semibold))
                                    .padding(.top, 2)
                                }
                                .padding(.vertical, 4)
                            }
                        }
                    }
                }
            }
            .searchable(text: $searchText, prompt: "Search 88 companies, counties, trades...")
            .navigationTitle("Calls")
            .onReceive(ticker) { _ in
                tickRunningSprint()
            }
            .fullScreenCover(item: $callingLead) { lead in
                LiveCallScriptSheet(
                    lead: lead,
                    activeSprint: activeSprint,
                    captureMinutes: latestCaptureMinutes,
                    onEndAndLog: { stage, outcome, duration, debrief, holdCountySlot in
                        logCompletedCall(
                            lead: lead,
                            stage: stage,
                            outcome: outcome,
                            duration: duration,
                            debrief: debrief,
                            holdCountySlot: holdCountySlot
                        )
                        callingLead = nil
                        subTab = 1
                    }
                )
            }
            .sheet(item: $composingFollowUpLog) { log in
                FollowUpComposerSheet(log: log, captureMinutes: latestCaptureMinutes)
            }
        }
    }

    private func trackFilterTitle(_ key: String) -> String {
        switch key {
        case "ALL": return "All (\(leads.count))"
        case "A": return "Track A ($1,500)"
        case "B": return "Track B ($950)"
        case "C": return "Track C (Hook)"
        case "D": return "Track D (Outbound)"
        default: return "Flagged AZ"
        }
    }

    private func tickRunningSprint() {
        for sprint in todaySprints where sprint.status == .running {
            if sprint.elapsedSeconds + 1 >= sprint.durationSeconds {
                sprint.elapsedSeconds = sprint.durationSeconds
                sprint.status = .completed
            } else {
                sprint.elapsedSeconds += 1
            }
        }
    }

    private func startSprint(_ sprint: CallSprintSession) {
        for s in todaySprints where s.blockId != sprint.blockId && s.status == .running {
            s.status = .paused
        }
        if sprint.status == .completed {
            sprint.elapsedSeconds = 0
        }
        sprint.status = .running
        activeBlockId = sprint.blockId
        try? modelContext.save()
    }

    private func pauseSprint(_ sprint: CallSprintSession) {
        sprint.status = .paused
        try? modelContext.save()
    }

    private func finishSprint(_ sprint: CallSprintSession) {
        sprint.status = .completed
        if sprint.blockId == "morning" {
            activeBlockId = "afternoon"
        }
        try? modelContext.save()
    }

    private func resetSprint(_ sprint: CallSprintSession) {
        sprint.elapsedSeconds = 0
        sprint.status = .idle
        sprint.dialsCount = 0
        sprint.connectedCount = 0
        sprint.meetingsBooked = 0
        try? modelContext.save()
    }

    private func beginCall(for lead: ProspectLead) {
        guard lead.trackKey != "X" else { return }
        // Auto-start today's 30-minute sprint timeline when calling starts!
        if let running = todaySprints.first(where: { $0.status == .running }) {
            activeBlockId = running.blockId
        } else if let morning = todaySprints.first(where: { $0.blockId == "morning" }), morning.status != .completed {
            startSprint(morning)
        } else if let afternoon = todaySprints.first(where: { $0.blockId == "afternoon" }) {
            startSprint(afternoon)
        }
        callingLead = lead
    }

    private func logCompletedCall(
        lead: ProspectLead,
        stage: SalesStage,
        outcome: CallOutcome,
        duration: Int,
        debrief: String,
        holdCountySlot: Bool
    ) {
        let log = CallLog(
            companyName: lead.companyName,
            contactName: lead.contactName,
            countyName: lead.countyName,
            tradeName: lead.tradeName,
            salesStage: stage,
            outcome: outcome,
            sprintBlockId: activeBlockId,
            durationSeconds: max(duration, 15),
            transcriptText: debrief.isEmpty
                ? "Completed \(stage.rawValue) call with \(lead.contactName) (\(lead.countyName) County)."
                : debrief,
            mood: lead.clientMood,
            proficiency: lead.workProficiency
        )
        modelContext.insert(log)

        if let sprint = activeSprint {
            sprint.dialsCount += 1
            if outcome == .connected || outcome == .meetingBooked {
                sprint.connectedCount += 1
            }
            if outcome == .meetingBooked {
                sprint.meetingsBooked += 1
            }
        }

        if holdCountySlot,
           let slot = territorySlots.first(where: { $0.countyName == lead.countyName && $0.status == .open }) {
            slot.status = .pending
            slot.partnerNotes = "Pending hold for \(lead.companyName) logged during call."
        }

        try? modelContext.save()

        Task {
            await FollowUpNotificationScheduler.schedule15MinuteReminder(
                companyName: log.companyName,
                contactName: log.contactName,
                startedAt: log.startedAt
            )
        }
    }
}

struct CallSprintTimelineCard: View {
    let sprints: [CallSprintSession]
    let activeSprint: CallSprintSession
    let onSelectBlock: (String) -> Void
    let onStart: (CallSprintSession) -> Void
    let onPause: (CallSprintSession) -> Void
    let onFinish: (CallSprintSession) -> Void
    let onReset: (CallSprintSession) -> Void

    private var remainingSeconds: Int {
        max(0, activeSprint.durationSeconds - activeSprint.elapsedSeconds)
    }

    private var progressFraction: Double {
        min(1.0, Double(activeSprint.elapsedSeconds) / Double(max(1, activeSprint.durationSeconds)))
    }

    private var currentPhase: SprintPhaseInfo {
        let elapsedMin = activeSprint.elapsedSeconds / 60
        return HeritageCPPlaybookData.sprintPhases.first {
            elapsedMin >= $0.startMinute && elapsedMin < $0.endMinute
        } ?? HeritageCPPlaybookData.sprintPhases.last!
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Daily 30-Minute Call Sprints")
                        .font(.headline)
                    Text("\(sprints.filter { $0.status == .completed }.count) of 2 blocks complete today")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                Spacer()
                Text(formatMMSS(remainingSeconds))
                    .font(.title2.bold())
                    .monospacedDigit()
                    .foregroundStyle(activeSprint.status == .running ? Color.accentColor : .primary)
            }

            // Twice-Daily Block Switcher
            Picker("Call Block", selection: Binding(
                get: { activeSprint.blockId },
                set: { onSelectBlock($0) }
            )) {
                ForEach(sprints, id: \.blockId) { block in
                    Text("\(block.blockId == "morning" ? "1. Morning" : "2. Afternoon") (\(block.scheduledWindow))")
                        .tag(block.blockId)
                }
            }
            .pickerStyle(.segmented)

            // 30-Minute Progress Timeline
            VStack(alignment: .leading, spacing: 6) {
                ProgressView(value: progressFraction)
                    .tint(activeSprint.status == .completed ? .green : .accentColor)
                HStack {
                    Text("00m")
                    Spacer()
                    Text("05m")
                    Spacer()
                    Text("15m")
                    Spacer()
                    Text("25m")
                    Spacer()
                    Text("30m")
                }
                .font(.caption2)
                .monospacedDigit()
                .foregroundStyle(.secondary)
            }

            // Current Phase Cue
            VStack(alignment: .leading, spacing: 2) {
                Text(currentPhase.title)
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Color.accentColor)
                Text(currentPhase.detail)
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }

            // Block Stats + Controls
            HStack {
                Text("Dials: \(activeSprint.dialsCount) · Connected: \(activeSprint.connectedCount) · Booked: \(activeSprint.meetingsBooked)")
                    .font(.caption)
                    .monospacedDigit()
                    .foregroundStyle(.secondary)
                Spacer()
            }

            HStack(spacing: 8) {
                if activeSprint.status == .running {
                    Button("Pause") { onPause(activeSprint) }
                        .buttonStyle(.bordered)
                } else {
                    Button(activeSprint.status == .paused ? "Resume" : "Start 30-Min Block") {
                        onStart(activeSprint)
                    }
                    .buttonStyle(.borderedProminent)
                }

                if activeSprint.status != .idle && activeSprint.status != .completed {
                    Button("Finish") { onFinish(activeSprint) }
                        .buttonStyle(.bordered)
                        .tint(.green)
                }

                if activeSprint.status != .idle {
                    Button("Reset") { onReset(activeSprint) }
                        .buttonStyle(.bordered)
                        .tint(.secondary)
                }
            }
            .font(.caption.weight(.semibold))
        }
        .padding(.vertical, 6)
    }

    private func formatMMSS(_ sec: Int) -> String {
        String(format: "%02d:%02d", sec / 60, sec % 60)
    }
}

struct LeadPlaybookDetailView: View {
    @Environment(\.modelContext) private var modelContext
    @Bindable var lead: ProspectLead
    let captureMinutes: Int
    let onStartCall: () -> Void

    @State private var noteDraft: String = ""

    var body: some View {
        List {
            Section("Account Overview") {
                VStack(alignment: .leading, spacing: 6) {
                    Text(lead.companyName).font(.title3.bold())
                    Text("\(lead.tradeName) · \(lead.locationLabel) (\(lead.countyName) County)")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                    Text("\(lead.trackLabel) · \(lead.tierLabel)")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(Color.accentColor)
                }
                LabeledContent("Decision Maker", value: lead.contactName)
                LabeledContent("Phone", value: lead.phone)
                if !lead.email.isEmpty {
                    LabeledContent("Email", value: lead.email)
                }
                LabeledContent("Audit Finding", value: lead.auditFinding)

                if lead.trackKey != "X" {
                    Button {
                        onStartCall()
                    } label: {
                        Label("Start Call & 30-Min Sprint", systemImage: "phone.arrow.up.right.fill")
                            .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(.green)
                }
            }

            if lead.trackKey != "X" {
                Section("5-Stage Outreach Playbook (\(lead.completedStages.count)/5)") {
                    let stages = HeritageCPPlaybookData.stageActions(for: lead.trackKey)
                    ForEach(Array(stages.enumerated()), id: \.offset) { idx, stage in
                        let isDone = lead.completedStages.contains(idx)
                        let isUnlocked = idx == 0 || lead.completedStages.contains(idx - 1)
                        VStack(alignment: .leading, spacing: 8) {
                            HStack {
                                Image(systemName: isDone ? "checkmark.circle.fill" : (isUnlocked ? "circle" : "lock.fill"))
                                    .foregroundStyle(isDone ? .green : (isUnlocked ? Color.accentColor : .secondary))
                                Text(stage.title)
                                    .font(.subheadline.weight(.semibold))
                                    .foregroundStyle(isUnlocked || isDone ? .primary : .secondary)
                            }
                            if isUnlocked && !isDone {
                                Text(stage.action)
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                                TextField("Log completed work...", text: $noteDraft)
                                    .textFieldStyle(.roundedBorder)
                                Button("Complete Stage \(idx + 1)") {
                                    lead.completedStages.append(idx)
                                    var updatedNotes = lead.stageNotes
                                    updatedNotes[idx] = noteDraft.isEmpty ? "Completed playbook step." : noteDraft
                                    lead.stageNotes = updatedNotes
                                    noteDraft = ""
                                    try? modelContext.save()
                                }
                                .buttonStyle(.borderedProminent)
                                .font(.caption.weight(.semibold))
                            } else if isDone, let logged = lead.stageNotes[idx] {
                                Text(logged)
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                            }
                        }
                        .padding(.vertical, 4)
                    }
                }
            }
        }
        .navigationTitle("Priority #\(lead.priority)")
        .navigationBarTitleDisplayMode(.inline)
    }
}

struct LiveCallScriptSheet: View {
    @Environment(\.dismiss) private var dismiss
    let lead: ProspectLead
    let activeSprint: CallSprintSession?
    let captureMinutes: Int
    let onEndAndLog: (SalesStage, CallOutcome, Int, String, Bool) -> Void

    @State private var stage: SalesStage
    @State private var outcome: CallOutcome = .connected
    @State private var callSeconds: Int = 0
    @State private var debriefText: String = ""
    @State private var holdCountySlot: Bool = false
    @State private var checkedPoints: Set<Int> = []

    private let callTimer = Timer.publish(every: 1, on: .main, in: .common).autoconnect()

    init(
        lead: ProspectLead,
        activeSprint: CallSprintSession?,
        captureMinutes: Int,
        onEndAndLog: @escaping (SalesStage, CallOutcome, Int, String, Bool) -> Void
    ) {
        self.lead = lead
        self.activeSprint = activeSprint
        self.captureMinutes = captureMinutes
        self.onEndAndLog = onEndAndLog
        _stage = State(initialValue: lead.salesStage)
    }

    var body: some View {
        let script = HeritageCPPlaybookData.script(for: stage)
        NavigationStack {
            Form {
                Section {
                    HStack {
                        Label(String(format: "Call %02d:%02d", callSeconds / 60, callSeconds % 60), systemImage: "phone.fill")
                            .foregroundStyle(.green)
                            .font(.subheadline.bold())
                            .monospacedDigit()
                        Spacer()
                        if let sprint = activeSprint {
                            let rem = max(0, sprint.durationSeconds - sprint.elapsedSeconds)
                            Label(String(format: "30m Left %02d:%02d", rem / 60, rem % 60), systemImage: "timer")
                                .font(.subheadline.bold())
                                .monospacedDigit()
                                .foregroundStyle(Color.accentColor)
                        }
                    }

                    Picker("Sales Stage", selection: $stage) {
                        ForEach(SalesStage.allCases) { st in
                            Text(st.rawValue).tag(st)
                        }
                    }
                }

                Section("Opening Hook") {
                    Text(HeritageCPPlaybookData.fillPlaceholders(script.hook, lead: lead, captureMinutes: captureMinutes))
                        .font(.body)
                }

                Section("Talking Points") {
                    ForEach(Array(script.talkingPoints.enumerated()), id: \.offset) { idx, pt in
                        Button {
                            if checkedPoints.contains(idx) { checkedPoints.remove(idx) } else { checkedPoints.insert(idx) }
                        } label: {
                            HStack(alignment: .top, spacing: 10) {
                                Image(systemName: checkedPoints.contains(idx) ? "checkmark.square.fill" : "square")
                                    .foregroundStyle(checkedPoints.contains(idx) ? .green : .secondary)
                                Text(HeritageCPPlaybookData.fillPlaceholders(pt, lead: lead, captureMinutes: captureMinutes))
                                    .foregroundStyle(.primary)
                                    .strikethrough(checkedPoints.contains(idx))
                            }
                        }
                        .buttonStyle(.plain)
                    }
                }

                Section("Objection Handlers") {
                    ForEach(Array(script.objections.enumerated()), id: \.offset) { _, obj in
                        DisclosureGroup(HeritageCPPlaybookData.fillPlaceholders(obj.question, lead: lead, captureMinutes: captureMinutes)) {
                            Text(HeritageCPPlaybookData.fillPlaceholders(obj.answer, lead: lead, captureMinutes: captureMinutes))
                                .font(.subheadline)
                                .foregroundStyle(.secondary)
                        }
                    }
                }

                Section("Debrief & Outcome") {
                    Picker("Outcome", selection: $outcome) {
                        ForEach(CallOutcome.allCases) { o in
                            Text(o.rawValue).tag(o)
                        }
                    }
                    TextField("Post-call notes for 15-min follow-up...", text: $debriefText, axis: .vertical)
                        .lineLimit(3...6)
                    Toggle("Hold \(lead.countyName) County slot as Pending", isOn: $holdCountySlot)
                }
            }
            .navigationTitle(lead.companyName)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancel") { dismiss() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("End & Log") {
                        onEndAndLog(stage, outcome, callSeconds, debriefText, holdCountySlot)
                    }
                    .bold()
                }
            }
            .onReceive(callTimer) { _ in
                callSeconds += 1
            }
        }
    }
}

struct FollowUpComposerSheet: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var modelContext
    @Bindable var log: CallLog
    let captureMinutes: Int

    @State private var mood: ClientMood
    @State private var proficiency: WorkProficiency
    @State private var messageBody: String = ""

    init(log: CallLog, captureMinutes: Int) {
        self.log = log
        self.captureMinutes = captureMinutes
        _mood = State(initialValue: log.clientMood)
        _proficiency = State(initialValue: log.workProficiency)
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Personalize Follow-Up (Zero Em Dashes)") {
                    Picker("Client Mood", selection: $mood) {
                        ForEach(ClientMood.allCases) { m in
                            Text(m.rawValue).tag(m)
                        }
                    }
                    Picker("Work Proficiency", selection: $proficiency) {
                        ForEach(WorkProficiency.allCases) { p in
                            Text(p.rawValue).tag(p)
                        }
                    }
                }

                Section("15-Minute Post-Call Message") {
                    TextEditor(text: $messageBody)
                        .frame(minHeight: 200)
                }

                Section {
                    ShareLink(item: messageBody) {
                        Label("Share via Messages or Mail", systemImage: "square.and.arrow.up")
                            .frame(maxWidth: .infinity)
                    }
                    Button("Mark Follow-Up Shared") {
                        log.clientMood = mood
                        log.workProficiency = proficiency
                        log.generatedFollowUpText = messageBody
                        log.followUpShared = true
                        try? modelContext.save()
                        dismiss()
                    }
                }
            }
            .navigationTitle("15-Min Follow-Up")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Done") { dismiss() }
                }
            }
            .onAppear { regenerate() }
            .onChange(of: mood) { _, _ in regenerate() }
            .onChange(of: proficiency) { _, _ in regenerate() }
        }
    }

    private func regenerate() {
        let draft = HeritageCPPlaybookData.buildFollowUp(
            contactName: log.contactName,
            companyName: log.companyName,
            countyName: log.countyName,
            tradeName: log.tradeName,
            mood: mood,
            proficiency: proficiency,
            captureMinutes: captureMinutes
        )
        messageBody = draft.messageBody
    }
}
