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
            read(id)?.let { profiles.put(it.getJSONObject("profile")) }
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

    fun save(profile: Profile, secret: String) {
        val record = JSONObject().put("profile", profile.json())
        if (profile.remember) record.put("secret", secret)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key)
        cipher.updateAAD(profile.id.toByteArray())
        val data = cipher.iv + cipher.doFinal(record.toString().toByteArray())
        check(store.edit().putString(profile.id, Base64.getEncoder().encodeToString(data)).commit()) {
            "无法保存连接，请检查设备空间"
        }
    }

    fun delete(id: String) {
        check(store.edit().remove(id).commit()) { "无法移除连接" }
    }
}
