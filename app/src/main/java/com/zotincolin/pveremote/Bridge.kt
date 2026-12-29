package com.zotincolin.pveremote

import android.content.Context
import android.net.Uri
import org.json.JSONArray
import org.json.JSONObject
import java.io.Closeable
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import java.util.concurrent.Executors
import javax.net.ssl.SSLException

internal class Bridge(
    context: Context,
    private val evaluate: (String) -> Unit,
    private val openWeb: (String) -> Unit,
    private val setTheme: (Boolean) -> Unit,
    private val pickFile: ((Uri?) -> Unit) -> Unit
) : Closeable {
    private val vault = Vault(context)
    private val resolver = context.contentResolver
    private val auth = Executors.newSingleThreadExecutor()
    private val network = Executors.newFixedThreadPool(5)
    private val sockets = ConsoleSockets { id, event, data ->
        evaluate("window.nativeSocket?.($id,'$event',${JSONObject.quote(data)})")
    }
    @Volatile private var current: PveSession? = null
    @Volatile private var disposed = false

    private fun session() = current ?: throw PveError("请先登录", 401)

    private fun login(message: JSONObject): JSONObject {
        val profile = Profile.parse(message.getJSONObject("profile"))
        val secret = message.optString("secret").ifEmpty { vault.secret(profile) }
        val candidate = PveSession(profile)
        try {
            candidate.login(secret, message.optString("otp"), message.optString("challenge"))
            synchronized(this) {
                check(!disposed)
                vault.save(profile, secret)
                logout()
                current = candidate
            }
            return profile.json()
        } catch (error: Exception) {
            candidate.close()
            throw error
        }
    }

    @Synchronized
    private fun logout() {
        sockets.close()
        val previous = current
        current = null
        previous?.close()
    }

    /** Pin each request to the session that was active when the UI issued it. */
    fun receive(raw: String) {
        val message = JSONObject(raw)
        val id = message.getInt("id")
        val op = message.getString("op")
        try {
            when (op) {
                "profiles", "login", "logout", "delete" -> auth.execute {
                    respond(id) {
                        when (op) {
                            "profiles" -> vault.profiles()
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
                            active.request(
                                message.getString("method"), message.getString("path"),
                                message.optJSONObject("params") ?: JSONObject()
                            )
                        }
                    }
                }
                "upload" -> {
                    val active = session()
                    pickFile { uri ->
                        network.execute {
                            respond(id) {
                                if (uri == null) throw PveError("已取消上传")
                                check(current === active) { "登录状态已更新，请重新选择文件" }
                                active.upload(
                                    message.getString("path"),
                                    resolver.uploadBody(uri, message.getString("content"))
                                )
                            }
                        }
                    }
                }
                "wsOpen", "wsSend", "wsClose" -> respond(id) { sockets.handle(session(), message) }
                "theme" -> respond(id) { setTheme(message.getBoolean("dark")) }
                "openWeb" -> respond(id) { openWeb(session().profile.url.toString()) }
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
            is SocketTimeoutException -> "请求超时，请检查网络和节点任务"
            is UnknownHostException -> "无法解析主机名"
            is SSLException -> "TLS 握手失败，请检查服务器证书"
            is IllegalArgumentException, is IllegalStateException, is PveError -> error.message
            is java.io.IOException -> "无法连接服务器，请检查地址和网络"
            else -> "操作失败，请检查连接或重新登录"
        }
        val failure = JSONObject().put("message", message ?: "操作失败")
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
        logout()
    }
}
