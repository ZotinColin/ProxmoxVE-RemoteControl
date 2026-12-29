package com.zotincolin.pveremote

import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okhttp3.mockwebserver.SocketPolicy
import okhttp3.tls.HandshakeCertificates
import okhttp3.tls.HeldCertificate
import okio.ByteString
import okio.ByteString.Companion.encodeUtf8
import org.json.JSONArray
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.*
import org.junit.Before
import org.junit.Test
import java.nio.ByteBuffer
import java.util.concurrent.CountDownLatch
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit

class PveSessionTest {
    private val server = MockWebServer()
    private lateinit var profile: Profile

    @Before
    fun setUp() {
        val cert = HeldCertificate.Builder().commonName("pve.local").build()
        val tls = HandshakeCertificates.Builder().heldCertificate(cert).build()
        server.useHttps(tls.sslSocketFactory(), false)
        server.start()
        profile = Profile.parse(JSONObject()
            .put("url", server.url("/").toString())
            .put("user", "ops@pve")
            .put("fingerprint", cert.certificate.fingerprint()))
    }

    @After
    fun tearDown() = server.shutdown()

    @Test
    fun profileIsBoundToEndpointAndPin() {
        assertEquals(profile, Profile.parse(profile.json()))
        assertFalse(profile.sameCredentials(profile.copy(fingerprint = null)))
        assertFalse(profile.sameCredentials(profile.copy(user = "other@pve")))
        assertEquals(8006, Profile.parse(profile.json().put("url", "192.168.0.2")).url.port)
        assertThrows(IllegalArgumentException::class.java) {
            Profile.parse(profile.json().put("url", "http://server:8006"))
        }
        assertThrows(IllegalArgumentException::class.java) {
            Profile.parse(profile.json().put("url", "https://foo@server:8006"))
        }
    }

    @Test
    fun encodedPathsAndQueryValuesAreEscapedExactlyOnce() {
        val path = "/nodes/pve/storage/local/content/local%3Aiso%2Fpve.iso"
        val url = profile.url.api(path, JSONObject().put("value", "a + b %&/").put("force", true))
        assertEquals("/api2/json$path", url.encodedPath)
        assertEquals("a + b %&/", url.queryParameter("value"))
        assertEquals("1", url.queryParameter("force"))
        val recipients = JSONArray().put("a@local").put("b@local")
        val request = profile.url.api("/test", JSONObject().put("mailto", recipients))
        assertEquals(listOf("a@local", "b@local"), request.queryParameterValues("mailto"))
        for (invalid in listOf("https://example.com", "/../../route", "/foo/%2e./route", "//example.com")) {
            assertThrows(IllegalArgumentException::class.java) { profile.url.api(invalid) }
        }
    }

    @Test
    fun untrustedCertificateCanBeInspectedWithoutSendingCredentials() {
        PveSession(profile.copy(fingerprint = null)).use { session ->
            val failure = assertThrows(PveError::class.java) { session.login("secret", "", "") }
            assertEquals(profile.fingerprint, failure.fingerprint)
        }
        PveSession(profile.copy(fingerprint = List(32) { "00" }.joinToString(":"))).use { session ->
            val failure = assertThrows(PveError::class.java) { session.login("secret", "", "") }
            assertNull(failure.fingerprint)
        }
        assertEquals(0, server.requestCount)
    }

    @Test
    fun passwordThenTotpUsesCookieAndCsrfHeaderOnMutation() {
        server.enqueue(MockResponse().setBody("""{"data":{"NeedTFA":1,"ticket":"PVE:!tfa!challenge"}}"""))
        server.enqueue(MockResponse().setBody("""{"data":{"ticket":"PVE:abc+/=","CSRFPreventionToken":"csrf"}}"""))
        server.enqueue(MockResponse().setBody("""{"data":"UPID:pve:123"}"""))
        server.enqueue(MockResponse().setBody("""{"data":null}"""))
        PveSession(profile).use { session ->
            val tfa = assertThrows(PveError::class.java) { session.login("p+&", "", "") }
            assertEquals("PVE:!tfa!challenge", tfa.challenge)
            val login = server.takeRequest()
            assertEquals("/api2/json/access/ticket", login.path)
            assertEquals(setOf("username=ops%40pve", "password=p%2B%26"), login.body.readUtf8().split("&").toSet())

            session.login("p+&", "001234", tfa.challenge!!)
            val fields = server.takeRequest().body.readUtf8().split("&")
            assertTrue("password=totp%3A001234" in fields)
            assertTrue("tfa-challenge=PVE%3A%21tfa%21challenge" in fields)
            assertEquals("UPID:pve:123", session.request("POST", "/nodes/pve/qemu/100/status/start", JSONObject()))
            val start = server.takeRequest()
            assertEquals("PVEAuthCookie=PVE%3Aabc%2B%2F%3D", start.getHeader("Cookie"))
            assertEquals("csrf", start.getHeader("CSRFPreventionToken"))
            assertEquals(JSONObject.NULL, session.request("DELETE", "/nodes/pve/qemu/100", JSONObject().put("purge", true)))
            val deletion = server.takeRequest()
            assertEquals("DELETE", deletion.method)
            assertEquals("1", deletion.requestUrl!!.queryParameter("purge"))
            assertEquals("csrf", deletion.getHeader("CSRFPreventionToken"))
        }
    }

    @Test
    fun tokenReportsFieldValidationAndRefusesRedirects() {
        server.enqueue(MockResponse().setBody("""{"data":[]}"""))
        server.enqueue(MockResponse().setResponseCode(400).setBody("""{"errors":{"memory":"too small"}}"""))
        server.enqueue(MockResponse().setResponseCode(307).addHeader("Location", "/redirected"))
        PveSession(profile.copy(user = "ops@pve!phone", token = true)).use { session ->
            session.login("secret", "", "")
            val login = server.takeRequest()
            assertEquals("PVEAPIToken=ops@pve!phone=secret", login.getHeader("Authorization"))
            assertNull(login.getHeader("Cookie"))
            val field = assertThrows(PveError::class.java) {
                session.request("PUT", "/nodes/pve/qemu/100/config", JSONObject().put("memory", 1))
            }
            assertEquals(400, field.status)
            assertTrue(field.message!!.contains("memory"))
            val redirect = assertThrows(PveError::class.java) {
                session.request("GET", "/nodes", JSONObject())
            }
            assertEquals(307, redirect.status)
            assertEquals(3, server.requestCount)
        }
    }

    @Test
    fun interruptedChartReadRecoversOnceOnAFreshConnection() {
        server.protocols = listOf(okhttp3.Protocol.HTTP_1_1)
        server.enqueue(MockResponse().setSocketPolicy(SocketPolicy.DISCONNECT_AFTER_REQUEST))
        server.enqueue(MockResponse().setBody("""{"data":[{"cpu":0.375}]}"""))
        PveSession(profile).use { session ->
            session.accept(JSONObject().put("ticket", "T").put("CSRFPreventionToken", "C"))
            val series = session.request("GET", "/nodes/lab/rrddata",
                JSONObject().put("timeframe", "hour")) as JSONArray
            assertEquals(0.375, series.getJSONObject(0).getDouble("cpu"), 0.0001)
            assertEquals(2, server.requestCount)
            repeat(2) {
                val request = server.takeRequest()
                assertEquals("GET", request.method)
                assertEquals("/api2/json/nodes/lab/rrddata?timeframe=hour", request.path)
                assertEquals("PVEAuthCookie=T", request.getHeader("Cookie"))
                assertEquals(0, request.sequenceNumber)
            }
        }
    }

    @Test
    fun aSecondFailureStopsAndServerBackoffIsHonoured() {
        server.enqueue(MockResponse().setResponseCode(502))
        server.enqueue(MockResponse().setResponseCode(504))
        server.enqueue(MockResponse().setResponseCode(503).addHeader("Retry-After", "60"))
        server.enqueue(MockResponse().setResponseCode(403))
        server.enqueue(MockResponse().setBody("""{"data":[]}"""))
        PveSession(profile).use { session ->
            for (status in listOf(504, 503, 403)) {
                val error = assertThrows(PveError::class.java) {
                    session.request("GET", "/cluster/resources", JSONObject())
                }
                assertEquals(status, error.status)
                assertEquals(status != 403, error.temporaryReadFailure())
            }
            assertFalse(javax.net.ssl.SSLHandshakeException("certificate").temporaryReadFailure())
            assertEquals(4, server.requestCount)
        }
    }

    @Test
    fun temporaryFailureDoesNotReplayWritesConsoleTicketsOrActiveProbes() {
        val operations = listOf("POST" to "/nodes/lab/qemu/201/vncproxy",
            "POST" to "/nodes/lab/qemu/201/status/start", "PUT" to "/nodes/lab/qemu/201/config",
            "DELETE" to "/nodes/lab/qemu/201", "GET" to "/nodes/lab/scan/nfs")
        repeat(operations.size) { server.enqueue(MockResponse().setResponseCode(503).addHeader("Retry-After", "0")) }
        server.enqueue(MockResponse().setBody("""{"data":null}"""))
        PveSession(profile).use { session ->
            for ((method, path) in operations) {
                val error = assertThrows(PveError::class.java) { session.request(method, path, JSONObject()) }
                assertEquals(503, error.status)
                assertEquals(method, server.takeRequest().method)
            }
            assertEquals(operations.size, server.requestCount)
        }
    }

    @Test
    fun networkPreviewKeepsChangesWithoutAffectingBridgeSelectors() {
        val path = "/nodes/pve/network"
        val diff = "-old\n+new\n"
        val result = JSONObject().put("data", JSONArray().put(JSONObject().put("iface", "vmbr0")))
            .put("changes", diff)
        repeat(2) { server.enqueue(MockResponse().setBody(result.toString())) }
        server.enqueue(MockResponse().setBody("""{"data":[]}"""))
        PveSession(profile).use { session ->
            val params = JSONObject().put("__includeChanges", 1)
            val preview = session.request("GET", path, params) as JSONObject
            assertEquals(diff, preview.getString("changes"))
            assertEquals("vmbr0", preview.getJSONArray("data").getJSONObject(0).getString("iface"))
            assertEquals("/api2/json$path", server.takeRequest().path)
            val bridges = session.request("GET", path, JSONObject().put("type", "any_bridge")) as JSONArray
            assertEquals("vmbr0", bridges.getJSONObject(0).getString("iface"))
            assertEquals("/api2/json$path?type=any_bridge", server.takeRequest().path)
            assertFalse((session.request("GET", path, params) as JSONObject).has("changes"))
        }
    }

    @Test
    fun discoveryReadsRealmsAndConsentWithoutSendingAuthentication() {
        server.enqueue(MockResponse().setBody("""{"data":[{"realm":"pve","default":1}]}"""))
        server.enqueue(MockResponse().setBody("""<script>var setup = {ConsentText: 'SGVsbG8='};</script>"""))
        PveSession(profile).use { session ->
            val info = session.discovery()
            assertEquals("pve", info.getJSONArray("realms").getJSONObject(0).getString("realm"))
            assertEquals("Hello", info.getString("consent"))
            for (path in listOf("/api2/json/access/domains", "/")) {
                val request = server.takeRequest()
                assertEquals(path, request.path)
                assertNull(request.getHeader("Authorization"))
                assertNull(request.getHeader("Cookie"))
            }
        }
    }

    @Test
    fun aRenewedTicketReplacesBothCookieAndCsrfToken() {
        server.enqueue(MockResponse().setBody("""{"data":{"username":"ops@pve","ticket":"PVE:second","CSRFPreventionToken":"fresh"}}"""))
        server.enqueue(MockResponse().setBody("""{"data":null}"""))
        PveSession(profile).use { session ->
            session.accept(JSONObject().put("ticket", "PVE:first").put("CSRFPreventionToken", "previous"))
            session.renew()
            val renewal = server.takeRequest()
            assertTrue(renewal.body.readUtf8().contains("password=PVE%3Afirst"))
            assertEquals("PVEAuthCookie=PVE%3Afirst", renewal.getHeader("Cookie"))
            session.request("PUT", "/nodes/pve/config", JSONObject())
            val write = server.takeRequest()
            assertEquals("PVEAuthCookie=PVE%3Asecond", write.getHeader("Cookie"))
            assertEquals("fresh", write.getHeader("CSRFPreventionToken"))
        }
    }

    @Test
    fun legacySecurityKeyRequiresSameAppIdAndChallenge() {
        val origin = profile.url
        val challenge = JSONObject().put("appId", origin.toString()).put("challenge", "YWJj")
        val key = JSONObject().put("version", "U2F_V2").put("keyHandle", "YWJj")
        val request = JSONObject().put("challenge", challenge).put("keys", JSONArray().put(key))
        assertEquals(1, verifyLegacyRequest(origin, request).length())
        key.put("appId", "https://other.example")
        assertThrows(IllegalArgumentException::class.java) { verifyLegacyRequest(origin, request) }
        key.remove("appId")
        key.put("challenge", "ZGVm")
        assertThrows(IllegalArgumentException::class.java) { verifyLegacyRequest(origin, request) }
        key.remove("challenge")
        challenge.put("appId", "https://other.example")
        assertThrows(IllegalArgumentException::class.java) { verifyLegacyRequest(origin, request) }
    }

    @Test
    fun secondFactorUsesTheChosenMethodAndNeverResendsPassword() {
        PveSession(profile).use { session ->
            for (factor in listOf("recovery", "yubico", "webauthn", "u2f")) {
                server.enqueue(MockResponse().setResponseCode(401).setBody("""{"message":"bad code"}"""))
                val error = assertThrows(PveError::class.java) {
                    session.login("secret", "response", "PVE:!tfa!test", factor)
                }
                assertEquals("PVE:!tfa!test", error.challenge)
                val data = server.takeRequest().body.readUtf8()
                assertTrue(data.contains("password=$factor%3Aresponse"))
                assertFalse(data.contains("secret"))
            }
        }
    }

    @Test
    fun downloadOnlyWritesSuccessfulRestoreFilesAndRawTaskLogs() {
        val path = "/nodes/pve/storage/backup/file-restore/download"
        server.enqueue(MockResponse().setBody("backup data"))
        server.enqueue(MockResponse().setResponseCode(403))
        server.enqueue(MockResponse().setBody("TASK OK"))
        PveSession(profile).use { session ->
            val target = java.io.ByteArrayOutputStream()
            session.download(path, JSONObject().put("filepath", "a+b=")) { target }
            assertEquals("backup data", target.toString("UTF-8"))
            assertEquals("a+b=", server.takeRequest().requestUrl!!.queryParameter("filepath"))
            assertThrows(PveError::class.java) {
                session.download(path, JSONObject()) { error("unexpected write") }
            }
            assertThrows(IllegalArgumentException::class.java) {
                session.download("/access/ticket", JSONObject()) { error("unexpected write") }
            }
            val log = "/nodes/pve/tasks/UPID%3Apve%3A123/log"
            assertThrows(IllegalArgumentException::class.java) {
                session.download(log, JSONObject()) { error("unexpected write") }
            }
            target.reset()
            session.download(log, JSONObject().put("download", 1)) { target }
            assertEquals("TASK OK", target.toString("UTF-8"))
        }
    }

    @Test
    fun uploadSendsContentAndChecksumBeforeBinaryWithSelectedFormat() {
        server.enqueue(MockResponse().setBody("""{"data":"UPID:test"}"""))
        val message = JSONObject().put("content", "import").put("filename", "router.img")
            .put("format", "raw").put("checksum-algorithm", "sha256").put("checksum", "a".repeat(64))
        val body = message.multipartUpload("old.img", "source".toRequestBody())
        PveSession(profile).use { session ->
            val path = "/nodes/pve/storage/local/upload"
            assertEquals("UPID:test", session.upload(path, body) {})
            val request = server.takeRequest()
            assertEquals(body.contentLength().toString(), request.getHeader("Content-Length"))
            val sent = request.body.readUtf8()
            assertTrue(sent.contains("filename=\"router.img.raw\""))
            assertTrue(sent.contains("source"))
            assertTrue(sent.contains("sha256") && sent.contains("a".repeat(64)))
            val fields = listOf("content", "checksum-algorithm", "checksum", "filename")
                .map { sent.indexOf("name=\"$it\"") }
            assertTrue(fields.all { it >= 0 } && fields == fields.sorted())
            assertThrows(java.io.IOException::class.java) { session.upload(path, body) { it.cancel() } }
            assertEquals(1, server.requestCount)
        }
    }

    @Test
    fun uploadRejectsWrongExtensionUnsafeNameAndMalformedChecksum() {
        val params = JSONObject().put("content", "iso")
        val data = "source".toRequestBody()
        for (name in listOf("image.ova", "../image.iso", "image\n.iso")) {
            assertThrows(IllegalArgumentException::class.java) { params.multipartUpload(name, data) }
        }
        params.put("checksum-algorithm", "sha256").put("checksum", "bad")
        assertThrows(IllegalArgumentException::class.java) { params.multipartUpload("test.iso", data) }
    }

    @Test(timeout = 20_000)
    fun consoleBridgePreservesOrderUtf8LengthsAndSplitTerminalGreeting() {
        val received = LinkedBlockingQueue<ByteString>()
        val events = LinkedBlockingQueue<Pair<String, String>>()
        server.enqueue(MockResponse().setBody("""{"data":{"ticket":"T","CSRFPreventionToken":"C"}}"""))
        server.enqueue(MockResponse().withWebSocketUpgrade(object : WebSocketListener() {
            override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
                received.add(bytes)
                if (bytes.utf8() == "ops@pve:demo\n") {
                    webSocket.send("O")
                    webSocket.send("K就绪".encodeUtf8())
                } else if (bytes.utf8() == "2") {
                    webSocket.close(1000, "exit")
                }
            }
        }))
        PveSession(profile).use { session ->
            session.login("secret", "", "")
            ConsoleSockets { id, event, data -> if (id == 5) events.add(event to data) }.use { sockets ->
                val msg = JSONObject().put("socket", 5).put("op", "wsOpen")
                    .put("path", "/nodes/pve/lxc/105/vncwebsocket")
                    .put("params", JSONObject().put("port", 5900).put("vncticket", "demo"))
                sockets.handle(session, msg)
                assertEquals("open" to "", events.poll(5, TimeUnit.SECONDS))
                fun send(frame: String) {
                    val bytes = frame.encodeUtf8()
                    sockets.handle(session, msg.put("op", "wsSend").put("data", bytes.base64()))
                }
                send("ops@pve:demo\n")
                assertEquals("message" to "O".encodeUtf8().base64(), events.poll(5, TimeUnit.SECONDS))
                assertEquals("message" to "K就绪".encodeUtf8().base64(), events.poll(5, TimeUnit.SECONDS))
                send("1:80:24:")
                send("0:8:中🌐\r")
                send("2")
                assertEquals("close" to "1000\nexit", events.poll(5, TimeUnit.SECONDS))
                assertEquals(listOf("ops@pve:demo\n", "1:80:24:", "0:8:中🌐\r", "2"), received.map { it.utf8() })
                assertThrows(IllegalStateException::class.java) { send("0:1:x") }
            }
        }
    }

    @Test(timeout = 20_000)
    fun binaryConsoleFramesKeepTheirSocketAndExactBytes() {
        val events = LinkedBlockingQueue<ByteArray>()
        val payload = ByteArray(65537) { (it and 255).toByte() }
        server.enqueue(MockResponse().setBody("""{"data":{"ticket":"T","CSRFPreventionToken":"C"}}"""))
        server.enqueue(MockResponse().withWebSocketUpgrade(object : WebSocketListener() {
            override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
                webSocket.send(bytes)
                webSocket.close(1000, "done")
            }
        }))
        val id = 0x12345678
        fun event(expectedCode: Int): ByteArray {
            val bytes = checkNotNull(events.poll(5, TimeUnit.SECONDS))
            val frame = ByteBuffer.wrap(bytes)
            assertEquals(id, frame.int)
            assertEquals(expectedCode, frame.get().toInt())
            return bytes.copyOfRange(5, bytes.size)
        }
        PveSession(profile).use { session ->
            session.login("secret", "", "")
            ConsoleSockets({ events.add(it) }) { _, _, _ -> fail("Unexpected legacy message") }.use { sockets ->
                sockets.handle(session, JSONObject().put("op", "wsOpen").put("socket", id)
                    .put("path", "/nodes/pve/qemu/100/vncwebsocket"))
                assertEquals(0, event(0).size)
                sockets.write(ByteBuffer.allocate(6).putInt(3).putShort(4).array())
                sockets.write(ByteBuffer.allocate(4 + payload.size).putInt(id).put(payload).array())
                assertArrayEquals(payload, event(1))
                assertEquals("1000\ndone", event(3).decodeToString())
            }
        }
    }

    @Test(timeout = 15_000)
    fun consoleUsesBinarySubprotocolAndCookie() {
        val received = CountDownLatch(1)
        server.enqueue(MockResponse().setBody("""{"data":{"ticket":"T","CSRFPreventionToken":"C"}}"""))
        server.enqueue(MockResponse().withWebSocketUpgrade(object : WebSocketListener() {
            override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
                if (bytes == "hello".encodeUtf8()) received.countDown()
                webSocket.close(1000, null)
            }
        }))
        PveSession(profile).use { session ->
            session.login("secret", "", "")
            server.takeRequest()
            val socket = session.openSocket(
                "/nodes/pve/vncwebsocket", JSONObject().put("vncticket", "vnc:+/="),
                object : WebSocketListener() {}
            )
            socket.send("hello".encodeUtf8())
            val request = server.takeRequest()
            assertEquals("binary", request.getHeader("Sec-WebSocket-Protocol"))
            assertEquals("PVEAuthCookie=T", request.getHeader("Cookie"))
            assertEquals("vnc:+/=", request.requestUrl!!.queryParameter("vncticket"))
            assertTrue(received.await(5, TimeUnit.SECONDS))
            socket.close(1000, null)
        }
    }
}
