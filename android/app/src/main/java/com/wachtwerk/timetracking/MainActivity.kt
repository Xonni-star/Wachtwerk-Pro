package com.wachtwerk.timetracking

import android.app.PendingIntent
import android.content.Intent
import android.nfc.NfcAdapter
import android.nfc.Tag
import android.os.Bundle
import android.view.View
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.EditText
import android.widget.Spinner
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.lifecycle.lifecycleScope
import com.wachtwerk.timetracking.api.TimeTrackingApi
import com.wachtwerk.timetracking.auth.AuthSession
import com.wachtwerk.timetracking.nfc.NfcReader
import com.wachtwerk.timetracking.nfc.SecureTagReader
import com.wachtwerk.timetracking.offline.SyncQueue
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.time.Instant
import java.util.UUID

class MainActivity : AppCompatActivity() {
    private var nfcAdapter: NfcAdapter? = null
    private lateinit var auth: AuthSession

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        auth = AuthSession(this)

        val serverUrl = findViewById<EditText>(R.id.serverUrl)
        val email = findViewById<EditText>(R.id.email)
        val password = findViewById<EditText>(R.id.password)
        val totp = findViewById<EditText>(R.id.totpCode)
        val deviceId = findViewById<EditText>(R.id.deviceId)
        val deviceToken = findViewById<EditText>(R.id.deviceToken)
        val status = findViewById<TextView>(R.id.statusText)
        val eventType = findViewById<Spinner>(R.id.eventType)
        val tagType = findViewById<Spinner>(R.id.tagType)

        serverUrl.setText(auth.serverUrl())
        deviceId.setText(auth.deviceId())
        deviceToken.setText(auth.deviceToken())
        eventType.adapter = ArrayAdapter(
            this,
            android.R.layout.simple_spinner_dropdown_item,
            listOf("check_in", "break_start", "break_end", "check_out")
        )
        tagType.adapter = ArrayAdapter(
            this,
            android.R.layout.simple_spinner_dropdown_item,
            listOf("standard", "secure")
        )

        findViewById<Button>(R.id.loginButton).setOnClickListener {
            auth.setServerUrl(serverUrl.text.toString())
            auth.setDevice(deviceId.text.toString().trim(), deviceToken.text.toString().trim())
            lifecycleScope.launch {
                try {
                    val response = withContext(Dispatchers.IO) {
                        TimeTrackingApi(this@MainActivity).login(email.text.toString().trim(), password.text.toString())
                    }
                    status.text = if (response.optString("totpRequired") == "setup" || response.optString("totpRequired") == "verify") {
                        "Anmeldung erfolgreich; TOTP bestätigen."
                    } else {
                        "Angemeldet."
                    }
                } catch (error: Exception) {
                    status.text = "Anmeldung fehlgeschlagen: ${error.message}"
                }
            }
        }

        findViewById<Button>(R.id.totpButton).setOnClickListener {
            lifecycleScope.launch {
                try {
                    withContext(Dispatchers.IO) {
                        TimeTrackingApi(this@MainActivity).verifyTotp(totp.text.toString().trim())
                    }
                    status.text = "TOTP bestätigt."
                } catch (error: Exception) {
                    status.text = "TOTP fehlgeschlagen: ${error.message}"
                }
            }
        }

        findViewById<Button>(R.id.syncButton).setOnClickListener {
            lifecycleScope.launch {
                val count = withContext(Dispatchers.IO) { SyncQueue.count(this@MainActivity) }
                status.text = "$count Offline-Operation(en) wartend."
            }
        }

        nfcAdapter = NfcAdapter.getDefaultAdapter(this)
        if (nfcAdapter == null) status.text = "Dieses Gerät besitzt kein NFC-Modul."
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (NfcAdapter.ACTION_TAG_DISCOVERED == intent.action ||
            NfcAdapter.ACTION_TECH_DISCOVERED == intent.action
        ) {
            val tag = intent.getParcelableExtra<Tag>(NfcAdapter.EXTRA_TAG)
            handleTag(tag)
        }
    }

    override fun onResume() {
        super.onResume()
        val intent = Intent(this, javaClass).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val pending = PendingIntent.getActivity(
            this,
            0,
            intent,
            PendingIntent.FLAG_MUTABLE
        )
        nfcAdapter?.enableForegroundDispatch(this, pending, null, null)
    }

    override fun onPause() {
        nfcAdapter?.disableForegroundDispatch(this)
        super.onPause()
    }

    private fun handleTag(tag: Tag?) {
        val tagId = NfcReader.readTagId(tag)
        if (tagId.isBlank()) {
            findViewById<TextView>(R.id.statusText).text = "NFC-Tag konnte nicht gelesen werden."
            return
        }
        val eventType = findViewById<Spinner>(R.id.eventType).selectedItem.toString()
        val tagType = findViewById<Spinner>(R.id.tagType).selectedItem.toString()
        val deviceId = findViewById<EditText>(R.id.deviceId).text.toString().trim()
        val operationId = UUID.randomUUID().toString()
        val payload = JSONObject()
            .put("operationId", operationId)
            .put("sequenceNo", System.currentTimeMillis())
            .put("deviceId", deviceId)
            .put("tagId", tagId)
            .put("eventType", eventType)
            .put("clientTime", Instant.now().toString())

        lifecycleScope.launch {
            try {
                if (tagType == "secure") {
                    val challenge = withContext(Dispatchers.IO) {
                        TimeTrackingApi(this@MainActivity).challenge(deviceId, tagId)
                    }
                    val deviceToken = auth.deviceToken()
                    if (deviceToken.isBlank()) throw IllegalStateException("Gerätesekret fehlt")
                    payload
                        .put("challengeId", challenge.optString("challengeId"))
                        .put("secureProof", SecureTagReader.proof(deviceToken, challenge.optString("nonce")))
                }
                val response = withContext(Dispatchers.IO) {
                    TimeTrackingApi(this@MainActivity).submitEvent(payload)
                }
                findViewById<TextView>(R.id.statusText).text =
                    "Server bestätigt: ${response.optString("state")} · ${response.optString("eventId")}"
            } catch (error: TimeTrackingApi.ApiException) {
                if (tagType == "standard" && error.httpStatus >= 500) {
                    withContext(Dispatchers.IO) { SyncQueue.enqueue(this@MainActivity, operationId, payload) }
                    findViewById<TextView>(R.id.statusText).text =
                        "Offline gespeichert. Späterer Server-Sync erforderlich."
                } else {
                    findViewById<TextView>(R.id.statusText).text =
                        "Buchung nicht bestätigt: ${error.message}"
                }
            } catch (error: Exception) {
                if (tagType == "standard") {
                    withContext(Dispatchers.IO) { SyncQueue.enqueue(this@MainActivity, operationId, payload) }
                    findViewById<TextView>(R.id.statusText).text =
                        "Offline gespeichert. Späterer Server-Sync erforderlich."
                } else {
                    findViewById<TextView>(R.id.statusText).text =
                        "Sicherer Tag wurde nicht serverbestätigt; kein Offline-Event ohne gültige Challenge erzeugt."
                }
            }
        }
    }
}
