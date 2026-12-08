package com.wachtwerk.timetracking.api

import android.content.Context
import com.wachtwerk.timetracking.auth.AuthSession
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import org.json.JSONArray
import org.json.JSONObject

class TimeTrackingApi(context: Context) {
    private val auth = AuthSession(context)
    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()
    private val client = OkHttpClient.Builder()
        .cookieJar(auth)
        .build()

    fun login(email: String, password: String): JSONObject {
        val body = JSONObject()
            .put("email", email)
            .put("password", password)
            .toString()
            .toRequestBody(jsonMediaType)
        val response = client.newCall(
            Request.Builder()
                .url(auth.serverUrl() + "/api/auth/login")
                .post(body)
                .build()
        ).execute()
        val text = response.body?.string().orEmpty()
        val json = JSONObject(if (text.isBlank()) "{}" else text)
        if (!response.isSuccessful) throw ApiException(response.code, json.optString("error"))
        auth.setCsrfToken(json.optString("csrfToken"))
        return json
    }

    fun verifyTotp(code: String): JSONObject {
        val body = JSONObject().put("code", code).toString().toRequestBody(jsonMediaType)
        val response = client.newCall(
            Request.Builder()
                .url(auth.serverUrl() + "/api/auth/totp/verify")
                .post(body)
                .header("X-CSRF-Token", auth.csrfToken())
                .build()
        ).execute()
        val json = JSONObject(response.body?.string().orEmpty().ifBlank { "{}" })
        if (!response.isSuccessful) throw ApiException(response.code, json.optString("error"))
        return json
    }

    fun challenge(deviceId: String, tagId: String): JSONObject {
        val body = JSONObject()
            .put("deviceId", deviceId)
            .put("tagId", tagId)
            .toString()
            .toRequestBody(jsonMediaType)
        val response = mutation("POST", "/api/time-tracking/nfc/challenge", body)
        val json = JSONObject(response.body?.string().orEmpty().ifBlank { "{}" })
        if (!response.isSuccessful) throw ApiException(response.code, json.optString("error"))
        return json
    }

    fun submitEvent(payload: JSONObject): JSONObject {
        val eventType = payload.optString("eventType")
        val path = when (eventType) {
            "check_in" -> "/api/time-tracking/events/check-in"
            "break_start" -> "/api/time-tracking/events/break-start"
            "break_end" -> "/api/time-tracking/events/break-end"
            "check_out" -> "/api/time-tracking/events/check-out"
            else -> throw IllegalArgumentException("Ungültiger Ereignistyp")
        }
        val response = mutation("POST", path, payload.toString().toRequestBody(jsonMediaType))
        val json = JSONObject(response.body?.string().orEmpty().ifBlank { "{}" })
        if (!response.isSuccessful) throw ApiException(response.code, json.optString("error"))
        return json
    }

    fun syncBatch(operations: JSONArray): JSONObject {
        val body = JSONObject().put("operations", operations).toString().toRequestBody(jsonMediaType)
        val response = mutation("POST", "/api/time-tracking/sync/batch", body)
        val json = JSONObject(response.body?.string().orEmpty().ifBlank { "{}" })
        if (!response.isSuccessful) throw ApiException(response.code, json.optString("error"))
        return json
    }

    private fun mutation(method: String, path: String, body: okhttp3.RequestBody): Response {
        val builder = Request.Builder()
            .url(auth.serverUrl() + path)
            .header("X-CSRF-Token", auth.csrfToken())
        val deviceId = auth.deviceId()
        val deviceToken = auth.deviceToken()
        if (deviceId.isNotBlank()) builder.header("X-Device-Id", deviceId)
        if (deviceToken.isNotBlank()) builder.header("X-Device-Token", deviceToken)
        val request = if (method == "POST") builder.post(body).build() else builder.build()
        return client.newCall(request).execute()
    }

    class ApiException(val httpStatus: Int, message: String) : Exception(message)
}
