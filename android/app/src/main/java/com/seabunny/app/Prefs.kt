package com.seabunny.app

import android.content.Context

const val DEFAULT_MODEL = "gemini-flash-latest"

/** Ajustes guardados en el móvil: clave de Gemini, modelo y último estado (para el widget). */
class Prefs(context: Context) {
    private val sp = context.applicationContext
        .getSharedPreferences("seabunny", Context.MODE_PRIVATE)

    var apiKey: String
        get() = sp.getString("api_key", "") ?: ""
        set(value) = sp.edit().putString("api_key", value.trim()).apply()

    var model: String
        get() = sp.getString("model", DEFAULT_MODEL)?.ifBlank { DEFAULT_MODEL } ?: DEFAULT_MODEL
        set(value) = sp.edit().putString("model", value.trim()).apply()

    var lastMood: Mood
        get() = Mood.fromName(sp.getString("last_mood", null))
        set(value) = sp.edit().putString("last_mood", value.name).apply()
}
