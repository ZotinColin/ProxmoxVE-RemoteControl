package com.zotincolin.pveremote

import android.content.ContentResolver
import android.net.Uri
import org.json.JSONObject
import java.io.OutputStream

internal fun ContentResolver.readDocument(uri: Uri, limit: Int): String {
    require(limit in 1..1_048_576) { "文件大小限制无效" }
    val bytes = ByteArray(limit + 1)
    val count = openInputStream(uri)?.use { input ->
        var size = 0
        while (size < bytes.size) {
            val n = input.read(bytes, size, bytes.size - size)
            if (n < 0) break
            size += n
        }
        size
    } ?: throw PveError("无法打开文件")
    require(count <= limit) { "文件不能超过 $limit 字节" }
    val text = bytes.decodeToString(0, count, throwOnInvalidSequence = true).removePrefix("\uFEFF")
    require('\u0000' !in text) { "请选择 UTF-8 文本文件" }
    return text
}

internal fun ContentResolver.output(uri: Uri): OutputStream =
    openOutputStream(uri, "wt") ?: throw PveError("无法写入所选文件")

internal fun JSONObject.fileName(): String =
    getString("filename").replace(Regex("""[/\\\p{Cntrl}]"""), "_").trim('.',' ').take(180).ifEmpty { "download" }
