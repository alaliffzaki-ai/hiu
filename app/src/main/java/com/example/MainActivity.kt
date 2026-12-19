package com.example

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.util.Base64
import android.util.Log
import android.view.ViewGroup
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.MimeTypeMap
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.ui.theme.MyApplicationTheme
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileOutputStream
import java.io.InputStream
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

private const val TAG = "ConcertStageMain"
private const val APP_HOST = "appassets.androidplatform.net"
private const val START_URL = "https://$APP_HOST/assets/concert/index.html"

class MainActivity : ComponentActivity() {

    private val aiViewModel: AiDirectorViewModel by viewModels()
    private var webView: WebView? = null

    private var showAiSheet by mutableStateOf(false)
    private var stageContextJson by mutableStateOf("{}")

    // Zero-permission SAF URIs exposed safely over /user-media/<id>
    private val mediaUris = ConcurrentHashMap<String, Uri>()
    private val saveTempFiles = ConcurrentHashMap<String, File>()
    private var pendingSaveFile: File? = null
    private var pendingSaveMime: String = "application/octet-stream"

    private val pickAudioLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            grantSafeRead(uri)
            val id = registerMediaUri(uri)
            val name = getDisplayName(uri) ?: "audio.mp3"
            val url = "https://$APP_HOST/user-media/$id"
            evalJs("window.__onNativeAudioPicked && window.__onNativeAudioPicked(${JSONObject.quote(url)}, ${JSONObject.quote(name)});")
        }
    }

    private val pickLedMediaLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            grantSafeRead(uri)
            val id = registerMediaUri(uri)
            val mime = contentResolver.getType(uri) ?: "image/png"
            val url = "https://$APP_HOST/user-media/$id"
            evalJs("window.__onNativeLedMediaPicked && window.__onNativeLedMediaPicked(${JSONObject.quote(url)}, ${JSONObject.quote(mime)});")
        }
    }

    private val pickJsonLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            try {
                val text = contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }.orEmpty()
                evalJs("window.__onNativeJsonImported && window.__onNativeJsonImported(${JSONObject.quote(text)});")
            } catch (e: Exception) {
                Log.e(TAG, "JSON import failed", e)
            }
        }
    }

    private val createDocumentLauncher = registerForActivityResult(
        ActivityResultContracts.CreateDocument("*/*")
    ) { destUri ->
        val srcFile = pendingSaveFile
        pendingSaveFile = null
        if (destUri != null && srcFile != null && srcFile.exists()) {
            try {
                contentResolver.openOutputStream(destUri)?.use { out ->
                    srcFile.inputStream().use { inp -> inp.copyTo(out) }
                }
                srcFile.delete()
                evalJs("window.__onNativeSaveResult && window.__onNativeSaveResult(true, 'Disimpan ke peranti!');")
            } catch (e: Exception) {
                Log.e(TAG, "Save export failed", e)
                evalJs("window.__onNativeSaveResult && window.__onNativeSaveResult(false, 'Gagal menyimpan fail.');")
            }
        } else {
            srcFile?.delete()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // STEP 1: Configure Firebase App Check with launch intent BEFORE Compose UI or ViewModels
        configureAppCheck(this, intent)

        enableEdgeToEdge()
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (showAiSheet) {
                    showAiSheet = false
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        setContent {
            MyApplicationTheme(darkTheme = true, dynamicColor = false) {
                val aiState by aiViewModel.uiState.collectAsStateWithLifecycle()

                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color(0xFF070A12))
                ) {
                    AndroidView(
                        modifier = Modifier.fillMaxSize(),
                        factory = { ctx ->
                            createConcertWebView(ctx).also { wv ->
                                webView = wv
                                wv.postDelayed({
                                    if (!isFinishing && !isDestroyed) {
                                        wv.loadUrl(START_URL)
                                    }
                                }, 220L)
                            }
                        }
                    )

                    if (showAiSheet) {
                        AiDirectorSheet(
                            uiState = aiState,
                            stageContextJson = stageContextJson,
                            onAsk = { q, ctxJson -> aiViewModel.askDirector(q, ctxJson) },
                            onApplyPreset = { cmdJson ->
                                evalJs("window.__applyAiPresetJson && window.__applyAiPresetJson(${JSONObject.quote(cmdJson)});")
                                showAiSheet = false
                            },
                            onDismiss = { showAiSheet = false }
                        )
                    }
                }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        webView?.onResume()
        webView?.resumeTimers()
    }

    override fun onPause() {
        webView?.onPause()
        webView?.pauseTimers()
        super.onPause()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun createConcertWebView(ctx: android.content.Context): WebView {
        return WebView(ctx).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
            setLayerType(android.view.View.LAYER_TYPE_HARDWARE, null)
            setBackgroundColor(android.graphics.Color.parseColor("#070A12"))
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                mediaPlaybackRequiresUserGesture = false
                allowFileAccess = false
                allowContentAccess = true
                cacheMode = WebSettings.LOAD_DEFAULT
                useWideViewPort = true
                loadWithOverviewMode = true
                mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            }
            addJavascriptInterface(ConcertStageBridge(), "AndroidBridge")
            webChromeClient = object : WebChromeClient() {
                override fun onConsoleMessage(msg: ConsoleMessage): Boolean {
                    Log.d("ConcertWeb", "${msg.message()} [${msg.sourceId()}:${msg.lineNumber()}]")
                    return true
                }
            }
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    val uri = request.url ?: return null
                    if (uri.host != APP_HOST) return null
                    val path = uri.path ?: return null
                    return when {
                        path.startsWith("/assets/") -> serveAsset(path.removePrefix("/assets/"))
                        path.startsWith("/user-media/") -> serveUserMedia(path.removePrefix("/user-media/"), request.requestHeaders)
                        else -> null
                    }
                }
            }
        }
    }

    private fun serveAsset(assetPath: String): WebResourceResponse {
        return try {
            val clean = assetPath.trimStart('/')
            val mime = when {
                clean.endsWith(".html", true) -> "text/html"
                clean.endsWith(".js", true) || clean.endsWith(".mjs", true) -> "text/javascript"
                clean.endsWith(".css", true) -> "text/css"
                clean.endsWith(".json", true) -> "application/json"
                clean.endsWith(".svg", true) -> "image/svg+xml"
                clean.endsWith(".png", true) -> "image/png"
                clean.endsWith(".jpg", true) || clean.endsWith(".jpeg", true) -> "image/jpeg"
                else -> MimeTypeMap.getSingleton()
                    .getMimeTypeFromExtension(clean.substringAfterLast('.', "")) ?: "application/octet-stream"
            }
            val stream = assets.open(clean)
            WebResourceResponse(
                mime,
                "UTF-8",
                200,
                "OK",
                mapOf("Access-Control-Allow-Origin" to "*"),
                stream
            )
        } catch (e: Exception) {
            Log.e(TAG, "Missing asset: $assetPath", e)
            WebResourceResponse(
                "text/plain",
                "UTF-8",
                404,
                "Not Found",
                emptyMap(),
                ByteArrayInputStream("Not found".toByteArray())
            )
        }
    }

    private fun serveUserMedia(id: String, headers: Map<String, String>?): WebResourceResponse {
        val uri = mediaUris[id] ?: return WebResourceResponse(
            "text/plain", "UTF-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0))
        )
        return try {
            val mime = contentResolver.getType(uri) ?: "application/octet-stream"
            val pfd = contentResolver.openFileDescriptor(uri, "r")
            val totalLen = pfd?.statSize ?: -1L
            pfd?.close()

            val rangeHeader = headers?.entries?.firstOrNull { it.key.equals("Range", true) }?.value
            val respHeaders = mutableMapOf(
                "Accept-Ranges" to "bytes",
                "Access-Control-Allow-Origin" to "*"
            )

            if (rangeHeader != null && totalLen > 0 && rangeHeader.startsWith("bytes=")) {
                val range = rangeHeader.removePrefix("bytes=").split("-")
                val start = range.getOrNull(0)?.toLongOrNull() ?: 0L
                val end = range.getOrNull(1)?.toLongOrNull() ?: (totalLen - 1)
                val safeEnd = end.coerceAtMost(totalLen - 1).coerceAtLeast(start)
                val len = safeEnd - start + 1
                val raw = contentResolver.openInputStream(uri)
                    ?: return WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))
                skipFully(raw, start)
                respHeaders["Content-Range"] = "bytes $start-$safeEnd/$totalLen"
                respHeaders["Content-Length"] = len.toString()
                WebResourceResponse(mime, null, 206, "Partial Content", respHeaders, raw)
            } else {
                if (totalLen > 0) respHeaders["Content-Length"] = totalLen.toString()
                val raw = contentResolver.openInputStream(uri)
                    ?: return WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", emptyMap(), ByteArrayInputStream(ByteArray(0)))
                WebResourceResponse(mime, null, 200, "OK", respHeaders, raw)
            }
        } catch (e: Exception) {
            Log.e(TAG, "Error streaming user media $id", e)
            WebResourceResponse("text/plain", "UTF-8", 500, "Error", emptyMap(), ByteArrayInputStream(ByteArray(0)))
        }
    }

    private fun skipFully(stream: InputStream, bytesToSkip: Long) {
        var remaining = bytesToSkip
        val buf = ByteArray(8192)
        while (remaining > 0) {
            val skipped = stream.skip(remaining)
            if (skipped > 0) {
                remaining -= skipped
            } else {
                val read = stream.read(buf, 0, minOf(buf.size.toLong(), remaining).toInt())
                if (read <= 0) break
                remaining -= read
            }
        }
    }

    private fun registerMediaUri(uri: Uri): String {
        val id = UUID.randomUUID().toString()
        mediaUris[id] = uri
        return id
    }

    private fun grantSafeRead(uri: Uri) {
        try {
            contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
        } catch (_: Exception) {
            // Some pickers provide temporary read grants only
        }
    }

    private fun getDisplayName(uri: Uri): String? {
        return try {
            contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) c.getString(0) else null
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun evalJs(script: String) {
        runOnUiThread {
            webView?.evaluateJavascript(script, null)
        }
    }

    override fun onDestroy() {
        webView?.apply {
            stopLoading()
            destroy()
        }
        webView = null
        saveTempFiles.values.forEach { it.delete() }
        saveTempFiles.clear()
        super.onDestroy()
    }

    inner class ConcertStageBridge {
        @JavascriptInterface
        fun openAiDirector(contextJson: String) {
            runOnUiThread {
                stageContextJson = contextJson
                showAiSheet = true
            }
        }

        @JavascriptInterface
        fun pickAudioFile() {
            runOnUiThread { pickAudioLauncher.launch(arrayOf("audio/*")) }
        }

        @JavascriptInterface
        fun pickLedMedia() {
            runOnUiThread { pickLedMediaLauncher.launch(arrayOf("image/*", "video/*")) }
        }

        @JavascriptInterface
        fun pickJsonFile() {
            runOnUiThread { pickJsonLauncher.launch(arrayOf("application/json", "*/*")) }
        }

        @JavascriptInterface
        fun saveTextFile(fileName: String, mimeType: String, content: String) {
            try {
                val f = File(cacheDir, fileName.ifBlank { "concert_stage.json" })
                f.writeText(content)
                runOnUiThread {
                    pendingSaveFile = f
                    pendingSaveMime = mimeType
                    createDocumentLauncher.launch(f.name)
                }
            } catch (e: Exception) {
                Log.e(TAG, "saveTextFile error", e)
            }
        }

        @JavascriptInterface
        fun beginSave(fileName: String, mimeType: String): String {
            val id = UUID.randomUUID().toString()
            val f = File(cacheDir, "export_${id}_${fileName.replace(Regex("[^a-zA-Z0-9._-]"), "_")}")
            f.createNewFile()
            saveTempFiles[id] = f
            pendingSaveMime = mimeType
            return id
        }

        @JavascriptInterface
        fun appendSaveChunk(saveId: String, base64Chunk: String) {
            val f = saveTempFiles[saveId] ?: return
            try {
                val bytes = Base64.decode(base64Chunk, Base64.DEFAULT)
                FileOutputStream(f, true).use { it.write(bytes) }
            } catch (e: Exception) {
                Log.e(TAG, "appendSaveChunk error", e)
            }
        }

        @JavascriptInterface
        fun finishSave(saveId: String) {
            val f = saveTempFiles.remove(saveId) ?: return
            runOnUiThread {
                pendingSaveFile = f
                createDocumentLauncher.launch(f.name.substringAfter("${saveId}_", f.name))
            }
        }
    }
}
