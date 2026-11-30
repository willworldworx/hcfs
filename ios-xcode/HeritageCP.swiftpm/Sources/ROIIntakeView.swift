import SwiftData
import SwiftUI

struct ROIIntakeView: View {
    @Environment(\.modelContext) private var modelContext
    @Query(sort: \ProspectLead.createdAt, order: .reverse) private var leads: [ProspectLead]

    @State private var tier: ServiceTier = .proofPilot
    @State private var avgDealValue: Double = 25000
    @State private var monthlyMeetings: Double = 4
    @State private var closeRatePercent: Double = 25
    @State private var countyCount: Int = 2

    // Quick Prospect Intake state
    @State private var companyName: String = ""
    @State private var contactName: String = ""
    @State private var phone: String = ""
    @State private var email: String = ""
    @State private var countyName: String = "Marion"
    @State private var tradeName: String = "Commercial Roofing"
    @State private var mood: ClientMood = .busy
    @State private var proficiency: WorkProficiency = .fieldOwnerSimple
    @State private var savedBanner: String?

    private var monthlyInvestment: Double {
        switch tier {
        case .proofPilot: return 1250 + (monthlyMeetings * 200)
        case .commercialGrowth: return 2200
        case .midMarket: return 3500 + Double(max(0, countyCount - 2)) * 750
        }
    }

    private var projectedRevenue: Double {
        monthlyMeetings * (closeRatePercent / 100.0) * avgDealValue
    }

    private var netGain: Double {
        projectedRevenue - monthlyInvestment
    }

    private var roiMultiple: Double {
        monthlyInvestment > 0 ? projectedRevenue / monthlyInvestment : 0
    }

    private var csvPayload: String {
        let header = "Priority,CRM ID,Company,Decision Maker,Phone,Email,County,Trade,Stages Done"
        let rows = leads.map { l in
            "\"\(l.priority)\",\"\(l.crmId)\",\"\(l.companyName)\",\"\(l.contactName)\",\"\(l.phone)\",\"\(l.email)\",\"\(l.countyName)\",\"\(l.tradeName)\",\"\(l.completedStages.count)/5\""
        }
        return ([header] + rows).joined(separator: "\n")
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Projected Monthly ROI") {
                    VStack(alignment: .leading, spacing: 8) {
                        HStack {
                            Text(tier.rawValue)
                                .font(.subheadline)
                                .foregroundStyle(.secondary)
                            Spacer()
                            Text(String(format: "%.1fx Return", roiMultiple))
                                .font(.headline)
                                .monospacedDigit()
                                .foregroundStyle(Color.accentColor)
                        }
                        HStack {
                            metricColumn("Investment", value: monthlyInvestment)
                            Spacer()
                            metricColumn("Est. Revenue", value: projectedRevenue)
                            Spacer()
                            metricColumn("Net Gain", value: netGain)
                        }
                    }
                    .padding(.vertical, 6)
                }

                Section("Published Rates") {
                    Picker("Service Tier", selection: $tier) {
                        ForEach(ServiceTier.allCases) { item in
                            Text(item.rawValue).tag(item)
                        }
                    }
                    .pickerStyle(.segmented)

                    if tier == .midMarket {
                        Stepper("Counties: \(countyCount)", value: $countyCount, in: 2...7)
                    }

                    VStack(alignment: .leading) {
                        HStack {
                            Text("Avg. Commercial Job Value")
                            Spacer()
                            Text(avgDealValue, format: .currency(code: "USD").precision(.fractionLength(0)))
                                .monospacedDigit()
                                .bold()
                        }
                        Slider(value: $avgDealValue, in: 5000...150000, step: 2500)
                    }

                    VStack(alignment: .leading) {
                        HStack {
                            Text("Showed-Up Meetings / Mo")
                            Spacer()
                            Text("\(Int(monthlyMeetings))")
                                .monospacedDigit()
                                .bold()
                        }
                        Slider(value: $monthlyMeetings, in: 1...12, step: 1)
                    }

                    VStack(alignment: .leading) {
                        HStack {
                            Text("Expected Close Rate")
                            Spacer()
                            Text("\(Int(closeRatePercent))%")
                                .monospacedDigit()
                                .bold()
                        }
                        Slider(value: $closeRatePercent, in: 10...60, step: 5)
                    }

                    Label("45-Day Make-Money Refund Guarantee included on Published Rates.", systemImage: "checkmark.shield.fill")
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }

                Section("Quick Prospect Intake (Adds to Calls Queue)") {
                    TextField("Company Name", text: $companyName)
                    TextField("Decision Maker Name", text: $contactName)
                    TextField("Phone Number", text: $phone)
                        .keyboardType(.phonePad)
                    TextField("Email Address (Optional)", text: $email)
                        .keyboardType(.emailAddress)
                        .textInputAutocapitalization(.never)

                    Picker("County", selection: $countyName) {
                        ForEach(HeritageCPPlaybookData.centralIndianaCounties, id: \.self) { c in
                            Text("\(c) County").tag(c)
                        }
                    }

                    Picker("Trade", selection: $tradeName) {
                        ForEach(HeritageCPPlaybookData.commercialTrades, id: \.self) { t in
                            Text(t).tag(t)
                        }
                    }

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

                    Button("Save Prospect Offline") {
                        guard !companyName.isEmpty, !contactName.isEmpty else { return }
                        let newLead = ProspectLead(
                            priority: 0,
                            crmId: "field-\(Int(Date().timeIntervalSince1970))",
                            companyName: companyName,
                            contactName: contactName,
                            phone: phone.isEmpty ? "(317) 555-0100" : phone,
                            email: email,
                            countyName: countyName,
                            locationLabel: "\(countyName) County, IN",
                            tradeName: tradeName,
                            tierLabel: "Tier 1",
                            websiteURL: "Verify on call",
                            siteStatus: "Field Intake Lead",
                            trackKey: "D",
                            trackLabel: "Track D: Direct Outbound",
                            auditFinding: "Added via Field Prospect Intake",
                            clientMood: mood,
                            workProficiency: proficiency,
                            recommendedTier: tier,
                            estimatedDealValue: avgDealValue,
                            isCustomLead: true
                        )
                        modelContext.insert(newLead)
                        try? modelContext.save()
                        savedBanner = "\(companyName) added to Calls queue."
                        companyName = ""
                        contactName = ""
                        phone = ""
                        email = ""
                    }
                    .buttonStyle(.borderedProminent)
                    .disabled(companyName.isEmpty || contactName.isEmpty)

                    if let savedBanner {
                        Text(savedBanner)
                            .font(.caption)
                            .foregroundStyle(.green)
                    }
                }

                Section("CRM Export") {
                    ShareLink(item: csvPayload, subject: Text("Heritage CP 88-Account Progress CSV")) {
                        Label("Export All Accounts & Progress CSV", systemImage: "square.and.arrow.up")
                    }
                }
            }
            .navigationTitle("ROI & Intake")
        }
    }

    private func metricColumn(_ title: String, value: Double) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title)
                .font(.caption)
                .foregroundStyle(.secondary)
            Text(value, format: .currency(code: "USD").precision(.fractionLength(0)))
                .font(.headline)
                .monospacedDigit()
        }
    }
}
