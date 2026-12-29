package com.zotincolin.pveremote

import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import org.json.JSONObject
import java.util.UUID

internal data class Profile(
    val id: String,
    val name: String,
    val url: HttpUrl,
    val user: String,
    val token: Boolean,
    val remember: Boolean,
    val fingerprint: String?
) {
    fun json(): JSONObject = JSONObject()
        .put("id", id)
        .put("name", name)
        .put("url", url.toString().trimEnd('/'))
        .put("user", user)
        .put("token", token)
        .put("remember", remember)
        .put("fingerprint", fingerprint)

    fun sameCredentials(other: Profile) =
        id == other.id && user == other.user && token == other.token &&
            url == other.url && fingerprint == other.fingerprint

    companion object {
        fun parse(value: JSONObject): Profile {
            val address = value.getString("url").trim()
            val scheme = "://" in address
            val parsed = (if (scheme) address else "https://$address").toHttpUrlOrNull()
            require(parsed != null && parsed.isHttps && parsed.username.isEmpty() &&
                parsed.password.isEmpty() && parsed.query == null && parsed.fragment == null &&
                parsed.host.isNotBlank() && '\\' !in address
            ) { "请输入有效的 HTTPS 服务器地址" }
            val url = if (!scheme && ':' !in address.substringBefore('/').substringAfterLast(']')) {
                parsed.newBuilder().port(8006).build()
            } else parsed
            val user = value.getString("user").trim()
            val token = value.optBoolean("token")
            require('@' in user && token == ('!' in user)) {
                if (token) "请输入完整令牌 ID，如 user@pve!phone" else "请输入完整用户 ID，如 root@pam"
            }
            val pin = value.optString("fingerprint").trim().uppercase().ifEmpty { null }
            require(pin == null || pin.matches(Regex("([A-F0-9]{2}:){31}[A-F0-9]{2}"))) { "证书指纹格式错误" }
            return Profile(
                value.optString("id").ifBlank { UUID.randomUUID().toString() },
                value.optString("name").trim().ifEmpty { url.host },
                url.newBuilder().encodedPath(url.encodedPath.trimEnd('/') + "/").build(),
                user, token, value.optBoolean("remember"), pin
            )
        }
    }
}
