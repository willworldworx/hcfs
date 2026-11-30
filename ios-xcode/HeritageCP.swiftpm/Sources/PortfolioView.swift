import SwiftUI

struct PortfolioDemoItem: Identifiable {
    let id: String
    let title: String
    let trade: String
    let urlString: String
    let summary: String
    let highlights: [String]
}

struct PortfolioView: View {
    @State private var selectedCategory: String = "All"
    @State private var activePreview: PortfolioDemoItem?

    private let items: [PortfolioDemoItem] = [
        PortfolioDemoItem(
            id: "v5",
            title: "V5 Broadsheet Flagship",
            trade: "Flagship",
            urlString: "https://heritagecommercialpartners.com",
            summary: "Editorial broadsheet homepage presenting Published Rates, the 45-Day Make-Money Refund Guarantee, and Central Indiana county exclusivity.",
            highlights: [
                "Static FAQPage JSON-LD structured for AI Search (AEO)",
                "Offline-ready broadsheet layout",
                "Zero em dashes across all published copy"
            ]
        ),
        PortfolioDemoItem(
            id: "t1",
            title: "Commercial Roofing Trade Page",
            trade: "Commercial Roofing",
            urlString: "https://heritagecommercialpartners.com/commercial-roofing",
            summary: "Dedicated county-targeted TPO, EPDM, and commercial restoration page built for facility directors and property managers.",
            highlights: [
                "County-exclusive Central Indiana SEO architecture",
                "Direct commercial walkthrough booking CTA",
                "Google Business Profile category alignment"
            ]
        ),
        PortfolioDemoItem(
            id: "t2",
            title: "Commercial HVAC & Mechanical Page",
            trade: "Commercial HVAC",
            urlString: "https://heritagecommercialpartners.com/commercial-hvac",
            summary: "High-trust commercial rooftop replacement and maintenance showcase built for rapid mobile RFQ intake.",
            highlights: [
                "44pt tap-friendly commercial estimate flow",
                "Local Central Indiana authority signals",
                "Offline snapshot ready for field meetings"
            ]
        ),
        PortfolioDemoItem(
            id: "t3",
            title: "AEO & Commercial Buyer FAQ Hub",
            trade: "All Trades",
            urlString: "https://heritagecommercialpartners.com/faq/",
            summary: "Structured commercial buyer Q&A engineered for Google Search and AI answer engines with transparent Proof Pilot terms.",
            highlights: [
                "FAQPage schema markup for commercial trade queries",
                "Transparent Published Rates breakdown",
                "Instant share link for post-call 15-minute recaps"
            ]
        )
    ]

    private var filteredItems: [PortfolioDemoItem] {
        items.filter { selectedCategory == "All" || $0.trade == selectedCategory }
    }

    var body: some View {
        NavigationStack {
            List {
                Section {
                    Picker("Category", selection: $selectedCategory) {
                        Text("All").tag("All")
                        Text("Flagship").tag("Flagship")
                        Text("Commercial Roofing").tag("Commercial Roofing")
                        Text("Commercial HVAC").tag("Commercial HVAC")
                        Text("All Trades").tag("All Trades")
                    }
                }

                Section("Offline-Ready Website Demos") {
                    ForEach(filteredItems) { item in
                        VStack(alignment: .leading, spacing: 8) {
                            HStack {
                                Text(item.trade)
                                    .font(.caption.weight(.semibold))
                                    .foregroundStyle(Color.accentColor)
                                Spacer()
                                Text("Offline Ready")
                                    .font(.caption2.weight(.semibold))
                                    .foregroundStyle(.green)
                            }
                            Text(item.title)
                                .font(.headline)
                            Text(item.summary)
                                .font(.subheadline)
                                .foregroundStyle(.secondary)
                            ForEach(item.highlights, id: \.self) { h in
                                Label(h, systemImage: "checkmark")
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                            }
                            HStack(spacing: 12) {
                                Button("Open Broadsheet Demo") {
                                    activePreview = item
                                }
                                .buttonStyle(.borderedProminent)
                                .font(.caption.weight(.semibold))

                                if let url = URL(string: item.urlString) {
                                    ShareLink(item: url) {
                                        Label("Share", systemImage: "square.and.arrow.up")
                                            .font(.caption.weight(.semibold))
                                    }
                                    .buttonStyle(.bordered)
                                }
                            }
                            .padding(.top, 4)
                        }
                        .padding(.vertical, 6)
                    }
                }
            }
            .navigationTitle("Portfolio")
            .sheet(item: $activePreview) { item in
                NavigationStack {
                    ScrollView {
                        VStack(alignment: .leading, spacing: 16) {
                            VStack(alignment: .leading, spacing: 8) {
                                Text("Heritage Commercial Partners · Central Indiana")
                                    .font(.caption.weight(.semibold))
                                    .foregroundStyle(.white.opacity(0.8))
                                Text(item.title)
                                    .font(.title.bold())
                                    .foregroundStyle(.white)
                                Text(item.summary)
                                    .font(.subheadline)
                                    .foregroundStyle(.white.opacity(0.9))
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(20)
                            .background(Color(red: 0.11, green: 0.21, blue: 0.36), in: RoundedRectangle(cornerRadius: 16))

                            GroupBox("Published Rates") {
                                VStack(alignment: .leading, spacing: 8) {
                                    LabeledContent("30-Day Proof Pilot", value: "$1,250/mo + $200/meeting")
                                    LabeledContent("Commercial Growth", value: "$2,200/mo flat")
                                    LabeledContent("Mid-Market Multi-County", value: "$3,500+/mo")
                                }
                                .font(.subheadline)
                            }

                            Label("45-Day Make-Money Refund Guarantee and 1-partner-per-trade-per-county exclusivity included.", systemImage: "checkmark.shield.fill")
                                .font(.footnote)
                                .foregroundStyle(.secondary)
                        }
                        .padding()
                    }
                    .navigationTitle(item.title)
                    .navigationBarTitleDisplayMode(.inline)
                    .toolbar {
                        ToolbarItem(placement: .confirmationAction) {
                            Button("Done") { activePreview = nil }
                        }
                    }
                }
            }
        }
    }
}
