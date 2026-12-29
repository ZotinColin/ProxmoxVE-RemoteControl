package com.zotincolin.pveremote

import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import okio.ByteString.Companion.decodeBase64
import okio.ByteString.Companion.encodeUtf8
import okio.ByteString.Companion.toByteString
import org.json.JSONObject
import java.io.Closeable
import java.nio.ByteBuffer
import java.util.concurrent.ConcurrentHashMap

/** All commands from the WebView arrive on one thread. OkHttp queues outgoing frames in order. */
internal class ConsoleSockets(
    private val post: ((ByteArray) -> Unit)? = null,
    private val legacy: (Int, String, String) -> Unit
) : Closeable {
    private val channels = ConcurrentHashMap<Int, WebSocket>()
    private enum class Event(val code: Int) { OPEN(0), MESSAGE(1), ERROR(2), CLOSE(3) }

    // All events share one ordered bridge. A native packet contains id (uint32 BE),
    // event (uint8) and the original bytes. Client writes have just the id prefix.
    private fun emit(id: Int, event: Event, data: ByteString = ByteString.EMPTY) {
        if (post == null) {
            legacy(id, event.name.lowercase(), if (event == Event.MESSAGE) data.base64() else data.utf8())
        } else {
            val buffer = ByteBuffer.allocate(5 + data.size)
            buffer.putInt(id).put(event.code.toByte()).put(data.asByteBuffer())
            post(buffer.array())
        }
    }

    fun write(packet: ByteArray) {
        if (packet.size <= 4) return
        val id = ByteBuffer.wrap(packet).int
        val socket = channels[id] ?: return
        if (!socket.send(packet.toByteString(4, packet.size - 4))) {
            socket.cancel()
            emit(id, Event.ERROR, "控制台已断开".encodeUtf8())
        }
    }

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
        override fun onOpen(webSocket: WebSocket, response: Response) = emit(id, Event.OPEN)
        override fun onMessage(webSocket: WebSocket, text: String) = onMessage(webSocket, text.encodeUtf8())
        override fun onMessage(webSocket: WebSocket, bytes: ByteString) = emit(id, Event.MESSAGE, bytes)

        override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
            webSocket.close(1000, null)
        }

        override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
            channels.remove(id, webSocket)
            emit(id, Event.CLOSE, "$code\n$reason".encodeUtf8())
        }

        override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
            channels.remove(id, webSocket)
            val message = response?.let { "控制台连接失败 · ${it.code}" } ?: "控制台连接中断"
            emit(id, Event.ERROR, message.encodeUtf8())
            emit(id, Event.CLOSE)
        }
    }

    override fun close() {
        channels.values.forEach { it.cancel() }
        channels.clear()
    }
}
