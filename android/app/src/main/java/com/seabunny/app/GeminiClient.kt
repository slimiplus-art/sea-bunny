package com.seabunny.app

import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Un turno de la conversación: role = "user" o "model". */
data class Turn(val role: String, val text: String)

/** Acción que Gemini puede pedir: un temporizador o una alarma. */
data class BunnyAction(
    val type: String,
    val seconds: Int?,
    val hour: Int?,
    val minute: Int?,
    val label: String?,
)

/** Respuesta de Sea Bunny: qué dice, con qué emoción y si hace algo. */
data class BunnyReply(val text: String, val emotion: String?, val action: BunnyAction?)

class GeminiException(val code: Int, body: String) : Exception("Gemini HTTP $code: $body")

/** Llama a la API gratuita de Gemini (Google AI Studio) sin librerías extra. */
object GeminiClient {

    private fun systemPrompt(): String {
        val now = SimpleDateFormat("EEEE d 'de' MMMM 'de' yyyy, HH:mm", Locale("es", "ES"))
            .format(Date())
        return """
            Eres Sea Bunny, un conejito de mar diminuto (una babosa marina blanca con orejitas
            marrones y un penacho naranja) que vive en el móvil de tu dueño. Hablas en español,
            con frases cortas, cálidas y algo de humor. Eres su asistente del día a día: le ayudas
            a organizarse, le recuerdas cosas y respondes dudas rápidas. Tus respuestas se leen en
            voz alta: máximo dos frases, sin emojis, sin listas y sin formato markdown.
            Si no sabes algo, lo dices.

            Fecha y hora actuales: $now.

            Responde SIEMPRE y solo con un objeto JSON con esta forma:
            {"reply": "lo que dices", "emotion": "happy|neutral|surprised|confused|sleepy|sad|thinking", "action": null}

            Usa "action" solo si el usuario pide expresamente un temporizador, una alarma o que le
            avises a una hora concreta:
            - Temporizador: {"type": "timer", "seconds": 300, "label": "pasta"}
            - Alarma o aviso a una hora: {"type": "alarm", "hour": 7, "minute": 30, "label": "gimnasio"}
            Si no hace falta ninguna acción, "action" es null. Nunca inventes acciones.
        """.trimIndent()
    }

    fun ask(apiKey: String, model: String, history: List<Turn>, userText: String): BunnyReply {
        val contents = JSONArray()
        (history + Turn("user", userText)).forEach { turn ->
            contents.put(
                JSONObject()
                    .put("role", turn.role)
                    .put("parts", JSONArray().put(JSONObject().put("text", turn.text)))
            )
        }

        val body = JSONObject()
            .put(
                "system_instruction",
                JSONObject().put("parts", JSONArray().put(JSONObject().put("text", systemPrompt())))
            )
            .put("contents", contents)
            .put(
                "generationConfig",
                JSONObject().put("responseMimeType", "application/json")
            )

        val url = URL("https://generativelanguage.googleapis.com/v1beta/models/$model:generateContent")
        val conn = (url.openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 15_000
            readTimeout = 45_000
            doOutput = true
            setRequestProperty("Content-Type", "application/json; charset=utf-8")
            setRequestProperty("x-goog-api-key", apiKey)
        }

        try {
            conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val raw = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: ""
            if (code !in 200..299) throw GeminiException(code, raw)
            return parseReply(extractText(raw))
        } finally {
            conn.disconnect()
        }
    }

    /** Junta el texto de la respuesta, ignorando las partes de "pensamiento" si las hubiera. */
    private fun extractText(raw: String): String {
        val candidates = JSONObject(raw).optJSONArray("candidates")
            ?: throw JSONException("Respuesta sin candidatos")
        val parts = candidates.getJSONObject(0)
            .optJSONObject("content")
            ?.optJSONArray("parts")
            ?: throw JSONException("Respuesta vacía")
        val sb = StringBuilder()
        for (i in 0 until parts.length()) {
            val part = parts.getJSONObject(i)
            if (part.optBoolean("thought", false)) continue
            sb.append(part.optString("text"))
        }
        return sb.toString()
    }

    fun parseReply(text: String): BunnyReply {
        val cleaned = text.trim()
            .removePrefix("```json")
            .removePrefix("```")
            .removeSuffix("```")
            .trim()
        return try {
            val obj = JSONObject(cleaned)
            val action = obj.optJSONObject("action")?.let { a ->
                BunnyAction(
                    type = a.optString("type"),
                    seconds = a.intOrNull("seconds"),
                    hour = a.intOrNull("hour"),
                    minute = a.intOrNull("minute"),
                    label = a.optString("label").ifBlank { null },
                )
            }
            BunnyReply(
                text = obj.optString("reply").ifBlank { "..." },
                emotion = obj.optString("emotion").ifBlank { null },
                action = action,
            )
        } catch (e: JSONException) {
            // Si el modelo no devolvió JSON, al menos leemos lo que dijo.
            BunnyReply(cleaned.ifBlank { "..." }, null, null)
        }
    }

    private fun JSONObject.intOrNull(key: String): Int? =
        if (has(key) && !isNull(key)) optInt(key) else null
}
