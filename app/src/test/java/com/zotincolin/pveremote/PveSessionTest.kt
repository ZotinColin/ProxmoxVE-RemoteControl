package com.zotincolin.pveremote

import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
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
import java.util.concurrent.CountDownLatch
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
