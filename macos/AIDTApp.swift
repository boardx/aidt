import Cocoa
import WebKit
import Speech
import AVFoundation

final class NativeSpeechController {
    private var recognizer: SFSpeechRecognizer? =
        SFSpeechRecognizer(locale: Locale(identifier: "zh-CN")) ?? SFSpeechRecognizer()
    private var activeLocaleId: String = "zh-CN"
    private let audioEngine = AVAudioEngine()
    private var engineRunning: Bool = false
    private let requestLock = NSLock()
    private var recognitionRequest: SFSpeechAudioBufferRecognitionRequest?
    private var recognitionTask: SFSpeechRecognitionTask?
    private var sessionId: Int = 0
    private var finalizeTimer: Timer?
    private var watchdogTimer: Timer?
    private var lastTranscript: String = ""
    private var isRunning: Bool = false
    private var isMuted: Bool = false
    private var lastLevelSentAt: TimeInterval = 0
    private var restartWorkItem: DispatchWorkItem?

    var onEvent: (([String: Any]) -> Void)?

    func setMuted(_ muted: Bool) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.isMuted = muted
            if muted {
                self.finalizeTimer?.invalidate()
                self.finalizeTimer = nil
                self.lastTranscript = ""
            }
        }
    }

    func start(localeIdentifier: String = "zh-CN") {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            let targetLocale = localeIdentifier.isEmpty ? "zh-CN" : localeIdentifier
            if targetLocale != self.activeLocaleId {
                self.activeLocaleId = targetLocale
                self.recognizer = SFSpeechRecognizer(locale: Locale(identifier: targetLocale)) ?? SFSpeechRecognizer()
                if self.isRunning {
                    self.startRecognitionTask()
                    return
                }
            }
            if self.isRunning {
                // Already running — ensure a live recognition task exists
                if self.recognitionTask == nil {
                    self.startRecognitionTask()
                }
                return
            }
            self.requestPermissionsAndStart()
        }
    }

    func stop() {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.isRunning = false
            self.isMuted = false
            self.sessionId += 1
            self.restartWorkItem?.cancel()
            self.restartWorkItem = nil
            self.watchdogTimer?.invalidate()
            self.watchdogTimer = nil
            self.stopRecognitionTaskOnly()
            self.stopAudioEngine()
            self.onEvent?(["type": "stopped"])
        }
    }

    private func requestPermissionsAndStart() {
        SFSpeechRecognizer.requestAuthorization { [weak self] authStatus in
            guard let self = self else { return }
            guard authStatus == .authorized else {
                DispatchQueue.main.async {
                    self.onEvent?([
                        "type": "error",
                        "message": "请在 macOS「系统设置 → 隐私与安全性 → 语音识别」中允许 AIDT 使用语音识别。"
                    ])
                }
                return
            }
            AVCaptureDevice.requestAccess(for: .audio) { granted in
                DispatchQueue.main.async {
                    guard granted else {
                        self.onEvent?([
                            "type": "error",
                            "message": "请在 macOS「系统设置 → 隐私与安全性 → 麦克风」中允许 AIDT 使用麦克风。"
                        ])
                        return
                    }
                    self.isRunning = true
                    self.isMuted = false
                    if self.startAudioEngineIfNeeded() {
                        self.startRecognitionTask()
                        self.startWatchdog()
                        self.onEvent?(["type": "started"])
                    } else {
                        self.isRunning = false
                    }
                }
            }
        }
    }

    private func startAudioEngineIfNeeded() -> Bool {
        if engineRunning && audioEngine.isRunning {
            return true
        }
        stopAudioEngine()

        let inputNode = audioEngine.inputNode
        let format = inputNode.outputFormat(forBus: 0)
        guard format.channelCount > 0 && format.sampleRate > 0 else {
            onEvent?([
                "type": "error",
                "message": "未检测到可用的麦克风输入设备，请检查系统音频输入设置。"
            ])
            return false
        }

        inputNode.installTap(onBus: 0, bufferSize: 1024, format: format) { [weak self] buffer, _ in
            guard let self = self, self.isRunning else { return }
            if let ch = buffer.floatChannelData?[0] {
                let count = Int(buffer.frameLength)
                if count > 0 {
                    var sum: Float = 0
                    for i in 0..<count {
                        let s = ch[i]
                        sum += s * s
                    }
                    let rms = sqrt(sum / Float(count))
                    let now = Date().timeIntervalSince1970
                    if now - self.lastLevelSentAt > 0.065 {
                        self.lastLevelSentAt = now
                        let level = min(1.0, Double(rms) * 8.0)
                        DispatchQueue.main.async {
                            self.onEvent?(["type": "level", "level": level])
                        }
                    }
                }
            }
            if !self.isMuted {
                self.requestLock.lock()
                let req = self.recognitionRequest
                self.requestLock.unlock()
                req?.append(buffer)
            }
        }

        audioEngine.prepare()
        do {
            try audioEngine.start()
            engineRunning = true
            return true
        } catch {
            stopAudioEngine()
            onEvent?([
                "type": "error",
                "message": "启动麦克风录音失败：\(error.localizedDescription)"
            ])
            return false
        }
    }

    private func stopAudioEngine() {
        if audioEngine.isRunning {
            audioEngine.stop()
        }
        audioEngine.inputNode.removeTap(onBus: 0)
        engineRunning = false
    }

    private func stopRecognitionTaskOnly() {
        finalizeTimer?.invalidate()
        finalizeTimer = nil
        lastTranscript = ""

        requestLock.lock()
        let oldReq = recognitionRequest
        recognitionRequest = nil
        requestLock.unlock()
        oldReq?.endAudio()

        recognitionTask?.cancel()
        recognitionTask = nil
    }

    private func startWatchdog() {
        watchdogTimer?.invalidate()
        watchdogTimer = Timer.scheduledTimer(withTimeInterval: 3.0, repeats: true) { [weak self] _ in
            guard let self = self, self.isRunning else { return }
            if !self.audioEngine.isRunning {
                _ = self.startAudioEngineIfNeeded()
            }
            if self.recognitionTask == nil {
                self.startRecognitionTask()
            }
        }
    }

    private func startRecognitionTask() {
        guard isRunning else { return }
        sessionId += 1
        let currentSession = sessionId
        stopRecognitionTaskOnly()

        guard let recognizer = recognizer, recognizer.isAvailable else {
            scheduleRestart(delay: 1.0)
            return
        }

        let request = SFSpeechAudioBufferRecognitionRequest()
        request.shouldReportPartialResults = true
        if #available(macOS 10.15, *), recognizer.supportsOnDeviceRecognition {
            request.requiresOnDeviceRecognition = true
        }
        requestLock.lock()
        self.recognitionRequest = request
        requestLock.unlock()

        recognitionTask = recognizer.recognitionTask(with: request) { [weak self] result, error in
            DispatchQueue.main.async {
                // Ignore any stale callback from a previously rotated/cancelled task!
                guard let self = self, self.isRunning, self.sessionId == currentSession else { return }

                if let result = result, !self.isMuted {
                    let text = result.bestTranscription.formattedString.trimmingCharacters(in: .whitespacesAndNewlines)
                    if !text.isEmpty && text != self.lastTranscript {
                        self.lastTranscript = text
                        self.onEvent?(["type": "interim", "text": text])
                        self.scheduleFinalizeTimer(forSession: currentSession)
                    }
                    if result.isFinal {
                        self.flushCurrentTranscriptAndRotate(forSession: currentSession)
                        return
                    }
                }

                if error != nil {
                    // Apple SFSpeechRecognizer periodically ends a task (~60s) or after silence; seamlessly rotate without stopping AVAudioEngine
                    if !self.lastTranscript.isEmpty && !self.isMuted {
                        self.flushCurrentTranscriptAndRotate(forSession: currentSession)
                    } else {
                        self.recognitionTask = nil
                        self.scheduleRestart(delay: 0.25)
                    }
                }
            }
        }
    }

    private func scheduleFinalizeTimer(forSession expectedSession: Int) {
        finalizeTimer?.invalidate()
        finalizeTimer = Timer.scheduledTimer(withTimeInterval: 1.6, repeats: false) { [weak self] _ in
            self?.flushCurrentTranscriptAndRotate(forSession: expectedSession)
        }
    }

    private func flushCurrentTranscriptAndRotate(forSession expectedSession: Int) {
        guard isRunning, sessionId == expectedSession else { return }
        finalizeTimer?.invalidate()
        finalizeTimer = nil
        let committed = lastTranscript.trimmingCharacters(in: .whitespacesAndNewlines)
        lastTranscript = ""
        if !committed.isEmpty && !isMuted {
            onEvent?(["type": "final", "text": committed])
        }
        // Immediately rotate to a fresh recognition request while keeping AVAudioEngine continuously live!
        scheduleRestart(delay: 0.12)
    }

    private func scheduleRestart(delay: TimeInterval) {
        restartWorkItem?.cancel()
        let item = DispatchWorkItem { [weak self] in
            guard let self = self, self.isRunning else { return }
            self.startRecognitionTask()
        }
        restartWorkItem = item
        DispatchQueue.main.asyncAfter(deadline: .now() + delay, execute: item)
    }
}

final class AIDTAppDelegate: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKDownloadDelegate, WKScriptMessageHandler {
    private var window: NSWindow!
    private var webView: WKWebView!
    private var serverProcess: Process?
    private let serverPort: Int = 13456
    private var downloadDestinations: [ObjectIdentifier: URL] = [:]
    private let speechController = NativeSpeechController()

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
        speechController.stop()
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
        config.userContentController.add(self, name: "aidtSpeech")

        speechController.onEvent = { [weak self] payload in
            guard let self = self,
                  let data = try? JSONSerialization.data(withJSONObject: payload),
                  let json = String(data: data, encoding: .utf8) else { return }
            DispatchQueue.main.async {
                self.webView?.evaluateJavaScript(
                    "window.__aidtNativeSpeechEvent && window.__aidtNativeSpeechEvent(\(json));",
                    completionHandler: nil
                )
            }
        }

        webView = WKWebView(frame: .zero, configuration: config)
        webView.uiDelegate = self
        webView.navigationDelegate = self
        webView.allowsBackForwardNavigationGestures = false
        webView.allowsMagnification = false
        if #available(macOS 11.0, *) {
            webView.pageZoom = 1.0
        }

        let frame = NSRect(x: 0, y: 0, width: 1280, height: 840)
        window = NSWindow(
            contentRect: frame,
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.title = "AIDT 七步工作坊 · 中国传媒大学设计思维学院"
        window.minSize = NSSize(width: 900, height: 620)
        // Zoom/maximize on the current Desktop Space instead of creating an isolated macOS Full-Screen Space,
        // so opening other apps or files never switches Spaces away from AIDT.
        window.collectionBehavior = [.fullScreenNone]
        window.hidesOnDeactivate = false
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
        let ollamaBin = resURL.appendingPathComponent("ollama-runtime/ollama")
        if FileManager.default.fileExists(atPath: ollamaBin.path) {
            env["AIDT_OLLAMA_BIN"] = ollamaBin.path
        }
        let sttDir = resURL.appendingPathComponent("stt-runtime", isDirectory: true)
        if FileManager.default.fileExists(atPath: sttDir.path) {
            env["AIDT_STT_RUNTIME"] = sttDir.path
        }
        let formaBin = resURL.appendingPathComponent("runtime/forma")
        if FileManager.default.fileExists(atPath: formaBin.path) {
            env["AIDT_FORMA_BIN"] = formaBin.path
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

    // --- WKScriptMessageHandler: Native macOS SFSpeechRecognizer Bridge ---
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "aidtSpeech",
              let dict = message.body as? [String: Any],
              let action = dict["action"] as? String else { return }
        switch action {
        case "start":
            let loc = dict["locale"] as? String ?? "zh-CN"
            speechController.start(localeIdentifier: loc)
        case "stop":
            speechController.stop()
        case "setMuted":
            let muted = dict["muted"] as? Bool ?? false
            speechController.setMuted(muted)
        default:
            break
        }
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
        DispatchQueue.main.async { [weak self] in
            guard let self = self else {
                completionHandler(nil)
                return
            }
            NSApp.activate(ignoringOtherApps: true)
            self.window.makeKeyAndOrderFront(nil)
            let panel = NSOpenPanel()
            panel.allowsMultipleSelection = parameters.allowsMultipleSelection
            panel.canChooseFiles = true
            panel.canChooseDirectories = false
            panel.resolvesAliases = true
            if self.window.attachedSheet != nil {
                let resp = panel.runModal()
                completionHandler(resp == .OK ? panel.urls : nil)
            } else {
                panel.beginSheetModal(for: self.window) { resp in
                    completionHandler(resp == .OK ? panel.urls : nil)
                }
            }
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
        // Prevent accidental Finder file drops from navigating the WebView away from the app
        if navigationAction.request.url?.scheme?.lowercased() == "file" {
            decisionHandler(.cancel)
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
