package com.zotincolin.pveremote

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import org.json.JSONArray
import org.json.JSONObject
import java.security.KeyStore
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Encrypt the complete record, binding it to its profile ID. Accessed on the login queue. */
internal class Vault(context: Context) {
    private val store = context.getSharedPreferences("servers", Context.MODE_PRIVATE)
    private val key by lazy {
        val alias = "pve.remote.v1"
        val vault = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        vault.getKey(alias, null) as? SecretKey ?: KeyGenerator.getInstance("AES", "AndroidKeyStore").run {
            init(KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build())
            generateKey()
        }
    }

    private fun read(id: String): JSONObject? {
        val data = store.getString(id, null)?.let { Base64.getDecoder().decode(it) } ?: return null
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, data, 0, 12))
        cipher.updateAAD(id.toByteArray())
        return JSONObject(String(cipher.doFinal(data, 12, data.size - 12), Charsets.UTF_8))
    }

    fun profiles(): JSONArray {
        val profiles = JSONArray()
        store.all.keys.forEach { id ->
            read(id)?.let { record ->
                val profile = record.getJSONObject("profile")
                val session = record.optJSONObject("session")
                if (session != null && System.currentTimeMillis() - session.optLong("at") in 0L until 7200000L) {
                    profile.put("resumable", true)
                }
                profiles.put(profile)
            }
        }
        return profiles
    }

    fun secret(profile: Profile): String {
        val record = read(profile.id)
        if (record != null && Profile.parse(record.getJSONObject("profile")).sameCredentials(profile)) {
            return record.optString("secret")
        }
        return ""
    }

    fun savedTicket(profile: Profile): JSONObject? {
        val stored = read(profile.id) ?: return null
        if (!Profile.parse(stored.getJSONObject("profile")).sameCredentials(profile)) return null
        val ticket = stored.optJSONObject("session") ?: return null
        if (System.currentTimeMillis() - ticket.optLong("at") !in 0L until 7200000L) return null
        return ticket
    }

    fun updateTicket(profile: Profile, ticket: JSONObject?) {
        if (!profile.remember || profile.token) return
        val record = read(profile.id) ?: return
        if (!Profile.parse(record.getJSONObject("profile")).sameCredentials(profile)) return
        if (ticket == null) record.remove("session") else record.put("session", ticket)
        storeRecord(profile, record)
    }

    fun save(profile: Profile, secret: String, ticket: JSONObject?) {
        val record = JSONObject().put("profile", profile.json())
        if (profile.remember) record.put("secret", secret).put("session", ticket)
        storeRecord(profile, record)
    }

    private fun storeRecord(profile: Profile, record: JSONObject) {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key)
        cipher.updateAAD(profile.id.toByteArray())
        val data = cipher.iv + cipher.doFinal(record.toString().toByteArray())
        check(store.edit().putString(profile.id, Base64.getEncoder().encodeToString(data)).commit()) {
            "无法保存连接，请检查设备空间"
        }
    }

    fun clearUser(id: String): JSONObject {
        val stored = requireNotNull(read(id))
        val profile = Profile.parse(stored.getJSONObject("profile"))
        val anonymous = profile.copy(user = "@" + profile.user.substringAfterLast('@').substringBefore('!'),
            remember = false, token = false)
        save(anonymous, "", null)
        return anonymous.json()
    }

    fun delete(id: String) {
        check(store.edit().remove(id).commit()) { "无法移除连接" }
    }
}
