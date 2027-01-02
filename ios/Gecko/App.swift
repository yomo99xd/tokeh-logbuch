import UIKit
import UserNotifications

@main
final class App: UIResponder, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        return true
    }

    /// Eine Mitteilung wurde angetippt: das Logbuch aufschlagen, um das es ging
    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                            withCompletionHandler completionHandler: @escaping @Sendable () -> Void) {
        let ziel = response.notification.request.content.userInfo as? [String: String] ?? [:]
        DispatchQueue.main.async {
            Ziel.oeffne(ziel)
            completionHandler()
        }
    }
}

final class Szene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let szene = scene as? UIWindowScene else { return }
        let ablage = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        let speicher = Speicher(ordner: ablage.appendingPathComponent("Logbuch", isDirectory: true))
        try? speicher.anlegen()

        if let kurz = connectionOptions.shortcutItem?.type ?? UserDefaults.standard.string(forKey: "ziel") { Ziel.oeffne(kurz) }
        let fenster = UIWindow(windowScene: szene)
        fenster.rootViewController = Fenster(speicher: speicher)
        fenster.makeKeyAndVisible()
        window = fenster
    }

    func windowScene(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem,
                     completionHandler: @escaping (Bool) -> Void) {
        Ziel.oeffne(shortcutItem.type)
        completionHandler(true)
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        UNUserNotificationCenter.current().removeAllDeliveredNotifications() // in der App steht es ja
    }
}
