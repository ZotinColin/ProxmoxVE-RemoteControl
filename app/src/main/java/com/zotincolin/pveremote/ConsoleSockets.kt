package com.zotincolin.pveremote

import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import okio.ByteString.Companion.decodeBase64
import okio.ByteString.Companion.encodeUtf8
import org.json.JSONObject
import java.io.Closeable
import java.util.concurrent.ConcurrentHashMap

/** All commands from the WebView arrive on one thread. OkHttp queues outgoing frames in order. */
internal class ConsoleSockets(private val emit: (Int, String, String) -> Unit) : Closeable {
    private val channels = ConcurrentHashMap<Int, WebSocket>()

    fun handle(session: PveSession, message: JSONObject) {
        val id = message.getInt("socket")
        when (message.getString("op")) {
            "wsOpen" -> {
                check(!channels.containsKey(id)) { "控制台已开启" }
                val params = message.optJSONObject("params") ?: JSONObject()
                channels[id] = session.openSocket(message.getString("path"), params, Listener(id))
            }
            "wsSend" -> {
                val bytes = message.getString("data").decodeBase64() ?: error("控制台数据无效")
                check(channels[id]?.send(bytes) == true) { "控制台已断开" }
            }
            "wsClose" -> channels.remove(id)?.close(1000, null)
        }
    }

    private inner class Listener(val id: Int) : WebSocketListener() {
        override fun onOpen(webSocket: WebSocket, response: Response) = emit(id, "open", "")
        override fun onMessage(webSocket: WebSocket, text: String) = onMessage(webSocket, text.encodeUtf8())
        override fun onMessage(webSocket: WebSocket, bytes: ByteString) = emit(id, "message", bytes.base64())

        override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
            webSocket.close(1000, null)
        }

        override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
            channels.remove(id, webSocket)
            emit(id, "close", "$code\n$reason")
        }

        override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
            channels.remove(id, webSocket)
            emit(id, "error", response?.let { "控制台连接失败 · ${it.code}" } ?: "控制台连接中断")
            emit(id, "close", "")
        }
    }

    override fun close() {
        channels.values.forEach { it.cancel() }
        channels.clear()
    }
}
