package com.wachtwerk.timetracking.auth

import android.content.Context
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import okhttp3.Cookie
import okhttp3.CookieJar
import okhttp3.HttpUrl
import org.json.JSONObject
import java.util.concurrent.ConcurrentHashMap

class AuthSession(context: Context) : CookieJar {
    private val prefs = try {
        val masterKey = MasterKey.Builder(context)
            .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
            .build()
        EncryptedSharedPreferences.create(
            context,
            "wachtwerk_auth_encrypted",
            masterKey,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
        )
    } catch (error: Exception) {
        throw IllegalStateException("Sicherer lokaler Speicher ist nicht verfügbar", error)
    }
    private val cookies = ConcurrentHashMap<String, Cookie>()

    init {
        prefs.getStringSet("cookies", emptySet())?.forEach { encoded ->
            try {
                val json = JSONObject(encoded)
                val name = json.optString("name")
                val value = json.optString("value")
                val domain = json.optString("domain")
                val path = json.optString("path", "/")
                val expiresAt = json.optLong("expiresAt", Long.MAX_VALUE)
                val cookie = Cookie.Builder()
                    .name(name)
                    .value(value)
                    .domain(domain)
                    .path(path)
                    .apply {
                        if (expiresAt != Long.MAX_VALUE) expiresAt(expiresAt)
                        if (json.optBoolean("secure")) secure()
                        if (json.optBoolean("httpOnly")) httpOnly()
                    }
                    .build()
                cookies["$domain|$path|$name"] = cookie
            } catch (_: Exception) {
            }
        }
    }

    override fun saveFromResponse(url: HttpUrl, cookieList: List<Cookie>) {
        cookieList.forEach { cookie ->
            cookies["${cookie.domain}|${cookie.path}|${cookie.name}"] = cookie
        }
        persist()
    }

    override fun loadForRequest(url: HttpUrl): List<Cookie> {
        val now = System.currentTimeMillis()
        return cookies.values.filter { cookie ->
            cookie.expiresAt > now &&
                cookie.matches(url) &&
                cookie.path.let { path -> url.encodedPath.startsWith(path) }
        }.also {
            cookies.entries.removeIf { entry -> entry.value.expiresAt <= now }
        }
    }

    fun setCsrfToken(token: String) {
        prefs.edit().putString("csrf", token).apply()
    }

    fun csrfToken(): String = prefs.getString("csrf", "") ?: ""

    fun setServerUrl(url: String) {
        prefs.edit().putString("server_url", url.trimEnd('/')).apply()
    }

    fun serverUrl(): String = prefs.getString("server_url", "") ?: ""

    fun setDevice(deviceId: String, deviceToken: String) {
        prefs.edit()
            .putString("device_id", deviceId)
            .putString("device_token", deviceToken)
            .apply()
    }

    fun deviceId(): String = prefs.getString("device_id", "") ?: ""

    fun deviceToken(): String = prefs.getString("device_token", "") ?: ""

    private fun persist() {
        val values = cookies.values.mapNotNull { cookie ->
            try {
                JSONObject()
                    .put("name", cookie.name)
                    .put("value", cookie.value)
                    .put("domain", cookie.domain)
                    .put("path", cookie.path)
                    .put("expiresAt", cookie.expiresAt)
                    .put("secure", cookie.secure)
                    .put("httpOnly", cookie.httpOnly)
                    .toString()
            } catch (_: Exception) {
                null
            }
        }.toSet()
        prefs.edit().putStringSet("cookies", values).apply()
    }
}
