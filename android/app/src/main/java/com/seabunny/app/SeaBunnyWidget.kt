package com.seabunny.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews

/** Widget de la pantalla de inicio: muestra el estado de Sea Bunny y al tocarlo abre la app escuchando. */
class SeaBunnyWidget : AppWidgetProvider() {

    override fun onUpdate(context: Context, manager: AppWidgetManager, appWidgetIds: IntArray) {
        val views = buildViews(context, Prefs(context).lastMood)
        appWidgetIds.forEach { manager.updateAppWidget(it, views) }
    }

    companion object {
        private fun buildViews(context: Context, mood: Mood): RemoteViews {
            val views = RemoteViews(context.packageName, R.layout.widget_sea_bunny)
            views.setImageViewResource(R.id.widget_bunny, mood.drawable)

            val intent = Intent(context, MainActivity::class.java)
                .putExtra(MainActivity.EXTRA_LISTEN, true)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            val pending = PendingIntent.getActivity(
                context,
                0,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            views.setOnClickPendingIntent(R.id.widget_root, pending)
            return views
        }

        /** Actualiza todos los widgets con el estado actual. */
        fun refresh(context: Context, mood: Mood) {
            val manager = AppWidgetManager.getInstance(context)
            val ids = manager.getAppWidgetIds(ComponentName(context, SeaBunnyWidget::class.java))
            if (ids.isNotEmpty()) manager.updateAppWidget(ids, buildViews(context, mood))
        }
    }
}
