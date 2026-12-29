package com.zotincolin.pveremote

import okhttp3.HttpUrl
import okhttp3.OkHttpClient
import okio.ByteString.Companion.toByteString
import java.io.IOException
import java.net.InetSocketAddress
import java.net.Socket
import java.security.cert.CertificateException
import java.security.cert.X509Certificate
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLSocket
import javax.net.ssl.SSLSocketFactory
import javax.net.ssl.X509TrustManager

internal fun X509Certificate.fingerprint(): String =
    encoded.toByteString().sha256().hex().uppercase().chunked(2).joinToString(":")

/** A manually approved leaf for one endpoint, or a probe that always aborts before HTTP. */
private class LeafTrust(private val expected: String?) : X509TrustManager {
    var observed: String? = null
        private set

    override fun checkServerTrusted(chain: Array<X509Certificate>, authType: String) {
        val leaf = chain.firstOrNull() ?: throw CertificateException("缺少服务器证书")
        observed = leaf.fingerprint()
        if (expected == null || observed != expected) throw CertificateException("服务器证书指纹不匹配")
        leaf.checkValidity()
    }

    override fun checkClientTrusted(chain: Array<X509Certificate>, authType: String) {
        throw CertificateException("不接受客户端证书")
    }

    override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()

    fun factory(): SSLSocketFactory = SSLContext.getInstance("TLS").apply {
        init(null, arrayOf(this@LeafTrust), null)
    }.socketFactory
}

internal fun OkHttpClient.Builder.configurePin(profile: Profile) {
    val pin = profile.fingerprint ?: return
    val trust = LeafTrust(pin)
    sslSocketFactory(trust.factory(), trust)
    hostnameVerifier { host, session ->
        val cert = session.peerCertificates.firstOrNull() as? X509Certificate
        host == profile.url.host && cert?.fingerprint() == pin
    }
}

internal fun probeFingerprint(url: HttpUrl): String? {
    val trust = LeafTrust(null)
    try {
        Socket().use { raw ->
            raw.connect(InetSocketAddress(url.host, url.port), 10_000)
            (trust.factory().createSocket(raw, url.host, url.port, true) as SSLSocket).use { tls ->
                tls.soTimeout = 10_000
                tls.startHandshake()
            }
        }
    } catch (_: IOException) {
        // The probe is expected to terminate with a certificate error.
    }
    return trust.observed
}
