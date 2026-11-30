import SwiftData
import SwiftUI

struct TerritoriesView: View {
    @Environment(\.modelContext) private var modelContext
    @Query(sort: [SortDescriptor(\TerritorySlot.countyName), SortDescriptor(\TerritorySlot.tradeName)])
    private var slots: [TerritorySlot]

    @State private var selectedCounty: String = "All"
    @State private var editingSlot: TerritorySlot?

    private var filteredSlots: [TerritorySlot] {
        slots.filter { selectedCounty == "All" || $0.countyName == selectedCounty }
    }

    var body: some View {
        NavigationStack {
            List {
                Section {
                    HStack {
                        summaryMetric("Open", count: slots.filter { $0.status == .open }.count, color: .green)
                        Spacer()
                        summaryMetric("Pending", count: slots.filter { $0.status == .pending }.count, color: .orange)
                        Spacer()
                        summaryMetric("Claimed", count: slots.filter { $0.status == .claimed }.count, color: .secondary)
                    }
                    .padding(.vertical, 4)

                    Picker("County", selection: $selectedCounty) {
                        Text("All Counties").tag("All")
                        ForEach(HeritageCPPlaybookData.centralIndianaCounties, id: \.self) { county in
                            Text(county).tag(county)
                        }
                    }
                }

                Section("7 Counties x 6 Trades (\(filteredSlots.count))") {
                    ForEach(filteredSlots) { slot in
                        Button {
                            editingSlot = slot
                        } label: {
                            HStack {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text("\(slot.countyName) County")
                                        .font(.subheadline.weight(.semibold))
                                        .foregroundStyle(.primary)
                                    Text(slot.tradeName)
                                        .font(.caption)
                                        .foregroundStyle(.secondary)
                                }
                                Spacer()
                                Text(slot.status.rawValue)
                                    .font(.caption.weight(.semibold))
                                    .foregroundStyle(statusColor(slot.status))
                            }
                        }
                    }
                }
            }
            .navigationTitle("Territories")
            .sheet(item: $editingSlot) { slot in
                TerritorySlotEditorSheet(slot: slot)
            }
        }
    }

    private func summaryMetric(_ label: String, count: Int, color: Color) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text("\(count)")
                .font(.title2.bold())
                .monospacedDigit()
                .foregroundStyle(color)
            Text(label)
                .font(.caption)
                .foregroundStyle(.secondary)
        }
    }

    private func statusColor(_ status: TerritoryStatus) -> Color {
        switch status {
        case .open: return .green
        case .pending: return .orange
        case .claimed: return .secondary
        }
    }
}

struct TerritorySlotEditorSheet: View {
    @Environment(\.dismiss) private var dismiss
    @Environment(\.modelContext) private var modelContext
    @Bindable var slot: TerritorySlot

    var body: some View {
        NavigationStack {
            Form {
                Section("\(slot.countyName) County · \(slot.tradeName)") {
                    Picker("Availability Status", selection: $slot.status) {
                        ForEach(TerritoryStatus.allCases) { st in
                            Text(st.rawValue).tag(st)
                        }
                    }
                    .pickerStyle(.segmented)
                }

                Section("Partner or Hold Notes") {
                    TextField("Record partner name, kickoff date, or hold notes...", text: $slot.partnerNotes, axis: .vertical)
                        .lineLimit(3...6)
                }
            }
            .navigationTitle("Update Slot")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") {
                        try? modelContext.save()
                        dismiss()
                    }
                }
            }
        }
    }
}
