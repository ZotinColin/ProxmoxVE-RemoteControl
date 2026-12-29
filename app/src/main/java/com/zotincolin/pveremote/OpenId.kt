package com.zotincolin.pveremote

import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import org.json.JSONObject
import java.io.Closeable
import java.net.InetAddress
import java.net.ServerSocket
import java.net.SocketException
import java.net.SocketTimeoutException

/** An exact, registered loopback redirect keeps the identity provider out of the application WebView. */
internal class OpenId : Closeable {
    private val listener = ServerSocket(47419, 1, InetAddress.getByName("127.0.0.1"))
    private val redirect = "http://127.0.0.1:47419/callback"

    fun authorize(session: PveSession, realm: String, launch: (String) -> Unit) {
        val args = JSONObject().put("redirect-url", redirect).put("realm", realm)
        val url = (session.request("POST", "/access/openid/auth-url", args) as String).toHttpUrl()
        val state = url.queryParameter("state")
        require(url.isHttps && url.username.isEmpty() && url.password.isEmpty() &&
            !state.isNullOrEmpty() && url.queryParameter("redirect_uri") == redirect) {
            "身份提供商的认证地址或回调无效"
        }
        check(!listener.isClosed) { "已取消 OpenID 登录" }
        launch(url.toString())
        val deadline = System.currentTimeMillis() + 180_000L
        var code: String? = null
        try {
            while (code == null) {
                val left = deadline - System.currentTimeMillis()
                if (left <= 0) throw SocketTimeoutException()
                listener.soTimeout = left.toInt()
                listener.accept().use { socket ->
                    socket.soTimeout = 3000
                    val buffer = socket.getInputStream().buffered()
                    val line = StringBuilder()
                    while (line.length < 16384) {
                        val ch = buffer.read()
                        if (ch < 0 || ch == 13 || ch == 10) break
                        line.append(ch.toChar())
                    }
                    val target = line.toString().split(' ')
                    val path = target.getOrNull(1).orEmpty()
                    val callback = if (target.first() == "GET" && path.startsWith("/callback?"))
                        (redirect + path.substring("/callback".length)).toHttpUrlOrNull() else null
                    if (callback?.queryParameter("state") == state) {
                        code = callback?.queryParameter("code").orEmpty()
                    }
                    val status = if (code == null) "400 Bad Request" else "200 OK"
                    socket.getOutputStream().write(("HTTP/1.1 $status\r\nCache-Control: no-store\r\n" +
                        "Referrer-Policy: no-referrer\r\nConnection: close\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n" +
                        "请返回 PVE Remote 查看登录结果。").toByteArray())
                }
            }
        } catch (e: SocketException) {
            if (listener.isClosed) throw PveError("已取消 OpenID 登录")
            throw e
        }
        close()
        require(!code.isNullOrBlank()) { "身份提供商未授权登录" }
        val params = JSONObject().put("redirect-url", redirect).put("state", state).put("code", code)
        val result = session.request("POST", "/access/openid/login", params) as JSONObject
        require(result.getString("username").substringAfterLast('@') == realm) { "登录账户与所选域不符" }
        session.accept(result)
    }

    override fun close() = listener.close()
}
