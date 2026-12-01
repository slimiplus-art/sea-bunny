package com.seabunny.app

import androidx.annotation.DrawableRes

/** Los 10 estados de Sea Bunny, cada uno con su dibujo. */
enum class Mood(@DrawableRes val drawable: Int, val label: String) {
    IDLE(R.drawable.mood_idle, "tranquilo"),
    LISTENING(R.drawable.mood_listening, "escuchando"),
    THINKING(R.drawable.mood_thinking, "pensando"),
    TALKING(R.drawable.mood_talking, "hablando"),
    HAPPY(R.drawable.mood_happy, "contento"),
    NOTIFICATION(R.drawable.mood_notification, "sorprendido"),
    REMINDER(R.drawable.mood_reminder, "recordatorio"),
    SLEEPING(R.drawable.mood_sleeping, "durmiendo"),
    LOW_BATTERY(R.drawable.mood_low_battery, "cansado"),
    CONFUSED(R.drawable.mood_confused, "confundido");

    companion object {
        /** Traduce la emoción que devuelve Gemini a un estado de Sea Bunny. */
        fun fromEmotion(emotion: String?): Mood = when (emotion?.trim()?.lowercase()) {
            "happy" -> HAPPY
            "surprised" -> NOTIFICATION
            "confused" -> CONFUSED
            "sleepy" -> SLEEPING
            "sad", "tired" -> LOW_BATTERY
            "thinking" -> THINKING
            else -> IDLE
        }

        fun fromName(name: String?): Mood = entries.firstOrNull { it.name == name } ?: IDLE
    }
}
