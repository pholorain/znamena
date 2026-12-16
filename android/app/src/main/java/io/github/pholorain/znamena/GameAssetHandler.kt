package io.github.pholorain.znamena

import android.content.Context
import android.webkit.WebResourceResponse
import androidx.webkit.WebViewAssetLoader
import java.net.URLConnection

/**
 * Serves the exported game from the APK assets folder and forces MIME types
 * WebView needs for scripts, styles, and fonts.
 */
class GameAssetHandler(context: Context) : WebViewAssetLoader.PathHandler {
    private val assets = WebViewAssetLoader.AssetsPathHandler(context)

    override fun handle(path: String): WebResourceResponse? {
        val normalized = normalize(path)
        val response = assets.handle(normalized) ?: return null
        val data = response.data ?: return null
        val mime = mimeFor(normalized)
        val headers = linkedMapOf(
            "Content-Type" to contentType(mime),
            "Cache-Control" to "no-cache",
            "Access-Control-Allow-Origin" to "*",
        )
        return WebResourceResponse(mime, charsetFor(mime), 200, "OK", headers, data)
    }

    private fun normalize(path: String): String {
        var clean = path.substringBefore('?').substringBefore('#').trim().trimStart('/')
        if (clean.isEmpty() || clean.endsWith("/")) clean += "index.html"
        return clean
    }

    private fun mimeFor(path: String): String {
        return when (path.substringAfterLast('.', "").lowercase()) {
            "html", "htm" -> "text/html"
            "js", "mjs" -> "text/javascript"
            "css" -> "text/css"
            "json", "map" -> "application/json"
            "txt" -> "text/plain"
            "svg" -> "image/svg+xml"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "webp" -> "image/webp"
            "gif" -> "image/gif"
            "ico" -> "image/x-icon"
            "woff" -> "font/woff"
            "woff2" -> "font/woff2"
            "ttf" -> "font/ttf"
            "otf" -> "font/otf"
            "wasm" -> "application/wasm"
            "xml" -> "application/xml"
            else -> URLConnection.guessContentTypeFromName(path) ?: "application/octet-stream"
        }
    }

    private fun charsetFor(mime: String): String? {
        return if (
            mime.startsWith("text/") ||
            mime == "application/json" ||
            mime == "application/javascript" ||
            mime == "text/javascript" ||
            mime == "image/svg+xml" ||
            mime == "application/xml"
        ) {
            "utf-8"
        } else {
            null
        }
    }

    private fun contentType(mime: String): String {
        val charset = charsetFor(mime)
        return if (charset == null) mime else "$mime; charset=$charset"
    }
}
