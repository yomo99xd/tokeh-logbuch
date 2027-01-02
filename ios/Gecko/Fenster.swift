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
        #if DEBUG
        lupe(k)
        #endif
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

#if DEBUG
extension Fenster {
    /// Vorübergehend, nur für die Fehlersuche: andere Stile ausprobieren und mitschreiben, was WebKit gerade zeichnet
    private func lupe(_ k: WKWebViewConfiguration) {
        let d = UserDefaults.standard
        if let stil = d.string(forKey: "stil"), let j = try? JSONSerialization.data(withJSONObject: [stil]) {
            k.userContentController.addUserScript(WKUserScript(source: "{const s=document.createElement('style');s.textContent=\(String(decoding: j, as: UTF8.self))[0];document.head.append(s)}", injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }
        if d.bool(forKey: "dicht") { web.isOpaque = true }
        if d.bool(forKey: "kanten"), #available(iOS 26.0, *) {
            web.scrollView.topEdgeEffect.isHidden = false
            web.scrollView.bottomEdgeEffect.isHidden = false
        }
        if d.bool(forKey: "platz") {
            NotificationCenter.default.addObserver(forName: UIResponder.keyboardWillChangeFrameNotification, object: nil, queue: .main) { [weak self] n in
                let bis = n.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect
                MainActor.assumeIsolated {
                    guard let self, let bis, let w = self.view.window else { return }
                    let oben = self.view.convert(bis, from: w.screen.coordinateSpace).minY
                    self.web.frame = CGRect(x: 0, y: 0, width: self.view.bounds.width, height: min(self.view.bounds.height, max(oben, 200)))
                }
            }
        }
        guard d.bool(forKey: "lupe") else { return }
        let datei = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("lupe.txt")
        let js = "(()=>{const b=document.getElementById('blatt'),q=b.getBoundingClientRect(),s=getComputedStyle(b),v=visualViewport,a=document.activeElement,f=b.querySelector('input'),e=f&&f.getBoundingClientRect();return JSON.stringify({offen:b.open,blatt:[q.x,q.y,q.width,q.height].map(Math.round),feld:e&&[e.x,e.y,e.width,e.height].map(Math.round),stil:[s.transform,s.opacity,s.visibility,s.display,s.overflowY],vv:[v.width,v.height,v.offsetTop,v.pageTop,v.scale].map(x=>Math.round(x*100)/100),innen:[innerWidth,innerHeight,scrollX,scrollY],hat:document.hasFocus(),fokus:a&&a.tagName+'#'+(a.id||a.name||''),bewegt:document.getAnimations().map(x=>(x.animationName||'waapi')+':'+x.playState+':'+(x.effect&&x.effect.target&&(x.effect.target.id||x.effect.target.className))).slice(0,12)})})()"
        Timer.scheduledTimer(withTimeInterval: 1.5, repeats: true) { [weak self] _ in
            MainActor.assumeIsolated {
                guard let self else { return }
                let baum = Self.baum(self.web.layer, 0)
                self.web.evaluateJavaScript(js) { r, f in
                    let neu = "\(r.map { "\($0)" } ?? "\(String(describing: f))")\n" + baum
                    if neu == Self.alt { return }
                    Self.alt = neu
                    let uhr = DateFormatter()
                    uhr.dateFormat = "HH:mm:ss.SSS"
                    let daten = Data(("\n######## " + uhr.string(from: Date()) + "\n" + neu).utf8)
                    if let h = try? FileHandle(forWritingTo: datei) { h.seekToEndOfFile(); h.write(daten); h.closeFile() } else { try? daten.write(to: datei) }
                }
            }
        }
    }

    private static var alt = ""

    private static func baum(_ l: CALayer, _ t: Int) -> String {
        func zahl(_ x: CGFloat) -> String { x.isFinite ? String(Int(x.rounded())) : "?" }
        let f = l.convert(l.bounds, to: nil)
        var z = String(repeating: " ", count: t) + ((l.delegate as? UIView).map { String(describing: type(of: $0)) } ?? String(describing: type(of: l)))
        if let n = l.name { z += " „\(n)“" }
        z += " \(zahl(f.minX)),\(zahl(f.minY)) \(zahl(f.width))x\(zahl(f.height))"
        if let p = l.presentation(), abs(p.position.y - l.position.y) > 1 || abs(p.opacity - l.opacity) > 0.05 { z += " zeigt(y\(zahl(p.position.y - l.position.y)) op\(p.opacity))" }
        if l.isHidden { z += " VERSTECKT" }
        if l.opacity < 1 { z += " op=\(l.opacity)" }
        if !CATransform3DIsIdentity(l.transform) { z += " t=(\(zahl(l.transform.m41)),\(zahl(l.transform.m42)) x\(l.transform.m11))" }
        if l.masksToBounds { z += " schneidet" }
        if l.cornerRadius > 0 { z += " r=\(zahl(l.cornerRadius))" }
        if l.mask != nil { z += " Maske" }
        if let c = l.contents { z += " Bild(\(String(describing: type(of: c)).prefix(18)))" }
        if let c = l.backgroundColor, c.alpha > 0 { z += " Farbe(\((c.components ?? []).map { String(format: "%.2f", $0) }.joined(separator: " ")))" }
        if let k = l.animationKeys(), !k.isEmpty { z += " bewegt\(k)" }
        return z + "\n" + (l.sublayers ?? []).map { baum($0, t + 1) }.joined()
    }
}
#endif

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
