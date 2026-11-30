import CoreMotion
import Foundation
import Observation

/// Single shared CoreMotion monitor to coach users to walk slowly and pan smoothly during site walkthroughs.
@MainActor
@Observable
final class WalkthroughMotionCoach {
    static let shared = WalkthroughMotionCoach()

    private let motionManager = CMMotionManager()
    var isPanningTooFast: Bool = false
    var fastPanWarningCount: Int = 0

    private init() {}

    func startCoaching() {
        fastPanWarningCount = 0
        isPanningTooFast = false
        guard motionManager.isDeviceMotionAvailable else { return }
        motionManager.deviceMotionUpdateInterval = 0.15
        motionManager.startDeviceMotionUpdates(to: .main) { [weak self] data, _ in
            guard let self, let rate = data?.rotationRate else { return }
            let magnitude = sqrt(rate.x * rate.x + rate.y * rate.y + rate.z * rate.z)
            let tooFast = magnitude > 1.35
            if tooFast && !self.isPanningTooFast {
                self.fastPanWarningCount += 1
            }
            self.isPanningTooFast = tooFast
        }
    }

    func simulateFastPanToggle() {
        isPanningTooFast.toggle()
        if isPanningTooFast {
            fastPanWarningCount += 1
        }
    }

    func stopCoaching() {
        motionManager.stopDeviceMotionUpdates()
        isPanningTooFast = false
    }
}
