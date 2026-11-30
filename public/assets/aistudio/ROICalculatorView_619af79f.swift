import SwiftUI

struct ROICalculatorView: View {
    @State private var tier: ServiceTier = .proofPilot
    @State private var avgDealValue: Double = 25000
    @State private var monthlyMeetings: Double = 4
    @State private var closeRatePercent: Double = 25
    @State private var countyCount: Int = 2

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

    var body: some View {
        Form {
            Section {
                VStack(alignment: .leading, spacing: 8) {
                    HStack {
                        Text("Projected Monthly ROI")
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
            }

            Section {
                Label("45-Day Make-Money Refund Guarantee included on Published Rates.", systemImage: "checkmark.shield.fill")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
        }
        .navigationTitle("ROI Calculator")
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
