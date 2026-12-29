package com.zotincolin.pveremote

import android.annotation.SuppressLint
import android.app.PictureInPictureParams
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.res.Configuration
import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Rect
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.print.PrintManager
import android.text.TextUtils
import android.util.Rational
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.result.ActivityResult
import androidx.activity.addCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.credentials.CredentialManager
import androidx.credentials.CreatePublicKeyCredentialRequest
import androidx.credentials.CreatePublicKeyCredentialResponse
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetPublicKeyCredentialOption
import androidx.credentials.PublicKeyCredential
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebMessageCompat

private const val ORIGIN = "https://appassets.androidplatform.net"
private const val ENTRY = "$ORIGIN/assets/www/index.html"
private const val CONTENT_POLICY = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
    "img-src 'self' data: blob:; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

class MainActivity : ComponentActivity() {
    private lateinit var web: WebView
    private lateinit var root: FrameLayout
    private lateinit var bridge: Bridge
    private var consoleProxy: JavaScriptReplyProxy? = null
    private val legacyKey = LegacySecurityKey(this)
    private var printView: WebView? = null
    private var upload: ((Uri?) -> Unit)? = null
    private val picker = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        val callback = upload
        upload = null
        callback?.invoke(uri)
    }
    private val writer = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result: ActivityResult ->
        val callback = upload
        upload = null
        callback?.invoke(if (result.resultCode == RESULT_OK) result.data?.data else null)
    }

    /** Never put printable secrets into the application's WebView or a temporary file. */
    private fun printText(title: String, text: String) {
        val manager = checkNotNull(getSystemService(PrintManager::class.java)) { "此设备不支持打印" }
        check(printView == null) { "正在准备打印" }
        val page = WebView(this)
        printView = page
        page.settings.apply {
            allowFileAccess = false
            allowContentAccess = false
            blockNetworkLoads = true
        }
        page.webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView, url: String) {
                if (printView !== view) return
                printView = null
                manager.print(title, view.createPrintDocumentAdapter(title), null)
            }
        }
        val html = "<meta charset=utf-8><h2>$title</h2><pre style='white-space:pre-wrap;overflow-wrap:anywhere'>" +
            TextUtils.htmlEncode(text) + "</pre>"
        page.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
    }

    private fun usePasskey(json: String, register: Boolean, callback: (String?) -> Unit) {
        lifecycleScope.launch {
            val response = runCatching {
                val manager = CredentialManager.create(this@MainActivity)
                if (register) {
                    val request = CreatePublicKeyCredentialRequest(requestJson = json)
                    val result = manager.createCredential(context = this@MainActivity, request = request)
                    (result as? CreatePublicKeyCredentialResponse)?.registrationResponseJson
                } else {
                    val options = GetPublicKeyCredentialOption(requestJson = json)
                    val request = GetCredentialRequest(credentialOptions = listOf(options))
                    val result = manager.getCredential(context = this@MainActivity, request = request)
                    (result.credential as? PublicKeyCredential)?.authenticationResponseJson
                }
            }.getOrNull()
            callback(response)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(false)
        val chrome = WebView.getCurrentWebViewPackage()?.versionName?.substringBefore('.')?.toIntOrNull()
        if ((chrome != null && chrome < 105) ||
            !WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            setContentView(TextView(this).apply {
                setText(R.string.update_webview)
                gravity = Gravity.CENTER
            })
            return
        }

        WindowCompat.setDecorFitsSystemWindows(window, false)
        root = FrameLayout(this)
        web = WebView(this)
        root.addView(web)
        setContentView(root)
        addOnPictureInPictureModeChangedListener { state ->
            val preview = state.isInPictureInPictureMode
            evaluate("document.documentElement.classList.toggle('android-pip',$preview);" +
                "window.dispatchEvent(new CustomEvent('console-pip',{detail:$preview}))")
        }
        var keyboard = false
        ViewCompat.setOnApplyWindowInsetsListener(root) { view, insets ->
            val safe = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            view.setPadding(safe.left, safe.top, safe.right, safe.bottom)
            val visible = insets.isVisible(WindowInsetsCompat.Type.ime())
            if (keyboard && !visible) evaluate("document.querySelector('.session-ime:focus')?.blur()")
            keyboard = visible
            WindowInsetsCompat.CONSUMED
        }
        ViewCompat.requestApplyInsets(root)

        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowContentAccess = false
            allowFileAccess = false
            setSupportMultipleWindows(false)
        }
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) = true

            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
                val uri = request.url
                if (uri.toString().startsWith("$ORIGIN/assets/www/")) {
                    loader.shouldInterceptRequest(uri)?.let { local ->
                        if (uri.toString() == ENTRY) {
                            local.responseHeaders = mapOf("Content-Security-Policy" to CONTENT_POLICY)
                        }
                        return local
                    }
                }
                return WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", emptyMap(), null)
            }
        }

        val binary = WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_ARRAY_BUFFER)
        bridge = Bridge(
            applicationContext, ::evaluate,
            openWeb = { url -> startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) },
            print = ::printText,
            setTheme = ::setPalette,
            consoleDisplay = ::setConsoleDisplay,
            consolePip = ::enterConsolePreview,
            consoleHold = { web.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS) },
            postConsoleFrame = if (binary) ::postConsoleFrame else null,
            pickFile = { callback ->
                check(upload == null) { "正在选择文件" }
                picker.launch(arrayOf("*/*"))
                upload = callback
            },
            createFile = { name, mime, callback ->
                check(upload == null) { "正在选择文件" }
                writer.launch(Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = mime
                    putExtra(Intent.EXTRA_TITLE, name)
                })
                upload = callback
            },
            securityKey = legacyKey::start,
            passkey = ::usePasskey
        )
        WebViewCompat.addWebMessageListener(web, "Native", setOf(ORIGIN)) { _, message, _, main, reply ->
            if (main) {
                if (binary) consoleProxy = reply
                when (message.type) {
                    WebMessageCompat.TYPE_ARRAY_BUFFER -> if (binary) bridge.consoleWrite(message.arrayBuffer)
                    WebMessageCompat.TYPE_STRING -> message.data?.let { bridge.receive(it) }
                    else -> Unit
                }
            }
        }
        onBackPressedDispatcher.addCallback(this) {
            web.evaluateJavascript("window.appBack?.() === true") { handled ->
                if (handled != "true") finish()
            }
        }
        web.loadUrl(ENTRY)
    }

    private fun postConsoleFrame(packet: ByteArray) {
        runOnUiThread {
            if (!isDestroyed && !isFinishing) consoleProxy?.postMessage(packet)
        }
    }

    private fun enterConsolePreview(ratio: Double): Boolean {
        if (!packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)) return false
        val width = (ratio.coerceIn(0.45, 2.35) * 1000).toInt()
        val params = PictureInPictureParams.Builder().setAspectRatio(Rational(width, 1000))
        val source = Rect()
        if (web.getGlobalVisibleRect(source)) {
            // Match the local fit view. Exclude black bars before Android scales it down.
            val fittedWidth = minOf(source.width(), source.height() * width / 1000)
            val fittedHeight = minOf(source.height(), source.width() * 1000 / width)
            source.inset((source.width() - fittedWidth) / 2, (source.height() - fittedHeight) / 2)
            params.setSourceRectHint(source)
        }
        return enterPictureInPictureMode(params.build())
    }

    private fun setConsoleDisplay(full: Boolean, landscape: Boolean, awake: Boolean): Boolean {
        root.keepScreenOn = awake && !isInPictureInPictureMode
        val controller = WindowCompat.getInsetsController(window, root)
        controller.systemBarsBehavior = if (full) {
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        } else WindowInsetsControllerCompat.BEHAVIOR_DEFAULT
        if (full) controller.hide(WindowInsetsCompat.Type.systemBars())
        else controller.show(WindowInsetsCompat.Type.systemBars())
        setConsoleOrientation(landscape)
        return packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)
    }

    private var originalOrientation: Int? = null

    private fun setConsoleOrientation(landscape: Boolean) {
        if (landscape && originalOrientation == null) {
            originalOrientation = resources.configuration.orientation
            requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        } else if (!landscape && originalOrientation != null) {
            // An unspecified request can retain the forced landscape rotation.
            // Restore the previous axis once, then hand rotation back to Android.
            val portrait = originalOrientation == Configuration.ORIENTATION_PORTRAIT
            originalOrientation = null
            requestedOrientation = if (portrait && resources.configuration.orientation != Configuration.ORIENTATION_PORTRAIT)
                ActivityInfo.SCREEN_ORIENTATION_USER_PORTRAIT else ActivityInfo.SCREEN_ORIENTATION_USER
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        if (newConfig.orientation == Configuration.ORIENTATION_PORTRAIT &&
            requestedOrientation == ActivityInfo.SCREEN_ORIENTATION_USER_PORTRAIT) {
            requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_USER
        }
    }

    private fun setPalette(dark: Boolean) {
        root.setBackgroundColor(Color.parseColor(if (dark) "#101113" else "#F4F5F6"))
        WindowCompat.getInsetsController(window, root).apply {
            isAppearanceLightStatusBars = !dark
            isAppearanceLightNavigationBars = !dark
        }
    }

    private fun evaluate(source: String) {
        runOnUiThread {
            if (!isDestroyed && !isFinishing) web.evaluateJavascript(source, null)
        }
    }

    @Deprecated("The legacy Google U2F provider uses an Activity request code")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (!legacyKey.receive(requestCode, resultCode, data)) {
            super.onActivityResult(requestCode, resultCode, data)
        }
    }

    override fun onDestroy() {
        consoleProxy = null
        upload = null
        printView?.destroy()
        printView = null
        if (::bridge.isInitialized) {
            bridge.close()
            root.removeView(web)
            web.destroy()
        }
        super.onDestroy()
    }
}
