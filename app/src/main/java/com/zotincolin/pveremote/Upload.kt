package com.zotincolin.pveremote

import android.content.ContentResolver
import android.net.Uri
import android.provider.OpenableColumns
import okhttp3.Call
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.RequestBody
import okio.BufferedSink
import org.json.JSONObject
import java.io.IOException
import java.util.UUID
import java.util.concurrent.atomic.AtomicBoolean

/** Send the same multipart fields as UploadToStorage.js. The format is the file extension. */
internal fun JSONObject.multipartUpload(sourceName: String, body: RequestBody): MultipartBody {
    val content = getString("content")
    val suffixes = when (content) {
        "iso" -> listOf(".img", ".iso")
        "vztmpl" -> listOf(".tar.gz", ".tar.xz", ".tar.zst")
        "import" -> listOf(".ova", ".qcow2", ".raw", ".vmdk")
        else -> throw IllegalArgumentException("不支持的上传类型")
    }
    var filename = optString("filename", sourceName).trim()
    val format = optString("format")
    if (format.isNotBlank()) {
        require(content == "import" && format in setOf("qcow2", "raw", "vmdk")) { "请选择磁盘格式" }
        if (!filename.endsWith(".$format", ignoreCase = true)) filename += ".$format"
    }
    require(filename.length in 1..255 && filename.none { it.isISOControl() || it in "\"/\\" }) { "文件名无效" }
    require(suffixes.any { filename.endsWith(it, ignoreCase = true) }) { "文件扩展名应为 ${suffixes.joinToString()}" }
    val builder = MultipartBody.Builder().setType(MultipartBody.FORM).addFormDataPart("content", content)
    val algorithm = optString("checksum-algorithm")
    val checksum = optString("checksum").trim()
    if (algorithm.isNotEmpty() || checksum.isNotEmpty()) {
        val length = when (algorithm) {
            "md5" -> 32
            "sha1" -> 40
            "sha224" -> 56
            "sha256" -> 64
            "sha384" -> 96
            "sha512" -> 128
            else -> throw IllegalArgumentException("请选择校验算法")
        }
        require(checksum.matches(Regex("[a-fA-F0-9]{$length}"))) { "校验值应为 $length 位十六进制字符" }
        builder.addFormDataPart("checksum-algorithm", algorithm)
        builder.addFormDataPart("checksum", checksum.lowercase())
    }
    return builder.addFormDataPart("filename", filename, body).build()
}

/** Keep document URIs native. One handle is valid only for the session that picked it. */
internal class Upload(
    val session: PveSession,
    private val uri: Uri,
    private val filename: String,
    val size: Long,
    private val mime: String
) {
    val id: String = UUID.randomUUID().toString()
    private val running = AtomicBoolean()
    @Volatile private var call: Call? = null
    @Volatile private var cancelled = false

    fun metadata(): JSONObject = JSONObject().put("uploadId", id)
        .put("filename", filename).put("size", size).put("mime", mime)

    fun cancel() {
        cancelled = true
        call?.cancel()
    }

    fun send(resolver: ContentResolver, message: JSONObject, progress: (Long) -> Unit): Any {
        check(running.compareAndSet(false, true)) { "文件正在上传" }
        try {
            val file = object : RequestBody() {
                override fun contentType() = "application/octet-stream".toMediaType()
                override fun contentLength() = size
                override fun isOneShot() = true
                override fun writeTo(sink: BufferedSink) {
                    val input = resolver.openInputStream(uri) ?: throw IOException("无法读取文件")
                    input.use {
                        val chunk = ByteArray(64 * 1024)
                        var bytes = 0L
                        var last = System.nanoTime()
                        progress(0)
                        while (bytes < size) {
                            if (cancelled) throw IOException("已取消上传")
                            val n = it.read(chunk, 0, minOf(chunk.size.toLong(), size - bytes).toInt())
                            if (n < 0) throw IOException("文件已变更")
                            sink.write(chunk, 0, n)
                            bytes += n
                            val now = System.nanoTime()
                            if (bytes == size || now - last >= 150_000_000L) {
                                progress(bytes)
                                last = now
                            }
                        }
                        if (it.read() != -1) throw IOException("文件已变更")
                    }
                }
            }
            val body = message.multipartUpload(filename, file)
            return session.upload(message.getString("path"), body) {
                call = it
                if (cancelled) it.cancel()
            }
        } catch (error: IOException) {
            if (cancelled) throw PveError("已取消上传")
            throw error
        } finally {
            call = null
            running.set(false)
        }
    }
}

internal fun ContentResolver.selectUpload(session: PveSession, uri: Uri): Upload {
    require(uri.scheme == "content") { "无效的上传文件" }
    val columns = arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE)
    val (name, size) = query(uri, columns, null, null, null)?.use { cursor ->
        check(cursor.moveToFirst()) { "无法读取文件信息" }
        val name = cursor.getString(cursor.getColumnIndexOrThrow(OpenableColumns.DISPLAY_NAME))
        val index = cursor.getColumnIndexOrThrow(OpenableColumns.SIZE)
        name to if (cursor.isNull(index)) -1L else cursor.getLong(index)
    } ?: throw IOException("无法访问文件")
    require(!name.isNullOrBlank()) { "文件名无效" }
    require(size > 0) { "文件大小未知或为空，请先保存到本地" }
    return Upload(session, uri, name, size, getType(uri) ?: "application/octet-stream")
}
