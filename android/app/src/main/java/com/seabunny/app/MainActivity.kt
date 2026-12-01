package com.seabunny.app

import android.content.ActivityNotFoundException
import android.content.Intent
import android.os.BatteryManager
import android.os.Bundle
import android.provider.AlarmClock
import android.speech.RecognizerIntent
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.IOException
import java.util.Calendar
import java.util.Locale

class MainActivity : ComponentActivity(), TextToSpeech.OnInitListener {

    companion object {
        const val EXTRA_LISTEN = "com.seabunny.app.LISTEN"
        private const val HISTORY_TURNS = 12
        private const val GREETING = "Toca a Sea Bunny para hablar"
    }

    private lateinit var prefs: Prefs
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private val history = mutableListOf<Turn>()
    private var restJob: Job? = null

    /** Emoción que se muestra cuando Sea Bunny termina de hablar. */
    private var emotionAfterSpeech = Mood.IDLE

    private var mood by mutableStateOf(Mood.IDLE)
    private var bubble by mutableStateOf(GREETING)
    private var busy by mutableStateOf(false)
    private var showSettings by mutableStateOf(false)

    private val speechLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val text = result.data
                ?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
                ?.firstOrNull()
            if (result.resultCode == RESULT_OK && !text.isNullOrBlank()) {
                ask(text)
            } else {
                busy = false
                bubble = GREETING
                setMood(restingMood())
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        prefs = Prefs(this)
        tts = TextToSpeech(this, this)
        setMood(restingMood())

        setContent {
            SeaBunnyTheme {
                SeaBunnyScreen(
                    mood = mood,
                    bubble = bubble,
                    busy = busy,
                    onTalk = ::listen,
                    onSettings = { showSettings = true },
                )
                if (showSettings) {
                    SettingsDialog(
                        initialKey = prefs.apiKey,
                        initialModel = prefs.model,
                        onSave = { key, model ->
                            prefs.apiKey = key
                            prefs.model = model
                            showSettings = false
                            bubble = "¡Listo! $GREETING"
                        },
                        onDismiss = { showSettings = false },
                    )
                }
            }
        }

        if (prefs.apiKey.isBlank()) {
            bubble = "¡Hola! Soy Sea Bunny. Primero pega tu clave de Gemini en Ajustes."
            showSettings = true
        } else if (savedInstanceState == null) {
            handleIntent(intent)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleIntent(intent)
    }

    override fun onResume() {
        super.onResume()
        if (!busy && mood != Mood.TALKING) setMood(restingMood())
    }

    override fun onDestroy() {
        tts?.stop()
        tts?.shutdown()
        super.onDestroy()
    }

    /** Si venimos del widget, empezamos a escuchar directamente. */
    private fun handleIntent(intent: Intent?) {
        if (intent == null) return
        if (intent.getBooleanExtra(EXTRA_LISTEN, false)) {
            intent.removeExtra(EXTRA_LISTEN)
            listen()
        }
    }

    // ---------- Voz: escuchar ----------

    private fun listen() {
        if (busy) return
        if (prefs.apiKey.isBlank()) {
            showSettings = true
            return
        }
        tts?.stop()
        restJob?.cancel()
        busy = true
        setMood(Mood.LISTENING)
        bubble = "Te escucho…"

        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "es-ES")
            .putExtra(RecognizerIntent.EXTRA_PROMPT, "Habla con Sea Bunny")
        try {
            speechLauncher.launch(intent)
        } catch (e: ActivityNotFoundException) {
            busy = false
            setMood(Mood.CONFUSED)
            bubble = "No encuentro el reconocimiento de voz. Instala o actualiza la app de Google."
        }
    }

    // ---------- Cerebro: preguntar a Gemini ----------

    private fun ask(userText: String) {
        busy = true
        setMood(Mood.THINKING)
        bubble = "“$userText”"

        lifecycleScope.launch {
            val result = runCatching {
                withContext(Dispatchers.IO) {
                    GeminiClient.ask(prefs.apiKey, prefs.model, history.toList(), userText)
                }
            }

            result.onSuccess { reply ->
                history += Turn("user", userText)
                history += Turn("model", reply.text)
                while (history.size > HISTORY_TURNS) history.removeAt(0)

                val didAction = performAction(reply.action)
                emotionAfterSpeech = if (didAction) Mood.REMINDER else Mood.fromEmotion(reply.emotion)
                bubble = reply.text
                busy = false
                speak(reply.text)
            }

            result.onFailure { error ->
                busy = false
                setMood(Mood.CONFUSED)
                bubble = errorMessage(error)
                scheduleRest()
            }
        }
    }

    private fun errorMessage(error: Throwable): String = when {
        error is GeminiException && (error.code == 400 || error.code == 401 || error.code == 403) ->
            "Mi clave de Gemini no funciona. Revísala en Ajustes."
        error is GeminiException && error.code == 404 ->
            "No encuentro ese modelo. Cambia el nombre del modelo en Ajustes."
        error is GeminiException && error.code == 429 ->
            "He llegado al límite gratuito por ahora. Prueba otra vez en un rato."
        error is GeminiException ->
            "Gemini ha fallado (error ${error.code}). Inténtalo de nuevo."
        error is IOException ->
            "No tengo conexión a internet."
        else ->
            "Me he liado un poco. ¿Me lo repites?"
    }

    // ---------- Agente: acciones en el móvil ----------

    /** Crea temporizadores y alarmas en la app de reloj del móvil. Devuelve true si lo hizo. */
    private fun performAction(action: BunnyAction?): Boolean {
        if (action == null) return false
        val label = action.label ?: "Sea Bunny"
        val intent = when (action.type) {
            "timer" -> action.seconds?.takeIf { it > 0 }?.let { seconds ->
                Intent(AlarmClock.ACTION_SET_TIMER)
                    .putExtra(AlarmClock.EXTRA_LENGTH, seconds)
                    .putExtra(AlarmClock.EXTRA_MESSAGE, label)
                    .putExtra(AlarmClock.EXTRA_SKIP_UI, true)
            }
            "alarm" -> action.hour?.takeIf { it in 0..23 }?.let { hour ->
                Intent(AlarmClock.ACTION_SET_ALARM)
                    .putExtra(AlarmClock.EXTRA_HOUR, hour)
                    .putExtra(AlarmClock.EXTRA_MINUTES, (action.minute ?: 0).coerceIn(0, 59))
                    .putExtra(AlarmClock.EXTRA_MESSAGE, label)
                    .putExtra(AlarmClock.EXTRA_SKIP_UI, true)
            }
            else -> null
        } ?: return false

        return try {
            startActivity(intent)
            true
        } catch (e: ActivityNotFoundException) {
            false
        } catch (e: SecurityException) {
            false
        }
    }

    // ---------- Voz: hablar ----------

    override fun onInit(status: Int) {
        val engine = tts ?: return
        if (status != TextToSpeech.SUCCESS) return
        val lang = engine.setLanguage(Locale("es", "ES"))
        ttsReady = lang != TextToSpeech.LANG_MISSING_DATA && lang != TextToSpeech.LANG_NOT_SUPPORTED
        engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {
                runOnUiThread { setMood(Mood.TALKING) }
            }

            override fun onDone(utteranceId: String?) {
                runOnUiThread {
                    setMood(emotionAfterSpeech)
                    scheduleRest()
                }
            }

            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) {
                runOnUiThread {
                    setMood(emotionAfterSpeech)
                    scheduleRest()
                }
            }
        })
    }

    private fun speak(text: String) {
        val engine = tts
        if (engine != null && ttsReady) {
            engine.speak(text, TextToSpeech.QUEUE_FLUSH, null, "seabunny-${System.currentTimeMillis()}")
        } else {
            // Sin voz instalada: mostramos la emoción y el texto igualmente.
            setMood(emotionAfterSpeech)
            scheduleRest()
        }
    }

    // ---------- Estados ----------

    /** Tras unos segundos mostrando la emoción, Sea Bunny vuelve a su estado de reposo. */
    private fun scheduleRest() {
        restJob?.cancel()
        restJob = lifecycleScope.launch {
            delay(6_000)
            if (!busy && mood != Mood.TALKING) setMood(restingMood())
        }
    }

    /** Reposo: cansado si queda poca batería, dormido de noche y tranquilo el resto del tiempo. */
    private fun restingMood(): Mood {
        val battery = (getSystemService(BATTERY_SERVICE) as? BatteryManager)
            ?.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY) ?: 100
        val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
        return when {
            battery in 1..15 -> Mood.LOW_BATTERY
            hour >= 23 || hour < 7 -> Mood.SLEEPING
            else -> Mood.IDLE
        }
    }

    private fun setMood(newMood: Mood) {
        mood = newMood
        prefs.lastMood = newMood
        SeaBunnyWidget.refresh(this, newMood)
    }
}
