import Foundation
import UserNotifications

enum FollowUpNotificationScheduler {
    static func schedule15MinuteReminder(companyName: String, contactName: String, startedAt: Date) async {
        let center = UNUserNotificationCenter.current()
        let settings = await center.notificationSettings()
        if settings.authorizationStatus == .notDetermined {
            _ = try? await center.requestAuthorization(options: [.alert, .sound, .badge])
        }

        let content = UNMutableNotificationContent()
        content.title = "15-Min Follow-Up Ready"
        content.body = "Tap to review and share your personalized next steps with \(contactName) (\(companyName))."
        content.sound = .default

        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: 900, repeats: false)
        let request = UNNotificationRequest(
            identifier: "hcp-followup-\(startedAt.timeIntervalSince1970)",
            content: content,
            trigger: trigger
        )
        try? await center.add(request)
    }
}
