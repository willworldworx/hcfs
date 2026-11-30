// swift-tools-version: 5.9
import PackageDescription
import AppleProductTypes

let package = Package(
    name: "HeritageCP",
    platforms: [
        .iOS("17.0")
    ],
    products: [
        .iOSApplication(
            name: "Heritage CP",
            targets: ["AppModule"],
            bundleIdentifier: "com.heritagecommercialpartners.fieldcompanion",
            teamIdentifier: "",
            displayVersion: "1.0",
            bundleVersion: "1",
            accentColor: .presetColor(.blue),
            supportedDeviceFamilies: [
                .pad,
                .phone
            ],
            supportedInterfaceOrientations: [
                .portrait,
                .landscapeRight,
                .landscapeLeft,
                .portraitUpsideDown(.when(deviceFamilies: [.pad]))
            ],
            capabilities: [
                .camera(purposeString: "Record slow-walk commercial site walkthroughs to estimate onsite capture time."),
                .microphone(purposeString: "Record client voice issues and post-call debrief notes with consent."),
                .speechRecognition(purposeString: "Transcribe client voice issues and call debriefs on device.")
            ]
        )
    ],
    targets: [
        .executableTarget(
            name: "AppModule",
            path: "Sources"
        )
    ]
)
