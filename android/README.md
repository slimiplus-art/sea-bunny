# Sea Bunny 🐚

Tu mascota-asistente con IA para Android. Le hablas, te responde con voz y cambia de
emoción. Vive en una app y en un widget de la pantalla de inicio.

## Qué hace

- **Escucha y habla en español** (reconocimiento de voz y voz del propio móvil).
- **Piensa con Gemini**, gratis, con tu propia clave de Google AI Studio.
- **10 estados**: tranquilo, escuchando, pensando, hablando, contento, sorprendido,
  recordatorio, durmiendo (de 23:00 a 7:00), cansado (batería ≤ 15 %) y confundido.
- **Hace cosas**: "pon un temporizador de 10 minutos" o "despiértame a las 7:30" crean
  el temporizador o la alarma en la app Reloj.
- **Widget**: Sea Bunny en tu pantalla de inicio; tócalo y empieza a escucharte.
- Recuerda los últimos 6 intercambios de la conversación mientras la app está abierta.

## Instalarla en tu móvil (una sola vez, ~30 min)

1. **Instala Android Studio** (gratis): https://developer.android.com/studio
2. **Descomprime** `SeaBunny.zip` en una carpeta.
3. En Android Studio: **File → Open** y elige la carpeta `SeaBunny`.
   La primera vez descarga cosas durante unos minutos (barra de abajo). Si te propone
   actualizar Gradle o el plugin de Android, acepta.
4. **Prepara el móvil**:
   - Ajustes → Información del teléfono → pulsa 7 veces en **Número de compilación**.
   - Ajustes → Sistema → Opciones de desarrollador → activa **Depuración USB**.
   - Conecta el móvil al ordenador con el cable y acepta el aviso en el móvil.
5. Arriba en Android Studio elige tu móvil y pulsa **Run ▶**. Sea Bunny se instala y se abre.
6. **Consigue tu clave gratis** en https://aistudio.google.com/apikey y pégala en
   **Ajustes** dentro de la app.
7. **Añade el widget**: mantén pulsada la pantalla de inicio → Widgets → Sea Bunny.

## Si algo falla

| Mensaje de Sea Bunny | Qué hacer |
| --- | --- |
| "Mi clave de Gemini no funciona" | Vuelve a copiar la clave desde AI Studio |
| "No encuentro ese modelo" | En Ajustes, pon un modelo que aparezca en AI Studio (p. ej. un Gemini Flash) |
| "He llegado al límite gratuito" | Espera un rato: el tier gratuito tiene límite por minuto y por día |
| "No encuentro el reconocimiento de voz" | Instala o actualiza la app de Google |
| No habla, solo escribe | Ajustes del móvil → Salida de texto a voz → instala la voz en español |

Nota de privacidad: con el tier gratuito, Google puede usar las conversaciones para mejorar
sus productos. No le cuentes datos sensibles.

## Estructura

```
app/src/main/java/com/seabunny/app/
  MainActivity.kt    flujo: escuchar → pensar → hablar → emoción → reposo
  GeminiClient.kt    llamada a la API de Gemini y personalidad de Sea Bunny
  SeaBunnyScreen.kt  pantalla, animaciones y ajustes
  SeaBunnyWidget.kt  widget de la pantalla de inicio
  Mood.kt            los 10 estados
  Prefs.kt           clave, modelo y último estado
app/src/main/res/drawable-nodpi/mood_*.png   los dibujos de Sea Bunny
```

Para cambiar su personalidad, edita el texto de `systemPrompt()` en `GeminiClient.kt`.

Licencia MIT.
