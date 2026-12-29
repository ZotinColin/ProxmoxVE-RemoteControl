package com.zotincolin.pveremote

import android.content.ContentResolver
import android.net.Uri
import android.provider.OpenableColumns
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.RequestBody
import okio.BufferedSink
import okio.source
import java.io.IOException

/** pveproxy requires a known Content-Length and the content part before the filename. */
internal fun ContentResolver.uploadBody(uri: Uri, content: String): MultipartBody {
    require(uri.scheme == "content" && content in setOf("iso", "vztmpl")) { "无效的上传文件" }
    val columns = arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE)
    val (name, size) = query(uri, columns, null, null, null)?.use { cursor ->
        check(cursor.moveToFirst()) { "无法读取文件信息" }
        val name = cursor.getString(cursor.getColumnIndexOrThrow(OpenableColumns.DISPLAY_NAME))
        val index = cursor.getColumnIndexOrThrow(OpenableColumns.SIZE)
        name to if (cursor.isNull(index)) -1L else cursor.getLong(index)
    } ?: throw IOException("无法访问文件")
    require(!name.isNullOrBlank() && name.none { it in "\r\n\"/\\" }) { "文件名无效" }
    require(size > 0) { "文件大小未知或为空，请先保存到本地" }

    val body = object : RequestBody() {
        override fun contentType() = "application/octet-stream".toMediaType()
        override fun contentLength() = size
        override fun isOneShot() = true
        override fun writeTo(sink: BufferedSink) {
            val input = openInputStream(uri) ?: throw IOException("无法读取文件")
            input.source().use { sink.writeAll(it) }
        }
    }
    return MultipartBody.Builder()
        .setType(MultipartBody.FORM)
        .addFormDataPart("content", content)
        .addFormDataPart("filename", name, body)
        .build()
}
