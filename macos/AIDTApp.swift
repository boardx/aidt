import Cocoa
import WebKit

final class AIDTAppDelegate: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKDownloadDelegate {
    private var window: NSWindow!
    private var webView: WKWebView!
    private var serverProcess: Process?
    private let serverPort: Int = 13456
    private var downloadDestinations: [ObjectIdentifier: URL] = [:]

    private var appSupportDir: URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first!
        return base.appendingPathComponent("AIDT", isDirectory: true)
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        setupMenus()
        setupWindow()
        startBackendAndLoad()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        true
    }

    func applicationWillTerminate(_ notification: Notification) {
        if let proc = serverProcess, proc.isRunning {
            proc.terminate()
            proc.waitUntilExit()
        }
    }

    private func setupMenus() {
        let mainMenu = NSMenu()

        // App menu
        let appMenuItem = NSMenuItem()
        mainMenu.addItem(appMenuItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "在浏览器中打开", action: #selector(openInBrowser), keyEquivalent: "b")
        appMenu.addItem(withTitle: "打开本机报告目录", action: #selector(openOutputFolder), keyEquivalent: "o")
        appMenu.addItem(withTitle: "重新加载界面", action: #selector(reloadPage), keyEquivalent: "r")
        appMenu.addItem(NSMenuItem.separator())
        appMenu.addItem(withTitle: "退出 AIDT", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appMenuItem.submenu = appMenu

        // Edit menu (enables Cmd+C/V/X/A/Z in WKWebView)
        let editMenuItem = NSMenuItem()
        mainMenu.addItem(editMenuItem)
        let editMenu = NSMenu(title: "编辑")
        editMenu.addItem(withTitle: "撤销", action: Selector(("undo:")), keyEquivalent: "z")
        editMenu.addItem(withTitle: "重做", action: Selector(("redo:")), keyEquivalent: "Z")
        editMenu.addItem(NSMenuItem.separator())
        editMenu.addItem(withTitle: "剪切", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        editMenu.addItem(withTitle: "拷贝", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "粘贴", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(withTitle: "全选", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editMenuItem.submenu = editMenu

        NSApp.mainMenu = mainMenu
    }

    private func setupWindow() {
        let config = WKWebViewConfiguration()
        config.preferences.javaScriptCanOpenWindowsAutomatically = true
        config.mediaTypesRequiringUserActionForPlayback = []

        webView = WKWebView(frame: .zero, configuration: config)
        webView.uiDelegate = self
        webView.navigationDelegate = self
        webView.allowsBackForwardNavigationGestures = false

        let frame = NSRect(x: 0, y: 0, width: 1280, height: 840)
        window = NSWindow(
            contentRect: frame,
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.title = "AIDT 七步工作坊 · 中国传媒大学设计思维学院"
        window.minSize = NSSize(width: 900, height: 620)
        window.center()
        window.contentView = webView
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)

        let loadingHtml = """
        <!doctype html><meta charset="utf-8">
        <body style="margin:0;height:100vh;display:grid;place-items:center;font-family:-apple-system,sans-serif;background:#f7f6f3;color:#1b1b1b">
          <div style="text-align:center">
            <h2 style="margin:0 0 8px">中国传媒大学 · 设计思维学院</h2>
            <p style="margin:0;color:#666">正在启动 AIDT 本地工作坊服务…</p>
          </div>
        </body>
        """
        webView.loadHTMLString(loadingHtml, baseURL: nil)
    }

    private func resolveNodeBinary(resourcesURL: URL) -> URL? {
        let bundled = resourcesURL.appendingPathComponent("runtime/node")
        if FileManager.default.isExecutableFile(atPath: bundled.path) {
            return bundled
        }
        let candidates = ["/opt/homebrew/bin/node", "/usr/local/bin/node", "/usr/bin/node"]
        for c in candidates where FileManager.default.isExecutableFile(atPath: c) {
            return URL(fileURLWithPath: c)
        }
        return nil
    }

    private func startBackendAndLoad() {
        guard let resURL = Bundle.main.resourceURL else { return }

        let appDir = resURL.appendingPathComponent("app", isDirectory: true)
        let rustServer = resURL.appendingPathComponent("runtime/aidt-server")
        let dataDir = appSupportDir.appendingPathComponent("Workshops", isDirectory: true)
        let outputDir = appSupportDir.appendingPathComponent("Output", isDirectory: true)
        let modelsDir = appSupportDir.appendingPathComponent("Models", isDirectory: true)
        try? FileManager.default.createDirectory(at: dataDir, withIntermediateDirectories: true)
        try? FileManager.default.createDirectory(at: outputDir, withIntermediateDirectories: true)
        try? FileManager.default.createDirectory(at: modelsDir, withIntermediateDirectories: true)

        let proc = Process()
        if FileManager.default.isExecutableFile(atPath: rustServer.path) {
            proc.executableURL = rustServer
            proc.arguments = []
        } else if let nodeURL = resolveNodeBinary(resourcesURL: resURL) {
            let serverEntry = appDir.appendingPathComponent("server/index.mjs")
            proc.executableURL = nodeURL
            proc.arguments = [serverEntry.path]
        } else {
            showError("未找到内置 Rust 服务运行时，请重新从 DMG 安装 AIDT。")
            return
        }
        proc.currentDirectoryURL = appDir
        var env = ProcessInfo.processInfo.environment
        env["AIDT_PORT"] = String(serverPort)
        env["AIDT_DATA_DIR"] = dataDir.path
        env["AIDT_OUTPUT_DIR"] = outputDir.path
        env["AIDT_MODELS_DIR"] = modelsDir.path
        let speechDir = resURL.appendingPathComponent("speech-output", isDirectory: true)
        if FileManager.default.fileExists(atPath: speechDir.path) {
            env["AIDT_SPEECH_RUNTIME"] = speechDir.path
        }
        let pdfBin = resURL.appendingPathComponent("runtime/aidt-pdf")
        if FileManager.default.fileExists(atPath: pdfBin.path) {
            env["AIDT_PDF_BIN"] = pdfBin.path
        }
        proc.environment = env
        proc.standardOutput = FileHandle.nullDevice
        proc.standardError = FileHandle.nullDevice

        do {
            try proc.run()
            serverProcess = proc
        } catch {
            showError("无法启动本地服务：\(error.localizedDescription)")
            return
        }

        waitForServerAndLoad(attempt: 0)
    }

    private func waitForServerAndLoad(attempt: Int) {
        let url = URL(string: "http://127.0.0.1:\(serverPort)/api/workshops")!
        var req = URLRequest(url: url)
        req.timeoutInterval = 1.0
        URLSession.shared.dataTask(with: req) { [weak self] _, response, _ in
            guard let self = self else { return }
            if let http = response as? HTTPURLResponse, http.statusCode == 200 {
                DispatchQueue.main.async {
                    let home = URL(string: "http://127.0.0.1:\(self.serverPort)/")!
                    self.webView.load(URLRequest(url: home))
                }
            } else if attempt < 40 {
                DispatchQueue.global().asyncAfter(deadline: .now() + 0.2) {
                    self.waitForServerAndLoad(attempt: attempt + 1)
                }
            } else {
                DispatchQueue.main.async {
                    self.showError("等待本地工作坊服务启动超时，请退出后重试。")
                }
            }
        }.resume()
    }

    private func showError(_ msg: String) {
        let alert = NSAlert()
        alert.messageText = "AIDT 启动提示"
        alert.informativeText = msg
        alert.alertStyle = .warning
        alert.runModal()
    }

    @objc private func openInBrowser() {
        if let url = URL(string: "http://127.0.0.1:\(serverPort)/") {
            NSWorkspace.shared.open(url)
        }
    }

    @objc private func openOutputFolder() {
        let out = appSupportDir.appendingPathComponent("Output", isDirectory: true)
        try? FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
        NSWorkspace.shared.open(out)
    }

    @objc private func reloadPage() {
        webView.reload()
    }

    // --- WKUIDelegate: Microphone, File Picker, JS Dialogs ---
    @available(macOS 12.0, *)
    func webView(
        _ webView: WKWebView,
        requestMediaCapturePermissionFor origin: WKSecurityOrigin,
        initiatedByFrame frame: WKFrameInfo,
        type: WKMediaCaptureType,
        decisionHandler: @escaping (WKPermissionDecision) -> Void
    ) {
        if origin.host == "127.0.0.1" || origin.host == "localhost" {
            decisionHandler(.grant)
        } else {
            decisionHandler(.deny)
        }
    }

    func webView(
        _ webView: WKWebView,
        runOpenPanelWith parameters: WKOpenPanelParameters,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping ([URL]?) -> Void
    ) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseFiles = true
        panel.canChooseDirectories = false
        panel.beginSheetModal(for: window) { resp in
            completionHandler(resp == .OK ? panel.urls : nil)
        }
    }

    func webView(
        _ webView: WKWebView,
        runJavaScriptAlertPanelWithMessage message: String,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping () -> Void
    ) {
        let alert = NSAlert()
        alert.messageText = "AIDT 提示"
        alert.informativeText = message
        alert.addButton(withTitle: "好")
        alert.beginSheetModal(for: window) { _ in completionHandler() }
    }

    func webView(
        _ webView: WKWebView,
        runJavaScriptConfirmPanelWithMessage message: String,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping (Bool) -> Void
    ) {
        let alert = NSAlert()
        alert.messageText = "AIDT 确认"
        alert.informativeText = message
        alert.addButton(withTitle: "确定")
        alert.addButton(withTitle: "取消")
        alert.beginSheetModal(for: window) { resp in
            completionHandler(resp == .alertFirstButtonReturn)
        }
    }

    func webView(
        _ webView: WKWebView,
        runJavaScriptTextInputPanelWithPrompt prompt: String,
        defaultText: String?,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping (String?) -> Void
    ) {
        let alert = NSAlert()
        alert.messageText = prompt
        let input = NSTextField(frame: NSRect(x: 0, y: 0, width: 320, height: 24))
        input.stringValue = defaultText ?? ""
        alert.accessoryView = input
        alert.addButton(withTitle: "确定")
        alert.addButton(withTitle: "取消")
        alert.beginSheetModal(for: window) { resp in
            completionHandler(resp == .alertFirstButtonReturn ? input.stringValue : nil)
        }
    }

    // --- WKNavigationDelegate & WKDownloadDelegate: Direct PDF Download to ~/Downloads ---
    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        if navigationAction.shouldPerformDownload {
            decisionHandler(.download)
            return
        }
        decisionHandler(.allow)
    }

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationResponse: WKNavigationResponse,
        decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void
    ) {
        let mime = navigationResponse.response.mimeType?.lowercased() ?? ""
        let scheme = navigationResponse.response.url?.scheme?.lowercased() ?? ""
        if !navigationResponse.canShowMIMEType || mime == "application/pdf" || scheme == "blob" {
            decisionHandler(.download)
            return
        }
        decisionHandler(.allow)
    }

    func webView(
        _ webView: WKWebView,
        navigationAction: WKNavigationAction,
        didBecome download: WKDownload
    ) {
        download.delegate = self
    }

    func webView(
        _ webView: WKWebView,
        navigationResponse: WKNavigationResponse,
        didBecome download: WKDownload
    ) {
        download.delegate = self
    }

    private func uniqueDownloadURL(for suggestedFilename: String, mimeType: String?) -> URL {
        let downloadsDir = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask).first
            ?? URL(fileURLWithPath: NSHomeDirectory()).appendingPathComponent("Downloads", isDirectory: true)
        try? FileManager.default.createDirectory(at: downloadsDir, withIntermediateDirectories: true)

        let raw = URL(fileURLWithPath: suggestedFilename.trimmingCharacters(in: .whitespacesAndNewlines)).lastPathComponent
        var cleanName = raw
            .replacingOccurrences(of: "/", with: "-")
            .replacingOccurrences(of: ":", with: "-")
            .trimmingCharacters(in: .whitespacesAndNewlines)

        if cleanName.isEmpty || cleanName == "Unknown" || cleanName == "download" {
            cleanName = "AIDT-导出.pdf"
        } else if mimeType?.lowercased() == "application/pdf" && !cleanName.lowercased().hasSuffix(".pdf") {
            cleanName += ".pdf"
        }

        var candidate = downloadsDir.appendingPathComponent(cleanName)
        if !FileManager.default.fileExists(atPath: candidate.path) {
            return candidate
        }

        let nameURL = URL(fileURLWithPath: cleanName)
        let stem = nameURL.deletingPathExtension().lastPathComponent
        let ext = nameURL.pathExtension
        var index = 1
        while FileManager.default.fileExists(atPath: candidate.path) {
            let nextName = ext.isEmpty ? "\(stem) (\(index))" : "\(stem) (\(index)).\(ext)"
            candidate = downloadsDir.appendingPathComponent(nextName)
            index += 1
        }
        return candidate
    }

    func download(
        _ download: WKDownload,
        decideDestinationUsing response: URLResponse,
        suggestedFilename: String,
        completionHandler: @escaping (URL?) -> Void
    ) {
        let destURL = uniqueDownloadURL(for: suggestedFilename, mimeType: response.mimeType)
        downloadDestinations[ObjectIdentifier(download)] = destURL
        completionHandler(destURL)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let destURL = downloadDestinations.removeValue(forKey: ObjectIdentifier(download)) else {
            return
        }
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            let alert = NSAlert()
            alert.messageText = "PDF 导出完成"
            alert.informativeText = "已保存至下载目录：\n\(destURL.lastPathComponent)"
            alert.alertStyle = .informational
            alert.addButton(withTitle: "在访达中显示")
            alert.addButton(withTitle: "完成")
            alert.beginSheetModal(for: self.window) { resp in
                if resp == .alertFirstButtonReturn {
                    NSWorkspace.shared.activateFileViewerSelecting([destURL])
                }
            }
        }
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        downloadDestinations.removeValue(forKey: ObjectIdentifier(download))
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            let alert = NSAlert()
            alert.messageText = "PDF 下载失败"
            alert.informativeText = error.localizedDescription
            alert.alertStyle = .warning
            alert.addButton(withTitle: "好")
            alert.beginSheetModal(for: self.window, completionHandler: nil)
        }
    }
}

@main
struct AIDTMain {
    static func main() {
        let app = NSApplication.shared
        let delegate = AIDTAppDelegate()
        app.delegate = delegate
        app.setActivationPolicy(.regular)
        app.run()
    }
}
