import Foundation
import UserNotifications

/// Mitteilungen zu dem, was fällig ist. Was wann ansteht, rechnet die Seite aus (iphone.js).
/// Hier wird es nur beim iPhone angemeldet, das sie ohne Internet und ohne Server zur richtigen Zeit zeigt.
enum Erinnerungen {
    static let hoechstens = 60 // iOS merkt sich 64 je App

    static func stand(_ antwort: @escaping @MainActor @Sendable (String) -> Void) {
        UNUserNotificationCenter.current().getNotificationSettings { s in
            let t: String
            switch s.authorizationStatus {
            case .notDetermined: t = "offen"
            case .denied: t = "nein"
            default: t = "ja"
            }
            DispatchQueue.main.async { antwort(t) }
        }
    }

    static func erlauben(_ antwort: @escaping @MainActor @Sendable (Bool) -> Void) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { ok, _ in
            DispatchQueue.main.async { antwort(ok) }
        }
    }

    /// Ersetzt alles, was bisher angemeldet war
    static func planen(_ liste: [Erinnerung], _ antwort: @escaping @MainActor @Sendable (Int) -> Void) {
        let neu = liste.prefix(hoechstens)
        UNUserNotificationCenter.current().getPendingNotificationRequests { bisher in
            let mitte = UNUserNotificationCenter.current(), bleibt = Set(neu.map(\.id))
            mitte.removePendingNotificationRequests(withIdentifiers: bisher.map(\.identifier).filter { !bleibt.contains($0) })
            for e in neu {
                let inhalt = UNMutableNotificationContent()
                inhalt.title = e.titel
                inhalt.body = e.text
                inhalt.sound = .default
                inhalt.threadIdentifier = "logbuch"
                inhalt.userInfo = e.ziel
                mitte.add(UNNotificationRequest(identifier: e.id, content: inhalt,
                                                trigger: UNCalendarNotificationTrigger(dateMatching: e.wann, repeats: false)))
            }
            let zahl = neu.count
            DispatchQueue.main.async { antwort(zahl) }
        }
    }
}
