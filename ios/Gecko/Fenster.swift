import UIKit
import WebKit

/// Das eine Fenster der App. Darin läuft die Seite aus dem Ordner www, die ganz in der App liegt.
final class Fenster: UIViewController, WKNavigationDelegate {
    private let speicher: Speicher
    private lazy var bruecke = Bruecke(speicher: speicher)
    private var web: WKWebView!
    private var farbe: NSKeyValueObservation?
    private var hell = false

    init(speicher: Speicher) {
        self.speicher = speicher
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) { nil }

    override var preferredStatusBarStyle: UIStatusBarStyle { hell ? .darkContent : .lightContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        let k = WKWebViewConfiguration()
        k.setURLSchemeHandler(Dateien(speicher: speicher), forURLScheme: "gecko")
        bruecke.fenster = self
        k.userContentController.addScriptMessageHandler(bruecke, contentWorld: .page, name: "iphone")
        k.allowsInlineMediaPlayback = true

        web = WKWebView(frame: view.bounds, configuration: k)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.navigationDelegate = self
        web.allowsLinkPreview = false
        web.isOpaque = false // sonst blitzt es beim Öffnen weiß
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never // die Seite rückt selbst unter Statusleiste und Strich ein
        if #available(iOS 26.0, *) { // keine Unschärfe über dem oberen und unteren Rand
            web.scrollView.topEdgeEffect.isHidden = true
            web.scrollView.bottomEdgeEffect.isHidden = true
        }
        #if DEBUG
        if #available(iOS 16.4, *) { web.isInspectable = true }
        #endif
        view.addSubview(web)
        faerben(UIColor(named: "Start"))
        farbe = web.observe(\.themeColor) { [weak self] web, _ in
            MainActor.assumeIsolated { self?.faerben(web.themeColor) }
        }
        Ziel.fenster = self
        oeffnen()
    }

    private func oeffnen() { web.load(URLRequest(url: URL(string: "gecko://localhost/index.html")!)) }

    /// Rand und Statusleiste richten sich nach der Farbe, die die Seite gerade ganz oben zeigt
    private func faerben(_ neu: UIColor?) {
        guard let neu else { return }
        view.backgroundColor = neu
        web.underPageBackgroundColor = neu
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0
        guard neu.getRed(&r, green: &g, blue: &b, alpha: nil) else { return }
        let h = 0.299 * r + 0.587 * g + 0.114 * b > 0.55
        if h != hell { hell = h; setNeedsStatusBarAppearanceUpdate() }
    }

    /// Kurzbefehl am App-Symbol oder angetippte Mitteilung
    func springe(_ ziel: [String: String]) {
        guard let j = try? JSONSerialization.data(withJSONObject: ziel) else { return }
        web.evaluateJavaScript("IPHONE.springe(\(String(decoding: j, as: UTF8.self)))", completionHandler: nil)
    }

    /// Das Teilen-Menü mit „In Dateien sichern“, „Drucken“, AirDrop und so weiter
    func teilen(_ datei: URL, fertig: @escaping (Bool) -> Void) {
        guard presentedViewController == nil else { return fertig(false) }
        let blatt = UIActivityViewController(activityItems: [datei], applicationActivities: nil)
        var offen = true
        let ende = { (ok: Bool) in if offen { offen = false; fertig(ok) } }
        blatt.completionWithItemsHandler = { [weak blatt] art, ok, _, _ in
            if ok || art == nil { return ende(ok) }
            // Nur das gewählte Ziel abgebrochen: Das Menü bleibt meistens offen und meldet sich noch einmal
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) {
                if blatt?.presentingViewController == nil { ende(false) }
            }
        }
        if let p = blatt.popoverPresentationController {
            p.sourceView = view
            p.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 80, width: 1, height: 1)
        }
        present(blatt, animated: true, completion: nil)
    }

    // MARK: WKNavigationDelegate

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping @MainActor @Sendable (WKNavigationActionPolicy) -> Void) {
        guard let u = navigationAction.request.url else { return decisionHandler(.cancel) }
        if u.scheme == "gecko" { return decisionHandler(navigationAction.targetFrame?.isMainFrame == true ? .allow : .cancel) }
        // Links nach draußen, zum Beispiel im Bildnachweis, öffnen sich in Safari
        if u.scheme == "https" || u.scheme == "mailto" { UIApplication.shared.open(u) }
        decisionHandler(.cancel)
    }

    /// Auch beim Neuladen: Bis die Seite sich meldet, wartet ein Sprungziel
    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) { Ziel.bereit = false }

    /// iOS hat die Seite beendet, weil es den Speicher brauchte: einfach neu öffnen, alles Eingetragene ist längst gesichert
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { oeffnen() }
}

/// Wohin die App als Nächstes springen soll: { seite: "tafel" } oder { blatt: "climate" }, dazu vielleicht { art: "krone" }
@MainActor
enum Ziel {
    static weak var fenster: Fenster?
    static var bereit = false
    private static var wartet: [String: String]?

    static func oeffne(_ ziel: [String: String]) {
        if bereit, let fenster { fenster.springe(ziel) } else { wartet = ziel }
    }

    /// Kurzform aus Info.plist und Startbefehl, zum Beispiel „blatt:climate“ oder „art:krone/seite:verlauf“
    static func oeffne(_ kurz: String) {
        let teile = kurz.split(separator: "/").map { $0.split(separator: ":", maxSplits: 1).map(String.init) }
        oeffne(Dictionary(teile.filter { $0.count == 2 }.map { ($0[0], $0[1]) }, uniquingKeysWith: { $1 }))
    }

    static func abholen() -> [String: String]? {
        bereit = true
        defer { wartet = nil }
        return wartet
    }
}
