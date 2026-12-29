@file:Suppress("DEPRECATION")

package com.zotincolin.pveremote

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Parcelable
import com.google.android.gms.fido.Fido
import com.google.android.gms.fido.u2f.api.common.RegisteredKey
import com.google.android.gms.fido.u2f.api.common.SignRequestParams
import com.google.android.gms.fido.u2f.api.common.SignResponseData
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrl
import org.json.JSONArray
import org.json.JSONObject
import java.util.Base64

// A legacy challenge has an independent AppID. Only ask the provider for this PVE origin.
internal fun verifyLegacyRequest(server: HttpUrl, request: JSONObject): JSONArray {
    val challenge = request.getJSONObject("challenge")
    val appId = challenge.getString("appId")
    val url = appId.toHttpUrl()
    require(url.isHttps && url.host == server.host && url.port == server.port &&
        url.username.isEmpty() && url.password.isEmpty() && url.fragment == null) {
        "U2F 应用地址与当前服务器不符"
    }
    val value = challenge.getString("challenge")
    require(value.isNotBlank() && Base64.getUrlDecoder().decode(value).isNotEmpty()) { "U2F 挑战为空" }
    val keys = request.getJSONArray("keys")
    require(keys.length() > 0) { "未登记安全密钥" }
    for (i in 0 until keys.length()) {
        val key = keys.getJSONObject(i)
        require(key.optString("appId", appId) == appId && key.optString("challenge", value) == value &&
            key.getString("keyHandle").isNotEmpty()) { "安全密钥与当前挑战不匹配" }
    }
    return keys
}

/** Existing U2F enrollments only. Registration uses the modern credentials provider. */
internal class LegacySecurityKey(private val activity: Activity) {
    private var pending: ((JSONObject?) -> Unit)? = null
    private val requestCode = 0x5102

    fun start(server: HttpUrl, request: JSONObject, callback: (JSONObject?) -> Unit) {
        check(pending == null) { "请先完成当前密钥验证" }
        val keys = verifyLegacyRequest(server, request)
        val challenge = request.getJSONObject("challenge")
        val params = SignRequestParams.Builder()
            .setAppId(Uri.parse(challenge.getString("appId")))
            .setDefaultSignChallenge(Base64.getUrlDecoder().decode(challenge.getString("challenge")))
            .setRegisteredKeys((0 until keys.length()).map { RegisteredKey.parseFromJson(keys.getJSONObject(it)) })
            .setTimeoutSeconds(60.0)
            .build()
        val intent = Fido.getU2fApiClient(activity).getSignIntent(params)
        pending = callback
        intent.addOnCompleteListener(activity) { task ->
            if (pending !== callback || activity.isDestroyed) return@addOnCompleteListener
            val launched = runCatching {
                val prompt = task.result
                check(prompt.hasPendingIntent())
                prompt.launchPendingIntent(activity, requestCode)
            }
            if (launched.isFailure) finish(null)
        }
    }

    fun receive(code: Int, result: Int, intent: Intent?): Boolean {
        if (code != requestCode) return false
        val response = if (result == Activity.RESULT_OK) runCatching {
            val data = intent?.getParcelableExtra<Parcelable>(Fido.KEY_RESPONSE_EXTRA)
            (data as? SignResponseData)?.toJsonObject()
        }.getOrNull() else null
        finish(response)
        return true
    }

    private fun finish(data: JSONObject?) {
        val callback = pending
        pending = null
        callback?.invoke(data)
    }
}
