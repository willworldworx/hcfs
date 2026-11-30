# Heritage Commercial Partners: Pre-Design and Xcode 27 Handoff Spec (v1.1)

Complete pre-design and engineering handoff spec for the **Heritage Commercial Partners** native iPhone and iPad app ("The Crossroads of Commercial Growth"), aligned with Apple's [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines), [Liquid Glass](https://developer.apple.com/documentation/technologyoverviews/liquid-glass), [Foundation Models framework](https://developer.apple.com/foundation-models-framework/), and [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/).

## 1. Project, Distribution, and Platform Snapshot

* **App Name:** Heritage CP Field & Portfolio (working title)
* **Core User Goal:** Give William and his partner an offline-ready iPhone and iPad sales companion to demo Heritage Commercial Partners' website portfolio, track 7-county x 6-trade exclusivity, launch one-click calls straight into full-page stage scripts with call logs, transcripts, and personalized 15-minute post-call follow-up messages (adapted to client mood and work proficiency via Apple's Foundation Models Dynamic Profiles), capture client voice issues with guided follow-up questions, record paced site-walkthrough videos that calculate total capture time needed, model Proof Pilot / Commercial Growth ROI, and export leads to the CRM.
* **Recommended v1 Distribution Path:** Ship v1 privately via **TestFlight** (and direct Xcode device install) for internal field use during live commercial meetings. Because v1 includes rich native interactive tools, the same codebase is ready for an **Unlisted App** or public **App Store** v2 release under Section 4.2 of the [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/).
* **Target Platforms:** iOS 27 (iPhone) and iPadOS 27 (iPad)
* **Toolchain Target:** [Xcode 27](https://developer.apple.com/documentation/xcode-release-notes/xcode-27-release-notes) / Swift 6.4 / SwiftUI / SwiftData / [Foundation Models](https://developer.apple.com/documentation/foundationmodels) ([DynamicProfile](https://developer.apple.com/documentation/foundationmodels/languagemodelsession/dynamicprofile) & [DynamicInstructions](https://developer.apple.com/documentation/foundationmodels/dynamicinstructions)) / [SpeechAnalyzer](https://developer.apple.com/documentation/speech/speechanalyzer) / [AVCaptureMovieFileOutput](https://developer.apple.com/documentation/avfoundation/avcapturemoviefileoutput) / [CMMotionManager](https://developer.apple.com/documentation/coremotion/cmmotionmanager) / [UNUserNotificationCenter](https://developer.apple.com/documentation/usernotifications/unusernotificationcenter) / [Evaluations](https://developer.apple.com/foundation-models-framework/) & Swift Testing
* **Design Kit Source:** [Apple Design Resources](https://developer.apple.com/design/resources/) (iOS 27 and iPadOS 27 UI Kits)
* **Primary Navigation Pattern:** Adaptive 5-tab `TabView` with `.tabViewStyle(.sidebarAdaptable)` (bottom Liquid Glass tab bar on iPhone, collapsible sidebar on iPad): **Portfolio**, **Territories**, **Calls**, **Capture** (`Voice Issues` | `Site Walkthrough`), and **ROI & Intake**
* **Monetization & Apple Intelligence Economics:** Free internal/companion app ($99/year [Apple Developer Program](https://developer.apple.com/programs/enroll/)). On-device `SystemLanguageModel.default` runs offline at zero cost, and enrollment in the [App Store Small Business Program](https://developer.apple.com/app-store/small-business-program/) (under 2 million first-time downloads) also unlocks next-generation Apple Foundation Models on Private Cloud Compute at no cloud API cost ([WWDC26 iPadOS guide](https://developer.apple.com/wwdc26/guides/ipados/)).

## 2. Semantic Colors and Typography

Follow Apple's [Color](https://developer.apple.com/design/human-interface-guidelines/color) and [Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode) rules: use dynamic semantic colors so Light and Dark Mode adapt automatically (no custom in-app appearance toggle), and keep control surfaces restrained so portfolio previews, scripts, camera feeds, and client issue cards stay crisp.

### Color Token Table (Xcode Asset Catalog)

| Role | Semantic / Asset Name | Light Mode | Dark Mode | Usage Rule |
| :--- | :--- | :--- | :--- | :--- |
| Primary Accent | `AccentColor` | `[HCP Primary Brand Hex / P3]` | `[HCP Lightened Dark-Mode Hex / P3]` | Primary CTAs, active tab tint, call button, selected tier |
| Primary Canvas | `systemGroupedBackground` | System | System | Main scrolling canvas for Territories, Calls, Capture, ROI, Intake |
| Editorial Canvas | `systemBackground` | System | System | Clean backdrop behind Portfolio demos and full-page sales scripts |
| Card Surface | `secondarySystemGroupedBackground` | System | System | Portfolio cards, client Issue Cards, walkthrough summaries, ROI summary |
| Nested Surface | `tertiarySystemGroupedBackground` | System | System | Status pills, mood/proficiency chips, guided follow-up cards |
| Primary Text | `label` | System | System | Headlines, script lines, captured issues, KPI numbers |
| Secondary Text | `secondaryLabel` | System | System | Timestamps, stage hints, county subtitles, pacing instructions |
| Status: Open / Good Pace | `systemGreen` | System | System | Open territory slot, steady walk pace cue, one-click call CTA |
| Status: Pending / Slow Down | `systemOrange` | System | System | Pending territory hold, 15-min follow-up countdown, "Slow down pan" warning |
| Status: Claimed | `systemGray` | System | System | Claimed exclusive territory |
| Recording / Destructive | `systemRed` | System | System | Active audio/video recording dot, stop button, delete draft |

### Typography Scale (Dynamic Type)

Per [Typography](https://developer.apple.com/design/human-interface-guidelines/typography) and [UI Design Dos and Don'ts](https://developer.apple.com/design/tips/), keep all text at least **11 pt**, use Regular, Medium, Semibold, and Bold weights, and verify every screen at **Larger Accessibility Text Sizes**.

| Text Role | SwiftUI Font Style | Weight / Design | Wrapping Rule |
| :--- | :--- | :--- | :--- |
| Screen Title | `.largeTitle` | Bold (`.serif` optional on Portfolio hero) | Never truncate |
| Full-Page Script Copy | `.title3` (adjustable up to `.title2`) | Regular / Medium | Generous line spacing so William can read at a glance on a call |
| Walkthrough HUD Cue | `.headline` | Semibold | High-contrast single-line instruction over camera feed |
| KPI / Timer / ROI Output | `.title` + `.monospacedDigit()` | Bold | Prevents jitter during call timer, video clock, or ROI sliders |
| Section & Issue Headline | `.headline` | Semibold | Max 2 lines |
| Body & Transcript Text | `.body` | Regular | Unlimited lines, reflow on Dynamic Type |
| Stage / Mood Chips & Meta | `.subheadline` / `.footnote` | Regular / Medium | Stack vertically at accessibility sizes |

## 3. SF Symbols, App Icon, and Media Assets

### SF Symbols Inventory

Following Apple's [SF Symbols](https://developer.apple.com/design/human-interface-guidelines/sf-symbols) rules: **outline** in lists and toolbars, **fill** for active tabs and primary actions.

| UI Element / Action | Exact SF Symbol Name | Variant | Rendering Mode | Animation |
| :--- | :--- | :--- | :--- | :--- |
| Tab 1: Portfolio | `rectangle.stack` / `rectangle.stack.fill` | Outline / Fill | Monochrome | None |
| Tab 2: Territories | `map` / `map.fill` | Outline / Fill | Monochrome | None |
| Tab 3: Calls & Scripts | `phone` / `phone.fill` | Outline / Fill | Monochrome | None |
| Tab 4: Capture (Issues + Video) | `waveform.badge.mic` / `video.fill` | Outline / Fill | Hierarchical | `.pulse` while recording |
| Tab 5: ROI & Intake | `chart.line.uptrend.xyaxis` | Outline | Monochrome | None |
| One-Click Call CTA | `phone.arrow.up.right.fill` | Fill | Palette (White on Green) | `.bounce` on tap |
| AI Personalize Message | `sparkles` | Outline | Hierarchical | `.pulse` while generating |
| 15-Min Follow-Up Timer | `bell.badge.fill` | Fill | Hierarchical | None |
| Site Walkthrough Camera | `video.badge.plus` / `record.circle.fill` | Fill | Palette (White on Red) | None |
| Walk-Slow Pace Cue | `figure.walk` | Outline | Hierarchical | None |
| Mark Zone Checkpoint | `mappin.and.ellipse` | Outline | Monochrome | `.bounce` on tap |
| Estimated Capture Time | `timer` | Outline | Monochrome | None |
| Client Issue Card | `exclamationmark.bubble.fill` | Fill | Hierarchical | None |
| Share / CRM Export | `square.and.arrow.up` | Outline | Monochrome | `.bounce` on share |
| Guarantee Badge | `checkmark.shield.fill` | Fill | Palette (Accent + White) | None |

### App Icon and Media Checklist

* [ ] Build layered Heritage Commercial Partners monogram icon in [Icon Composer](https://developer.apple.com/icon-composer/) so Liquid Glass refraction applies cleanly to intended layers.
* [ ] Verify all 6 [App icons](https://developer.apple.com/design/human-interface-guidelines/app-icons) appearances: Default, Dark, Clear Light, Clear Dark, Tinted Light, Tinted Dark.
* [ ] Export offline portfolio preview screenshots (desktop + mobile views of the V5 Broadsheet site and each of the 6 trade pages) at `@2x` and `@3x` in Display P3 or sRGB.

## 4. Liquid Glass and Visual Effects Plan

Per [Liquid Glass](https://developer.apple.com/documentation/technologyoverviews/liquid-glass) and [Applying Liquid Glass to custom views](https://developer.apple.com/documentation/swiftui/applying-liquid-glass-to-custom-views), let standard SwiftUI chrome handle Liquid Glass automatically and cap custom `.glassEffect` usage to at most 1 focal control per screen.

| Screen / Element | Adoption Mode | Glass Variant & Modifiers | Purpose / Interaction | Performance & Legibility Check |
| :--- | :--- | :--- | :--- | :--- |
| Adaptive 5-Tab Bar / iPad Sidebar | Automatic (SwiftUI) | System default | Main navigation | High resting contrast over scrolling content |
| Navigation Bars & Sheets | Automatic (SwiftUI) | System default | Filters, share sheets, prospect detail | Standard safe area clearance |
| Portfolio Preview Toolbar | `GlassEffectContainer` | `.regular` + `.interactive()` | Floating switcher (Offline Snapshot vs. Live Site) | Max 1 container visible during preview |
| Full-Page Script Floating Controls | `GlassEffectContainer` | `.regular` + `.interactive()` | Compact bottom bar: Stage Jump, Record Debrief, End Call + 15-Min Follow-Up | Does not block script text; clear contrast |
| Issue Capture Record Pill | Custom `.glassEffect` | `.regular.tint(.red)` when live | Prominent Tap-to-Record pill with live waveform | Verify legibility with Reduce Transparency on |
| Walkthrough Camera Coaching HUD | `GlassEffectContainer` | `.regular` + `.interactive()` | Floating top pacing banner and bottom Mark Zone / Stop bar over live camera | Max 1 container; high-contrast white text over live video |
| ROI Summary Sticky Pill | Custom `.glassEffect` | `.regular.tint(.accentColor)` | Highlights projected monthly ROI while scrolling inputs | Verify contrast in Light and Dark Mode |

## 5. Foundation Models and Dynamic Profiles Architecture

Use Apple's [Foundation Models framework](https://developer.apple.com/documentation/foundationmodels) to turn static follow-up scripts and "what needs done" checklists into tailored, reviewable client messages based on two editable SwiftData signals on every `ProspectLead`:

* **`clientMood`:** `busy` (Short on Time), `skeptical` (Proof-Driven), `overwhelmed` (Needs Calm Structure), `readyToMove` (Warm / Ready to Kick Off)
* **`workProficiency`:** `fieldOwnerSimple` (Hands-On Field Owner, plain 1-step instructions, zero jargon), `hasOfficeManager` (Forwardable checklist built for delegation), `systemsSavvy` (Direct ROI math, schema/AEO details, fast links)

### Mandatory Engineering Rules for Dynamic Profiles

1. **Always Check Model Availability First:** Check `SystemLanguageModel.default.availability` before running inference ([Generating content and performing tasks with Foundation Models](https://developer.apple.com/documentation/foundationmodels/generating-content-and-performing-tasks-with-foundation-models)). If `.unavailable(.deviceNotEligible)` or `.unavailable(.modelNotReady)`, fall back seamlessly to the static em-dash-free template matrix so the 15-minute share flow never breaks.
2. **Preserve KV Cache via Prefix Ordering:** In [DynamicInstructions](https://developer.apple.com/documentation/foundationmodels/dynamicinstructions), place constant Heritage Commercial Partners rules (no em dashes, published rates, 45-Day Make-Money Refund Guarantee, county exclusivity) at the **top** and place conditional `clientMood` / `workProficiency` rules at the **bottom** so Apple's key-value cache stays warm ([Optimizing key-value caching in language model sessions](https://developer.apple.com/documentation/foundationmodels/optimizing-key-value-caching-in-language-model-sessions)).
3. **Switch Profiles Only at Natural Boundaries:** Transition `LanguageModelSession.DynamicProfile` when moving from Call Debrief -> 15-Minute Follow-Up Draft -> Issue Expansion rather than on every prompt turn.
4. **Structured Output via `@Generable`:** Generate a typed `PersonalizedNextStepMessage` (`subject`, `messageBody`, `actionItems`) using `@Generable` and `@Guide` ([Generating Swift data structures with guided generation](https://developer.apple.com/documentation/FoundationModels/generating-swift-data-structures-with-guided-generation)) and always show the draft in an editable sheet so William approves before sharing.
5. **Validate with Evaluations Framework:** Add test cases in Xcode 27 using Apple's [Evaluations framework](https://developer.apple.com/foundation-models-framework/) across all 12 `clientMood` x `workProficiency` pairs to verify zero em dashes, accurate pricing, and appropriate reading level.

## 6. SwiftData Models (Offline-First Foundation)

* **`PortfolioItem`:** `id`, `title`, `tradeCategory`, `summary`, `liveURL`, `localSnapshotAssetNames` (`[String]`), `highlights` (`[String]`), `sortOrder`, `isFeatured`
* **`TerritorySlot`:** `id`, `countyName` (Marion, Hamilton, Hendricks, Johnson, Boone, Hancock, Morgan), `tradeName` (`[Insert your 6 active commercial trades]`), `status` (`open`, `pending`, `claimed`), `partnerNotes`, `updatedAt`
* **`ProspectLead`:** `id`, `companyName`, `contactName`, `phone`, `email`, `countyName`, `tradeName`, `salesStage`, `clientMood`, `workProficiency`, `recommendedTier`, `estimatedDealValue`, `notes`, `createdAt`, `exportedToCRM` (`Bool`)
* **`CallLog`:** `id`, `prospectID`, `salesStage`, `startedAt`, `endedAt`, `durationSeconds`, `transcriptText`, `callOutcome`, `notes`, `followUpDueAt` (`endedAt + 15 minutes`), `generatedFollowUpText`, `followUpShared` (`Bool`)
* **`ClientIssue`:** `id`, `prospectID`, `rawVoiceTranscript`, `clientFacingHeadline`, `issueCategory`, `guidedFollowUps` (`[GuidedPromptAnswer]`), `isExpandedComplete` (`Bool`), `createdAt`
* **`SiteWalkthrough`:** `id`, `prospectID`, `locationLabel`, `videoRelativePath`, `walkthroughDurationSeconds`, `zoneCheckpoints` (`[ZoneMarker]`), `complexityLevel`, `estimatedCaptureMinutes` (`Int`), `fastPanWarningCount` (`Int`), `notes`, `createdAt`

## 7. Screen-by-Screen Specs

* **Tab 1: Portfolio (`PortfolioView`):** Offline-ready broadsheet flagship and 6 commercial trade demos with a floating `GlassEffectContainer` toggle (`Offline Snapshot` vs. `Live WKWebView`) and `ShareLink`.
* **Tab 2: Territories (`TerritoriesView`):** 7-county x 6-trade (42-slot) exclusivity board with live Open / Pending / Claimed counts and tap-to-update SwiftData status sheet.
* **Tab 3: Calls & Scripts (`CallScriptView`):** One-click `tel://` call opens the full-page stage-matched script (`Initial Contact`, `Discovery`, `Proof Pilot Pitch`, `Follow-Up`, `Onboarding`), supports visible-consent `SpeechAnalyzer` voice debrief transcripts, and triggers a 15-minute `UNUserNotificationCenter` reminder. The **15-Minute Share Sheet** lets you tap `clientMood` and `workProficiency` chips to regenerate a tailored "what needs done" message on-device via `ProspectFollowUpProfile` (with automatic fallback to static templates).
* **Tab 4: Capture (`CaptureHubView`):**
  * **Voice Issues:** On-device `SpeechAnalyzer` voice capture -> immediate **Client Issue Card** -> 3 required category-specific guided follow-up questions with quick-tap chips.
  * **Site Walkthrough Video:** `AVCaptureMovieFileOutput` + single shared `CMMotionManager` pan-speed coaching ("Good steady pace" / "Slow down your pan"), 1-tap **Mark Zone** checkpoints, and automatic **Estimated Capture Time Needed** calculation rounded to 15-minute blocks.
* **Tab 5: ROI & Intake (`ROIIntakeView`):** Pre-loaded published rates ($1,250/mo + $200/showed-up meeting Proof Pilot, $2,200/mo Commercial Growth, $3,500+/mo Mid-Market Multi-County), 45-Day Make-Money Refund Guarantee callout, offline SwiftData prospect intake (including `clientMood` and `workProficiency`), and 1-tap CSV/JSON export for `/admin` CRM.

## 8. Accessibility, Privacy, and App Review Pre-Flight

* [ ] **Hit Targets & Dynamic Type:** Every interactive control is at least **44x44 pt** ([Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)); verified at Larger Accessibility Text Sizes ([Typography](https://developer.apple.com/design/human-interface-guidelines/typography)).
* [ ] **Permissions & Device Tests:** Add `NSCameraUsageDescription`, `NSMicrophoneUsageDescription`, and `NSSpeechRecognitionUsageDescription` to `Info.plist`; display visible recording consent banners ([App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) Section 2.5.14); keep only **one** `CMMotionManager` instance per app; test live `SpeechAnalyzer`, `AVCaptureMovieFileOutput`, and on-device `SystemLanguageModel.default` on a physical iPhone/iPad running iOS/iPadOS 27.
* [ ] **Foundation Models Fallback & Evaluations:** Verify `.unavailable` fallback works cleanly on Simulator and older devices, and run Xcode 27 [Evaluations](https://developer.apple.com/foundation-models-framework/) across all 12 mood x proficiency combinations to verify zero em dashes.
* [ ] **Reduce Motion & Differentiate without Color:** Respect `accessibilityReduceMotion` and pair every status/pace color with explicit text or SF Symbols ([Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)).