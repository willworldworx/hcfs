# Pre-Design and Xcode 27 Handoff Spec Template

Copy this template for each new Apple app or major feature. Fill out the bracketed fields and tables before opening Xcode so your UI, assets, and SwiftUI code stay aligned with Apple's [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines) and [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/).

## 1. Project and Platform Snapshot

* **App / Feature Name:** \[Name\]

* **Core User Goal (1 sentence):** \[What the user accomplishes in this app or flow\]

* **Target Platforms:** \[ \] iOS 27  \[ \] iPadOS 27  \[ \] macOS 27  \[ \] watchOS 27  \[ \] visionOS 27

* **Toolchain Target:** [Xcode 27](https://developer.apple.com/documentation/xcode-release-notes/xcode-27-release-notes) / Swift 6.4 / SwiftUI / SwiftData

* **Design Kit Source:** [Apple Design Resources](https://developer.apple.com/design/resources/) (Figma / Sketch UI kit version)

* **Primary Navigation Pattern:** \[TabView / NavigationSplitView / NavigationStack\]

* **App Store Model:** \[Free / Paid / Subscription / IAP\] (Note: check [App Store Small Business Program](https://developer.apple.com/app-store/small-business-program/) eligibility if annual proceeds are under \$1M USD)

## 2. Semantic Colors and Typography

Follow Apple's [Color](https://developer.apple.com/design/human-interface-guidelines/color) and [Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode) guidelines: rely on dynamic system colors instead of fixed hex values, avoid adding an in-app Light/Dark toggle (follow system Auto appearance), and keep control color restrained so content remains legible.

### Color Token Table (Xcode Asset Catalog)

| Role | Semantic / Asset Name | Light Mode Value | Dark Mode Value | Usage Rule | 
| ----- | ----- | ----- | ----- | ----- | 
| Primary Accent | `AccentColor` | `[Hex / P3]` | `[Hex / P3]` | Primary CTAs, selected tab tint, key highlights only | 
| Primary Background | `systemBackground` (or `systemGroupedBackground`) | System | System | Overall view canvas | 
| Secondary Surface | `secondarySystemBackground` | System | System | Cards, grouped content containers | 
| Tertiary Surface | `tertiarySystemBackground` | System | System | Nested elements inside secondary containers | 
| Primary Text | `label` | System | System | Headings and primary body copy | 
| Secondary Text | `secondaryLabel` | System | System | Metadata, captions, helper text | 
| Destructive Action | `systemRed` | System | System | Delete, remove, error alerts | 
| Custom Brand Token | `[BrandTokenName]` | `[Hex / P3]` | `[Hex / P3]` | \[Where it is allowed\] | 

### Typography Scale (Dynamic Type)

Follow Apple's [Typography](https://developer.apple.com/design/human-interface-guidelines/typography) and [UI Design Dos and Don'ts](https://developer.apple.com/design/tips/) rules: minimum **11 pt** text size, prefer Regular, Medium, Semibold, or Bold weights (avoid Ultralight, Thin, and Light at small sizes), and verify layouts with **Larger Accessibility Text Sizes** enabled.

| Text Role | SwiftUI Font Style | Preferred Weight | Truncation / Wrapping Rule | 
| ----- | ----- | ----- | ----- | 
| Screen Title | `.largeTitle` / `.title` | Bold | Never truncate; wrap cleanly | 
| Section Header | `.title2` / `.headline` | Semibold | Max 2 lines | 
| Primary Body | `.body` | Regular | Unlimited lines, reflow on Dynamic Type | 
| Secondary / Meta | `.subheadline` / `.footnote` | Regular / Medium | Stack vertically at accessibility text sizes | 
| Button / CTA | `.headline` | Semibold | Keep labels 1 to 2 short words | 

## 3. SF Symbols, App Icon, and Media Assets

### SF Symbols Inventory

Per the [SF Symbols](https://developer.apple.com/design/human-interface-guidelines/sf-symbols) guidelines, use **outline** variants next to text in toolbars and lists, and **fill** variants for selected tab bar items, swipe actions, and high-emphasis states.

| UI Element / Action | Exact SF Symbol Name | Variant (Outline / Fill / Enclosed) | Rendering Mode | Animation (if any) | 
| ----- | ----- | ----- | ----- | ----- | 
| `[Tab 1]` | `[e.g. house / house.fill]` | Outline (idle), Fill (selected) | Monochrome / Hierarchical | None | 
| `[Primary Action]` | `[e.g. plus.circle.fill]` | Fill + Circle | Hierarchical | `.bounce` on tap | 
| `[Settings]` | `[e.g. gearshape]` | Outline | Monochrome | None | 
| `[Empty State Icon]` | `[e.g. tray]` | Outline | Palette / Hierarchical | None | 

### App Icon and Raster Asset Checklist

* \[ \] Layered icon built in [Icon Composer](https://developer.apple.com/icon-composer/) (preferred over flat PNGs so Liquid Glass refraction applies cleanly to intended layers)

* \[ \] Verified all 6 system icon appearances ([App icons](https://developer.apple.com/design/human-interface-guidelines/app-icons)): Default, Dark, Clear Light, Clear Dark, Tinted Light, Tinted Dark

* \[ \] Color space set to Display P3 or sRGB

* \[ \] All custom raster photos/illustrations exported at `@2x` and `@3x` in their native aspect ratio (zero stretching)

## 4. Liquid Glass and Visual Effects Plan

Per [Liquid Glass](https://developer.apple.com/documentation/technologyoverviews/liquid-glass) and [Applying Liquid Glass to custom views](https://developer.apple.com/documentation/swiftui/applying-liquid-glass-to-custom-views), standard SwiftUI navigation bars, tab bars, and controls adopt Liquid Glass automatically. Reserve custom `.glassEffect(_:in:)` and `GlassEffectContainer` usage for high-value custom controls and limit simultaneous onscreen glass effects to protect frame rate.

| Screen / Element | Adoption Mode | Glass Variant & Modifiers | Purpose / Interaction | Performance & Legibility Check | 
| ----- | ----- | ----- | ----- | ----- | 
| Navigation & Tab Bars | Automatic (SwiftUI) | System default | Standard navigation | Resting scroll content stays readable behind bar | 
| `[Primary Floating CTA]` | Custom `.glassEffect` | `.regular.tint(.accentColor).interactive()` | Primary screen action | Single container, high contrast label | 
| `[Morphing Control Group]` | `GlassEffectContainer` | `.regular` + `.glassEffectTransition(...)` | Expand/collapse quick actions | Max 1 container visible at once | 
| `[Hero Media Header]` | Background extension | Edge-to-edge under top bar | Immersive visual hierarchy | Top controls remain legible over media | 

## 5. Screen-by-Screen Spec (Duplicate Per Screen)

### Screen: `[Screen Name]`

* **Goal:** `[What the user does here]`

* **Entry Points:** `[Tab bar / Push from X / Sheet from Y]`

* **Layout & Safe Area Notes:** `[ScrollView / List / Split view; edge-to-edge header? No horizontal scroll]`

* **Touch Targets:** `[Confirm every interactive control is at least 44x44 pt on iOS/iPadOS (60x60 pt on visionOS)]`

* **Primary Components:**

  * `[Component 1: SwiftUI control, SF Symbol, action]`

  * `[Component 2: SwiftUI control, Liquid Glass tier, action]`

* **Data Model / SwiftData Bindings:** `[Model types read/written, sort order, local vs. synced]`

#### Required UI States for `[Screen Name]`

| State | Visual / Copy Specification | User Action / Recovery | 
| ----- | ----- | ----- | 
| Default (Populated) | `[Main layout, sample real-world data structure]` | `[Primary tap/swipe/navigation actions]` | 
| Loading | `[System ProgressView or redacted skeleton]` | `[Cancel or wait]` | 
| Empty | `[ContentUnavailableView with SF Symbol, title, 1-line description]` | `[Primary button to create first item]` | 
| Error | `[Clear plain-language message, no raw error codes]` | `[Retry button or secondary fallback]` | 
| Offline / No Permission | `[Banner or inline notice explaining limited functionality]` | `[Link to Settings or cached view]` | 

## 6. Accessibility, Motion, and App Review Pre-Flight

* \[ \] **Hit targets:** Every button and icon control is at least **44x44 pt** ([Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons))

* \[ \] **Reduce Motion:** Checked `accessibilityReduceMotion` and replaced x/y/z movement or blur animations with cross-fades and tightened springs ([Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility))

* \[ \] **Reduce Transparency & Contrast:** Verified all Liquid Glass overlays and custom surfaces stay legible with Reduce Transparency and Differentiate without Color enabled ([Accessible appearance](https://developer.apple.com/documentation/swiftui/accessible-appearance))

* \[ \] **VoiceOver:** Added clear `.accessibilityLabel` and `.accessibilityHint` text for every icon-only button

* \[ \] **iPad & Window Sizing:** Confirmed iPhone screens adapt cleanly on iPad and resizable windows

* \[ \] **App Review Readiness:** Zero placeholder text, working URLs, fictional data in screenshots showing active app usage, and active demo account credentials ready in App Review notes if login is required ([App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/))

## 7. Xcode 27 Agent Handoff Prompt

Once Sections 1 through 6 are filled in, paste this prompt alongside your completed spec into Xcode 27's coding agent:

```
Build the SwiftUI views and SwiftData models for [Screen Name] using Xcode 27 and Swift 6.4.
Follow the attached Pre-Design Spec exactly:
- Use semantic system colors and Asset Catalog tokens (no hardcoded light-only hex colors).
- Use the exact SF Symbols listed in Section 3.
- Let standard SwiftUI bars and controls adopt Liquid Glass automatically; apply custom .glassEffect and GlassEffectContainer only where listed in Section 4.
- Implement all 5 states from Section 5 (Populated, Loading, Empty via ContentUnavailableView, Error, Offline).
- Enforce 44x44 pt minimum touch targets, Dynamic Type scaling, and accessibilityReduceMotion cross-fade fallbacks.
- Include SwiftUI #Preview blocks for Light Mode, Dark Mode, and Accessibility Large Text.

```