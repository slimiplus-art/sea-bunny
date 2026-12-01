package com.seabunny.app

import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

val Cream = Color(0xFFFBF3E6)
val Orange = Color(0xFFFBAE5C)
val Brown = Color(0xFF5A4545)

@Composable
fun SeaBunnyTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = Orange,
            onPrimary = Brown,
            background = Color.Black,
            surface = Color(0xFF1C1A1A),
            onSurface = Cream,
            onBackground = Cream,
        ),
        content = content,
    )
}

@Composable
fun SeaBunnyScreen(
    mood: Mood,
    bubble: String,
    busy: Boolean,
    onTalk: () -> Unit,
    onSettings: () -> Unit,
) {
    Box(
        Modifier
            .fillMaxSize()
            .background(Color.Black)
            .systemBarsPadding()
    ) {
        TextButton(
            onClick = onSettings,
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(8.dp),
        ) {
            Text("Ajustes", color = Cream.copy(alpha = 0.6f))
        }

        Column(
            Modifier
                .fillMaxSize()
                .padding(horizontal = 28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            BunnyImage(mood = mood, onTap = onTalk)

            Spacer(Modifier.height(24.dp))

            Text(
                text = bubble,
                color = Cream,
                fontSize = 20.sp,
                lineHeight = 28.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth(),
            )

            Spacer(Modifier.height(40.dp))

            Button(
                onClick = onTalk,
                enabled = !busy,
                shape = RoundedCornerShape(50),
                colors = ButtonDefaults.buttonColors(
                    containerColor = Orange,
                    contentColor = Brown,
                    disabledContainerColor = Orange.copy(alpha = 0.3f),
                    disabledContentColor = Brown,
                ),
                modifier = Modifier.height(56.dp),
            ) {
                Text(
                    if (busy) "Un momento…" else "Hablar",
                    fontSize = 18.sp,
                    modifier = Modifier.padding(horizontal = 24.dp),
                )
            }
        }
    }
}

/** Sea Bunny con animación de respiración y saltitos según el estado. */
@Composable
private fun BunnyImage(mood: Mood, onTap: () -> Unit) {
    val transition = rememberInfiniteTransition(label = "bunny")
    val sleeping = mood == Mood.SLEEPING || mood == Mood.LOW_BATTERY
    val lively = mood == Mood.HAPPY || mood == Mood.NOTIFICATION ||
        mood == Mood.TALKING || mood == Mood.REMINDER

    val scale by transition.animateFloat(
        initialValue = 1f,
        targetValue = if (sleeping) 1.025f else 1.045f,
        animationSpec = infiniteRepeatable(
            animation = tween(if (sleeping) 2400 else 1400, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "breath",
    )
    val hop by transition.animateFloat(
        initialValue = 0f,
        targetValue = if (lively) -16f else 0f,
        animationSpec = infiniteRepeatable(
            animation = tween(420, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "hop",
    )

    Crossfade(targetState = mood, label = "mood") { current ->
        Image(
            painter = painterResource(current.drawable),
            contentDescription = "Sea Bunny ${current.label}",
            modifier = Modifier
                .size(280.dp)
                .graphicsLayer {
                    scaleX = scale
                    scaleY = scale
                    translationY = hop * density
                }
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                    onClick = onTap,
                ),
        )
    }
}

@Composable
fun SettingsDialog(
    initialKey: String,
    initialModel: String,
    onSave: (key: String, model: String) -> Unit,
    onDismiss: () -> Unit,
) {
    var key by remember { mutableStateOf(initialKey) }
    var model by remember { mutableStateOf(initialModel) }
    val uriHandler = LocalUriHandler.current

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Ajustes de Sea Bunny") },
        text = {
            Column {
                Text("Pega tu clave gratuita de Gemini. Se guarda solo en este móvil.")
                TextButton(onClick = { uriHandler.openUri("https://aistudio.google.com/apikey") }) {
                    Text("Conseguir clave en Google AI Studio")
                }
                OutlinedTextField(
                    value = key,
                    onValueChange = { key = it },
                    label = { Text("Clave API de Gemini") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(12.dp))
                OutlinedTextField(
                    value = model,
                    onValueChange = { model = it },
                    label = { Text("Modelo") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        },
        confirmButton = {
            TextButton(
                onClick = { onSave(key.trim(), model.trim().ifBlank { DEFAULT_MODEL }) },
                enabled = key.isNotBlank(),
            ) { Text("Guardar") }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("Cancelar") }
        },
    )
}
