# Sea Bunny

Tu amiguito con IA en un rincón de mar. App web instalable (PWA) en https://sea-bunny.vercel.app

- `index.html`, `app.js`: la app (personaje animado, voz, mantener pulsado para hablar)
- `api/chat.js`: el cerebro (Gemini gratis con búsqueda en Google; Groq como alternativa)
- `api/icon.js`: iconos PNG para instalar la app
- `android/`: prototipo nativo Android (Kotlin), aún no publicado

## Configuración en Vercel
Variable de entorno `GEMINI_API_KEY` (gratis en Google AI Studio). Opcional: `GROQ_API_KEY`.
Cada push a `main` publica la app automáticamente.
