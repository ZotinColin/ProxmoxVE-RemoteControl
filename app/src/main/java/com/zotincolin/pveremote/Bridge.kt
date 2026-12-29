package com.zotincolin.pveremote

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.net.Uri
import android.os.PersistableBundle
import okhttp3.HttpUrl.Companion.toHttpUrl
import org.json.JSONArray
import org.json.JSONObject
import java.io.Closeable
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import javax.net.ssl.SSLException
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

internal class Bridge(
    context: Context,
    private val evaluate: (String) -> Unit,
    private val openWeb: (String) -> Unit,
    private val print: (String, String) -> Unit,
    private val setTheme: (Boolean) -> Unit,
    private val consoleDisplay: (Boolean, Boolean, Boolean) -> Boolean,
    private val consolePip: (Double) -> Boolean,
    private val consoleHold: () -> Boolean,
    postConsoleFrame: ((ByteArray) -> Unit)?,
    private val pickFile: ((Uri?) -> Unit) -> Unit,
    private val createFile: (String, String, (Uri?) -> Unit) -> Unit,
    private val securityKey: (okhttp3.HttpUrl, JSONObject, (JSONObject?) -> Unit) -> Unit,
    private val passkey: (String, Boolean, (String?) -> Unit) -> Unit
) : Closeable {
    private val vault = Vault(context)
    private val resolver = context.contentResolver
    private val clipboard = context.getSystemService(ClipboardManager::class.java)
    private val auth = Executors.newSingleThreadScheduledExecutor()
    private var renewal: ScheduledFuture<*>? = null
    private val failures = AtomicInteger()
    @Volatile private var openId: OpenId? = null
    private val network = Executors.newFixedThreadPool(5)
    private val uploads = ConcurrentHashMap<String, Upload>()
    private val sockets = ConsoleSockets(postConsoleFrame) { id, event, data ->
        evaluate("window.nativeSocket?.($id,'$event',${JSONObject.quote(data)})")
    }
    @Volatile private var current: PveSession? = null
    @Volatile private var disposed = false

    private fun session() = current ?: throw PveError("请先登录", 401)

    fun consoleWrite(packet: ByteArray) {
        if (!disposed && current != null) sockets.write(packet)
    }

    private fun login(message: JSONObject): JSONObject {
        val profile = Profile.parse(message.getJSONObject("profile"))
        val secret = if (message.has("realm")) "" else message.optString("secret").ifEmpty { vault.secret(profile) }
        val candidate = PveSession(profile)
        try {
            when {
                message.optBoolean("resume") -> {
                    val ticket = vault.savedTicket(profile) ?: throw PveError("会话已失效，请重新登录")
                    candidate.accept(ticket)
                    candidate.renew()
                }
                message.has("realm") -> OpenId().use { oidc ->
                    openId = oidc
                    try { oidc.authorize(candidate, message.getString("realm"), openWeb) }
                    finally { openId = null }
                }
                else -> candidate.login(secret, message.optString("otp"), message.optString("challenge"),
                    message.optString("factor", "totp"))
            }
            synchronized(this) {
                check(!disposed)
                logout()
                vault.save(candidate.profile, secret, candidate.snapshot())
                current = candidate
                failures.set(0)
                if (!profile.token) {
                    renewal = auth.scheduleWithFixedDelay({ renew(candidate) }, 15, 15, TimeUnit.MINUTES)
                }
            }
            return candidate.profile.json()
        } catch (error: Exception) {
            candidate.close()
            if (message.optBoolean("resume") && error is PveError && error.status == 401) {
                vault.updateTicket(profile, null)
            }
            throw error
        }
    }

    private fun renew(active: PveSession) {
        if (current !== active) return
        try {
            active.renew()
            if (current === active) vault.updateTicket(active.profile, active.snapshot())
        } catch (error: Exception) {
            if (error is PveError && error.status == 401) expired(active)
        }
    }

    private fun expired(active: PveSession) {
        if (current === active && !disposed) evaluate("window.dispatchEvent(new Event('pve-expired'))")
    }

    @Synchronized
    private fun logout(clearTicket: Boolean = true) {
        renewal?.cancel(false)
        sockets.close()
        uploads.values.forEach { it.cancel() }
        uploads.clear()
        val previous = current
        current = null
        previous?.close()
        if (clearTicket && previous != null) vault.updateTicket(previous.profile, null)
    }

    private fun upload(id: Int, op: String, message: JSONObject) {
        val active = session()
        if (message.has("uploadId")) {
            val key = message.getString("uploadId")
            val upload = uploads[key] ?: throw PveError("请重新选择文件")
            check(upload.session === active) { "登录状态已变更，请重新选择文件" }
            network.execute {
                respond(id) {
                    upload.send(resolver, message) { bytes ->
                        if (current === active && uploads[key] === upload) {
                            val detail = JSONObject().put("uploadId", key).put("bytes", bytes).put("size", upload.size)
                            evaluate("window.dispatchEvent(new CustomEvent('pve-upload',{detail:$detail}))")
                        }
                    }.also { uploads.remove(key) }
                }
            }
            return
        }
        pickFile { uri ->
            if (!disposed) network.execute {
                respond(id) {
                    if (uri == null) throw PveError("已取消上传")
                    val file = resolver.selectUpload(active, uri)
                    synchronized(this) {
                        check(current === active) { "登录状态已变更，请重新选择文件" }
                        if (op == "pickUpload") uploads[file.id] = file
                    }
                    if (op == "pickUpload") file.metadata() else file.send(resolver, message) {}
                }
            }
        }
    }

    private fun document(id: Int, op: String, message: JSONObject) {
        val active = session()
        val complete: (Uri?) -> Unit = { uri ->
            if (!disposed) network.execute {
                respond(id) {
                    if (uri == null) throw PveError("已取消文件选择")
                    require(uri.scheme == "content") { "文件地址无效" }
                    check(current === active) { "登录状态已变更，请重新选择文件" }
                    when (op) {
                        "readText" -> resolver.readDocument(uri, message.optInt("limit", 65536))
                        "saveText" -> {
                            resolver.output(uri).bufferedWriter(Charsets.UTF_8).use { it.write(message.getString("text")) }
                            true
                        }
                        else -> {
                            active.download(message.getString("path"), message.optJSONObject("params") ?: JSONObject()) {
                                resolver.output(uri)
                            }
                            true
                        }
                    }
                }
            }
        }
        if (op == "readText") pickFile(complete)
        else createFile(message.fileName(), if (op == "saveText") message.optString("mime", "text/plain")
            else "application/octet-stream", complete)
    }

    /** Pin each request to the session that was active when the UI issued it. */
    fun receive(raw: String) {
        val message = JSONObject(raw)
        val id = message.getInt("id")
        val op = message.getString("op")
        try {
            when (op) {
                "cancelOpenId" -> respond(id) { openId?.close(); true }
                "saveText", "readText", "download" -> document(id, op, message)
                "securityKey" -> {
                    val origin = Profile.parse(message.getJSONObject("profile")).url
                    securityKey(origin, message.getJSONObject("request")) { result ->
                        respond(id) {
                            result ?: throw PveError("U2F 验证未完成，请检查安全密钥、服务端来源和 Google Play 服务")
                        }
                    }
                }
                "passkey", "registerPasskey" -> {
                    val register = op == "registerPasskey"
                    val active = if (register) session() else null
                    val key = message.getJSONObject("publicKey")
                    val host = active?.profile?.url?.host ?: Profile.parse(message.getJSONObject("profile")).url.host
                    val relyingParty = if (register) key.getJSONObject("rp") else key
                    val field = if (register) "id" else "rpId"
                    val rpId = relyingParty.optString(field, host)
                    require(rpId.equals(host, true) && !rpId.contains(':')) { "凭据域与服务器地址不符" }
                    relyingParty.put(field, host)
                    passkey(key.toString(), register) { value ->
                        respond(id) {
                            check(current === active) { "登录状态已变更，请重试" }
                            if (value == null) throw PveError("验证未完成，请确认此域名已关联应用并支持 Android 凭据")
                            if (register) JSONObject(value)
                            else JSONObject(value).put("challenge", key.getString("challenge"))
                        }
                    }
                }
                "profiles", "discover", "login", "logout", "clearUser", "delete" -> auth.execute {
                    respond(id) {
                        when (op) {
                            "profiles" -> vault.profiles()
                            "clearUser" -> vault.clearUser(message.getString("profileId"))
                            "discover" -> PveSession(Profile.parse(message.getJSONObject("profile"))).use { it.discovery() }
                            "login" -> login(message)
                            "logout" -> logout()
                            else -> {
                                val key = message.getString("profileId")
                                if (current?.profile?.id == key) logout()
                                vault.delete(key)
                            }
                        }
                    }
                }
                "request" -> {
                    val active = session()
                    network.execute {
                        respond(id) {
                            try {
                                active.request(message.getString("method"), message.getString("path"),
                                    message.optJSONObject("params") ?: JSONObject()).also {
                                    if (current === active) failures.set(0)
                                }
                            } catch (error: PveError) {
                                if (error.status == 401 && current === active && failures.incrementAndGet() == 6) {
                                    expired(active)
                                }
                                throw error
                            }
                        }
                    }
                }
                "pickUpload", "upload" -> upload(id, op, message)
                "cancelUpload" -> respond(id) { uploads.remove(message.getString("uploadId"))?.cancel(); true }
                "wsOpen", "wsSend", "wsClose" -> respond(id) { sockets.handle(session(), message) }
                "theme" -> respond(id) { setTheme(message.getBoolean("dark")) }
                "consoleHold" -> respond(id) { consoleHold() }
                "consoleDisplay" -> respond(id) {
                    consoleDisplay(message.getBoolean("full"), message.getBoolean("landscape"), message.getBoolean("awake"))
                }
                "consolePip" -> respond(id) { consolePip(message.getDouble("ratio")) }
                "copyConsoleText" -> respond(id) {
                    val text = message.getString("text")
                    require(text.length <= 262144) { "内容较长，请选择一部分复制或导出文本" }
                    val manager = clipboard ?: error("系统剪贴板不可用")
                    val data = ClipData.newPlainText("PVE Remote", text)
                    data.description.extras = PersistableBundle().apply {
                        putBoolean("android.content.extra.IS_SENSITIVE", true)
                    }
                    manager.setPrimaryClip(data)
                }
                "pasteText" -> respond(id) {
                    val clip = clipboard?.primaryClip
                    val text = clip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.text?.toString()
                    require(!text.isNullOrEmpty()) { "剪贴板中没有文本" }
                    require(text.length <= 65536) { "文本较长，请分段粘贴" }
                    text
                }
                "docs" -> respond(id) { openWeb(session().profile.url.newBuilder().encodedPath("/pve-docs/index.html").build().toString()) }
                "openWeb" -> respond(id) { openWeb(session().profile.url.toString()) }
                "openExternal" -> respond(id) {
                    val url = message.getString("url").toHttpUrl()
                    require(url.isHttps && url.username.isEmpty() && url.password.isEmpty() && url.port == 443 &&
                        listOf("proxmox.com", "proxmox.org").any { url.host == it || url.host.endsWith(".$it") }
                    ) { "仅支持 Proxmox 官方 HTTPS 链接" }
                    openWeb(url.toString())
                }
                "printRecovery", "printKey" -> respond(id) {
                    session()
                    val text = message.getString("text")
                    require(text.isNotBlank() && text.length <= 65536) { "打印内容无效" }
                    print(if (op == "printKey") "PBS Key" else "PVE Recovery Codes", text)
                }
                else -> error("不支持的操作")
            }
        } catch (error: Exception) {
            reject(id, error)
        }
    }

    private fun respond(id: Int, action: () -> Any) {
        if (disposed) return
        try {
            val result = action()
            val data = if (result == Unit) JSONObject.NULL else result
            val payload = JSONArray().put(data).toString()
            evaluate("window.nativeReply?.($id,JSON.parse(${JSONObject.quote(payload)})[0])")
        } catch (error: Exception) {
            reject(id, error)
        }
    }

    private fun reject(id: Int, error: Exception) {
        val message = when (error) {
            is java.net.BindException -> "OpenID 本机回调端口 47419 不可用"
            is java.nio.charset.CharacterCodingException -> "请选择 UTF-8 文本文件"
            is SocketTimeoutException -> "请求超时，请检查网络和节点任务"
            is UnknownHostException -> "无法解析主机名"
            is SSLException -> "TLS 握手失败，请检查服务器证书"
            is IllegalArgumentException, is IllegalStateException, is PveError -> error.message
            is java.io.IOException -> "无法连接服务器，请检查地址和网络"
            else -> "操作失败，请检查连接或重新登录"
        }
        val failure = JSONObject().put("message", message ?: "操作失败")
        if (error.temporaryReadFailure()) failure.put("retryable", true)
        if (error is PveError) {
            failure.put("status", error.status)
            failure.put("fingerprint", error.fingerprint)
            failure.put("challenge", error.challenge)
        }
        evaluate("window.nativeReply?.($id,null,$failure)")
    }

    @Synchronized
    override fun close() {
        disposed = true
        auth.shutdownNow()
        network.shutdownNow()
        openId?.close()
        logout(clearTicket = false)
    }
}
