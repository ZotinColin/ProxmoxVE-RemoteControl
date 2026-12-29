package com.zotincolin.pveremote

import okhttp3.Call
import okhttp3.ConnectionPool
import okhttp3.FormBody
import okhttp3.HttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.io.Closeable
import java.io.IOException
import java.io.OutputStream
import java.util.Base64
import java.net.URLEncoder
import java.util.concurrent.TimeUnit
import javax.net.ssl.SSLException
import kotlin.random.Random

internal class PveError(
    message: String,
    val status: Int? = null,
    val fingerprint: String? = null,
    val challenge: String? = null,
    val deferRetry: Boolean = false
) : Exception(message)

internal fun Exception.temporaryReadFailure() = when (this) {
    is PveError -> status == 408 || status == 502 || status == 503 || status == 504
    is SSLException -> false
    is IOException -> true
    else -> false
}

private fun form(params: JSONObject, add: (String, String) -> Unit) {
    fun field(key: String, item: Any) {
        val value = when (item) {
            true -> "1"
            false -> "0"
            else -> item.toString()
        }
        add(key, value)
    }
    params.keys().forEach { key ->
        val item = params.get(key)
        if (item is JSONArray) {
            for (i in 0 until item.length()) if (!item.isNull(i)) field(key, item.get(i))
        } else if (!params.isNull(key)) {
            field(key, item)
        }
    }
}

/** Paths arrive with each segment already escaped. Query and form values arrive unescaped. */
internal fun HttpUrl.api(path: String, query: JSONObject? = null): HttpUrl {
    require(path.startsWith('/') && !path.startsWith("//") && path.none { it in "?#\\\r\n" })
    val builder = newBuilder().addPathSegments("api2/json")
    path.drop(1).split('/').forEach { part ->
        val name = part.replace("%2e", ".", ignoreCase = true)
        require(name != "." && name != "..") { "无效接口路径" }
        builder.addEncodedPathSegment(part)
    }
    if (query != null) form(query) { key, value -> builder.addQueryParameter(key, value) }
    return builder.build()
}

/** The client, its pool, cookies and optional pin are exclusive to this login. */
internal class PveSession(profile: Profile) : Closeable {
    var profile = profile
        private set
    private fun transport() = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(90, TimeUnit.SECONDS)
        .writeTimeout(90, TimeUnit.SECONDS)
        .followRedirects(false)
        .retryOnConnectionFailure(false)
        // OkHttp 4.12 treats 503 + Retry-After: 0 as a follow-up even on
        // POST. Own retries here so a write or a console ticket is never replayed.
        .addNetworkInterceptor { chain ->
            val response = chain.proceed(chain.request())
            if (response.code == 503 && response.header("Retry-After")?.toIntOrNull() == 0)
                response.newBuilder().removeHeader("Retry-After").build()
            else response
        }
        .apply { configurePin(profile) }
    private val client = transport().build()
    // newBuilder() also inherits failed routes. A reset after sending a GET
    // can demote the working address in favour of an unreachable second IP.
    // Keep cancellation shared, but start recovery with fresh routes and sockets.
    private val recovery by lazy {
        transport().dispatcher(client.dispatcher).connectionPool(ConnectionPool(0, 1, TimeUnit.SECONDS))
            .callTimeout(12, TimeUnit.SECONDS).build()
    }
    // An idle desktop can go quiet for minutes. Limit WebSocket heartbeats to
    // console connections and share the session's certificate pin and dispatcher.
    private val consoleClient by lazy { client.newBuilder().pingInterval(30, TimeUnit.SECONDS).build() }
    private var authorization: String? = null
    @Volatile private var ticket: JSONObject? = null
    @Volatile private var closed = false

    fun discovery(): JSONObject = tls {
        val realms = request("GET", "/access/domains", JSONObject())
        val consent = client.newCall(Request.Builder().url(profile.url).build()).execute().use { response ->
            if (!response.isSuccessful) throw PveError("无法读取服务器登录声明", response.code)
            val html = response.peekBody(512 * 1024L).string()
            val encoded = Regex("""ConsentText\s*:\s*['"]([^'"]*)['"]""").find(html)?.groupValues?.get(1)
            if (encoded.isNullOrEmpty()) "" else String(Base64.getDecoder().decode(encoded.filterNot { it.isWhitespace() }), Charsets.UTF_8)
        }
        JSONObject().put("realms", realms).put("consent", consent)
    }

    fun login(secret: String, otp: String, challenge: String, factor: String = "totp") {
        require(secret.isNotEmpty()) { "请输入密码或令牌密钥" }
        tls {
            if (profile.token) {
                require(profile.user.all { it.code in 33..126 } && secret.all { it.code in 33..126 }) {
                    "请检查令牌 ID 与密钥，不能包含空格或非 ASCII 字符"
                }
                authorization = "PVEAPIToken=${profile.user}=$secret"
                request("GET", "/cluster/resources", JSONObject().put("type", "node"))
            } else {
                val params = JSONObject().put("username", profile.user)
                if (challenge.isNotBlank()) {
                    require(factor in setOf("totp", "recovery", "yubico", "webauthn", "u2f")) { "不支持的验证方式" }
                    if (otp.isBlank()) throw PveError("请完成二次验证", challenge = challenge)
                    params.put("tfa-challenge", challenge).put("password", "$factor:$otp")
                } else {
                    params.put("password", secret)
                    if (otp.isNotBlank()) params.put("otp", otp)
                }
                val result = try {
                    request("POST", "/access/ticket", params) as? JSONObject
                        ?: throw PveError("服务器未返回登录凭据")
                } catch (error: PveError) {
                    if (challenge.isNotEmpty() && error.status == 401) {
                        throw PveError("验证失败或挑战已过期", 401, challenge = challenge)
                    }
                    throw error
                }
                accept(result)
            }
        }
    }

    fun accept(result: JSONObject) {
        val raw = result.getString("ticket")
        if (result.optInt("NeedTFA") == 1 || result.optBoolean("NeedTFA") || raw.contains("!tfa!")) {
            throw PveError("请完成二次验证", challenge = raw)
        }
        val name = result.optString("username")
        if (name.isNotEmpty()) profile = profile.copy(user = name)
        ticket = JSONObject().put("ticket", raw).put("CSRFPreventionToken", result.getString("CSRFPreventionToken"))
            .put("at", System.currentTimeMillis())
    }

    fun snapshot(): JSONObject? = ticket

    fun renew() {
        val old = ticket ?: return
        val params = JSONObject().put("username", profile.user).put("password", old.getString("ticket"))
        val result = request("POST", "/access/ticket", params) as JSONObject
        if (!closed) accept(result)
    }

    private fun <T> tls(action: () -> T): T {
        try {
            return action()
        } catch (error: SSLException) {
            if (profile.fingerprint != null) throw PveError("已固定的服务器证书不匹配或已失效，请核实后重新添加连接")
            val pin = probeFingerprint(profile.url) ?: throw error
            throw PveError("系统无法验证此服务器证书，请核对 SHA-256 指纹", fingerprint = pin)
        }
    }

    private fun authenticated(url: HttpUrl, write: Boolean): Request.Builder {
        check(!closed) { "连接已关闭" }
        return Request.Builder().url(url).header("Accept", "application/json").apply {
            authorization?.let { header("Authorization", it) }
            ticket?.let {
                val encoded = URLEncoder.encode(it.getString("ticket"), "UTF-8").replace("+", "%20")
                header("Cookie", "PVEAuthCookie=$encoded")
                if (write) header("CSRFPreventionToken", it.getString("CSRFPreventionToken"))
            }
        }
    }

    fun request(method: String, path: String, params: JSONObject): Any {
        require(method in setOf("GET", "POST", "PUT", "DELETE")) { "无效请求方法" }
        val inBody = method == "POST" || method == "PUT"
        // Network changes are a sibling of data. Keep the bridge flag out of PVE's query.
        val preview = method == "GET" && params.optInt("__includeChanges") == 1 &&
            path.matches(Regex("/nodes/[^/]+/network"))
        val withTotal = method == "GET" && params.optInt("_withTotal") == 1 &&
            path.matches(Regex("/nodes/[^/]+/ceph/log"))
        val query = when {
            withTotal -> JSONObject(params.toString()).apply { remove("_withTotal") }
            inBody -> null
            preview -> JSONObject(params.toString()).apply { remove("__includeChanges") }
            else -> params
        }
        val url = profile.url.api(path, query)
        val body = if (inBody) FormBody.Builder().apply {
            form(params) { key, value -> add(key, value) }
        }.build() else null
        val request = authenticated(url, method != "GET").method(method, body).build()
        val repeatable = method == "GET" && path != "/access/domains" &&
            !path.endsWith("/query-url-metadata") && !path.contains("/scan/") && !path.contains("/file-restore/")
        val started = System.nanoTime()
        try {
            return execute(request, preview || withTotal)
        } catch (e: Exception) {
            if (!repeatable || closed || !e.temporaryReadFailure() || (e is PveError && e.deferRetry) ||
                System.nanoTime() - started >= TimeUnit.SECONDS.toNanos(15)) throw e
            Thread.sleep(Random.nextLong(160, 360))
            if (closed) throw e
            return execute(authenticated(url, false).get().build(), preview || withTotal, transport = recovery)
        }
    }

    fun download(path: String, params: JSONObject, target: () -> OutputStream) {
        val restoredFile = path.matches(Regex("/nodes/[^/]+/storage/[^/]+/file-restore/download"))
        val taskLog = path.matches(Regex("/nodes/[^/]+/tasks/[^/]+/log")) && params.length() == 1 &&
            (params.optInt("download") == 1 || params.optBoolean("download"))
        require(restoredFile || taskLog) { "无效的下载路径或参数" }
        val request = authenticated(profile.url.api(path, params), false).get().build()
        client.newCall(request).execute().use { response ->
            if (!response.isSuccessful) throw PveError("下载失败 · ${response.code}", response.code)
            val body = response.body ?: throw PveError("服务器未返回文件")
            target().use { body.byteStream().copyTo(it, 64 * 1024) }
        }
    }

    fun upload(path: String, body: RequestBody, started: (Call) -> Unit): Any {
        require(path.matches(Regex("/nodes/[^/]+/storage/[^/]+/upload"))) { "无效的上传路径" }
        return execute(authenticated(profile.url.api(path), true).post(body).build(), started = started)
    }

    fun openSocket(path: String, params: JSONObject, listener: WebSocketListener): WebSocket {
        require(path.endsWith("/vncwebsocket")) { "无效控制台路径" }
        val request = authenticated(profile.url.api(path, params), false)
            .header("Sec-WebSocket-Protocol", "binary").build()
        return consoleClient.newWebSocket(request, listener)
    }

    private fun execute(request: Request, preview: Boolean = false, started: ((Call) -> Unit)? = null,
                        transport: OkHttpClient = client): Any {
        val call = transport.newCall(request)
        started?.invoke(call)
        return call.execute().use { response ->
            val payload = try {
                JSONObject(response.body?.string().orEmpty())
            } catch (_: JSONException) { null }
            if (!response.isSuccessful) {
                val fields = payload?.optJSONObject("errors")?.let { details ->
                    details.keys().asSequence().joinToString("\n") { "$it · ${details.optString(it)}" }
                }
                val reason = when (response.code) {
                    401 -> if (request.url.encodedPath.endsWith("/access/ticket") || profile.token)
                        "身份验证失败，请检查账户和凭据" else "会话已过期，请重新登录"
                    403 -> "当前账户没有操作权限"
                    404 -> "接口或资源不存在"
                    in 300..399 -> "请直接填写 PVE 服务地址，无法跟随重定向"
                    else -> response.message.ifBlank { "请求失败" }
                }
                val message = payload?.optString("message")?.takeIf { it.isNotBlank() } ?: reason
                throw PveError(listOfNotNull("${response.code} · $message", fields).joinToString("\n"), response.code,
                    deferRetry = response.header("Retry-After") != null)
            }
            if (payload == null || !payload.has("data")) throw PveError("返回格式错误，请检查 PVE 服务地址")
            if (preview) payload else payload.get("data")
        }
    }

    override fun close() {
        closed = true
        client.dispatcher.cancelAll()
        client.connectionPool.evictAll()
        ticket = null
        authorization = null
    }
}
