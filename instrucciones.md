# N1 NEXUS VIP — Guía del bot, arranque y despliegue en producción

Documento operativo del proyecto `bot-test_nexus_02_3205956494`.
Explica cómo está construido el bot, cómo iniciarlo en local y cómo publicarlo en Hostinger.

> **Advertencia de producción:** este bot necesita un proceso Node activo 24/7 y WebSockets entrantes para el panel. Los planes **Web/Cloud compartidos de Hostinger no lo permiten** (suspenden el proceso sin tráfico, no aceptan WebSockets entrantes y no soportan bots/workers permanentes). Para producción real se necesita **Hostinger VPS**. En este documento se explica el intento en compartido, pero se marca claramente como no apto.

---

## Índice

1. [Cómo está hecho el bot](#1-cómo-está-hecho-el-bot)
2. [Cómo iniciarlo en local](#2-cómo-iniciarlo-en-local)
3. [Preparación antes de producción](#3-preparación-antes-de-producción)
4. [Despliegue en Hostinger Web/Cloud compartido](#4-despliegue-en-hostinger-webcloud-compartido)
5. [Despliegue recomendado en Hostinger VPS](#5-despliegue-recomendado-en-hostinger-vps)
6. [Operación, comandos y solución de problemas](#6-operación-comandos-y-solución-de-problemas)
7. [Checklist final](#7-checklist-final)
8. [Anexos](#8-anexos)

---

## 1. Cómo está hecho el bot

### 1.1 Stack real

| Componente | Tecnología | Uso |
|---|---|---|
| Runtime | Node.js 20/22 LTS | Ejecuta el backend |
| Servidor HTTP | Express 5 | Rutas, panel, API y archivos estáticos |
| Tiempo real | Socket.IO 4 | Panel en vivo y eventos del bot |
| WhatsApp | `@whiskeysockets/baileys` v7 | Conexión directa a WhatsApp Web, sin navegador ni Puppeteer |
| IA primaria | Google Gemini (`gemini-2.0-flash`) | Respuestas automáticas y refinado de borradores |
| IA de respaldo | Mistral (`mistral-tiny`) | Fallback si Gemini falla o no está configurado |
| Persistencia | Archivos JSON planos | Sin MySQL, sin Redis, sin XAMPP |
| Sesión web | `express-session` | Login del panel |
| Frontend | HTML/CSS/JS vanilla | `public/index.html`, `public/login.html` |
| Proceso | Node + PM2 en VPS | Una sola instancia |

No hay build, ni test, ni lint. El código es CommonJS (`"type": "commonjs"`).

> `todobot.md` es un análisis anterior (Mistral como única IA, puerto 3000, sin login). Esta guía refleja el código actual.

### 1.2 Archivos principales

| Archivo | Qué contiene |
|---|---|
| `server.js` | Todo el backend: Express, Socket.IO, Baileys, IA, locks, rutas y persistencia |
| `public/index.html` | Panel de control completo (contactos, chat, textos, configuración) |
| `public/login.html` | Pantalla de acceso |
| `public/muestra/index.html` | Diseño de muestra, no se usa en producción |
| `bot-knowledge.json` | Prompt del sistema, planes, FAQ, guías y URLs estratégicas |
| `contacts.json` | Contactos, `botEnabled`, `unreadCount`, notas y último mensaje |
| `conversations/` | Un archivo JSON por contacto con historial completo, resumen acumulado y nota para la IA |
| `database/settings.json` | Configuración del negocio y del bot |
| `database/saved-contacts.json` | Contactos guardados por el operador |
| `database/predefined-texts.json` | Textos rápidos |
| `database/call-log.json` | Registro de llamadas (la UI existe, pero no hay detector de llamadas) |
| `database/appointments.json` | Citas, bloqueos, borradores y metadatos del resumen diario |
| `database/scheduled-replies.json` | Respuestas programadas por contacto para cuando el cliente vuelve |
| `auth_info/` | Credenciales de sesión de WhatsApp (Baileys) |
| `.env` | API keys, puerto y entorno |
| `.bot.lock` | Evita dos instancias simultáneas |
| `.deploy.marker` | Detecta una instancia nueva y apaga la vieja |

### 1.3 Arquitectura

```
WhatsApp
   |
   v
Baileys (@whiskeysockets/baileys)
   |
   v
server.js  --->  Gemini / Mistral  --->  Respuesta
   |                                        |
   |                                        v
   +----> conversations/ + contacts.json
   |
   +----> Socket.IO ---> public/index.html (panel)
   |
   +----> Express ---> /login, /api/*, /status
```

Todo corre en **un solo proceso**. Por eso el sistema de lock impide abrir dos instancias.

### 1.4 Flujo de un mensaje entrante

Código en `server.js:1100` (`sock.ev.on('messages.upsert', ...)`).

1. Solo se procesan eventos `notify`.
2. Se ignoran los mensajes propios (`msg.key.fromMe`).
3. Solo se aceptan chats privados `@c.us` o `@lid`.
4. `resolveNumber()` (`server.js:171`) convierte un LID en número de teléfono con tres intentos:
   - `remoteJidAlt`;
   - mapa en memoria `lidToPhoneMap`;
   - `sock.signalRepository.lidMapping.getPNForLID()`.
5. Se extrae el texto de `conversation`, `extendedTextMessage`, botones o listas. Si no hay texto, se guarda `[mensaje multimedia]`.
6. Se crea el mensaje, se emite por Socket.IO y se guarda en `conversations/<numero>.json` con historial completo.
7. Se actualiza el contacto con `upsertContact()`.
8. La IA toma el contexto del resumen acumulado más los últimos 10 mensajes del historial persistido.
   - El resumen se genera a partir de los 20 mensajes.
   - Después se actualiza cada 10 mensajes nuevos que salen de la ventana reciente.
   - Los mensajes manuales y de operador también entran al resumen.
9. Se comprueba `contactEnabled()` (`server.js:161`). Si el bot está desactivado para ese contacto, no responde.

10. Se intenta responder en cadena:
    - Gemini si existe `GOOGLE_API_KEY`;
    - Mistral si Gemini falla y existe `MISTRAL_API_KEY`;
    - respuestas por palabras clave (`getAutoReply()`) si ambas fallan.
11. Se envía la respuesta con `sock.sendMessage()`.
12. Se guarda como `type: "ai-reply"` y se emite al panel.

### 1.5 Flujos del operador

| Acción | Dónde | Qué hace |
|---|---|---|
| Enviar mensaje manual | `send-message` (`server.js:768`) | Envía texto por WhatsApp y lo guarda como `manual` |
| Enviar archivo | `send-media` (`server.js:795`) | Imagen, audio, video o documento en base64 |
| Refinar borrador | `submit-operator-draft` (`server.js:636`) | Toma una nota del operador y la convierte en mensaje final con Gemini/Mistral usando el contexto general, sin el último mensaje del cliente |
| Inyectar contexto | `operator-inject-context` (`server.js:756`) | Guarda contexto en `operatorContexts`, pero **hoy no se consume** en las respuestas |
| Activar/desactivar bot | `set-bot-enabled` (`server.js:607`) | Cambia `botEnabled` del contacto |
| Marcar leído | `mark-read` y `toggle-read-status` | Actualiza `unreadCount` |
| Notas | `update-contact-notes` | Guarda notas del contacto |
| Eliminar chat | `delete-chat` | Borra conversación, resumen y contacto |
| Regenerar resumen | `regenerate-summary` | Vuelve a resumir la conversación y actualiza el panel |

En **Operador + IA**, el panel ahora pide una “Nota para la IA”. Se excluye el último mensaje del cliente del contexto enviado al modelo, pero se conservan el resumen y los mensajes anteriores. Si el operador necesita referenciar ese último mensaje, debe pegarlo manualmente en la nota. El tono emocional se detecta desde la nota, no desde el mensaje excluido.

### 1.5.1 Agenda y citas

- Datos en `database/appointments.json`: `appointments`, `blocks`, `drafts` y `meta`.
- Preguntas y opciones en `database/settings.json`: `intakeQuestions`, `serviceQuestions` y `teachingQuestions`.
- Servicios: **Asesoría 30 min** y **Demo 30 min**.
- Zona horaria: `America/Bogota`; lunes a viernes de 09:00–12:00, solo mañana.
- Confirmación automática si el horario está libre.
- El cliente agenda por WhatsApp con un flujo guiado y preguntas numeradas.
- Menú inicial: 1. Asesoría, 2. Demo, 3. Conversar, 4. Tienda. Acepta número o palabra.
- El primer saludo o mensaje genérico recibe solo una bienvenida cálida, sin menú.
- El menú aparece en el siguiente mensaje y se envía una sola vez; los saludos posteriores reciben una respuesta natural.
- Si el primer mensaje es una pregunta concreta, la IA responde sin forzar el menú.
- Si el cliente expresa intención de conversar, tema emocional o sabiduría, la IA responde en modo conversación libre con el conocimiento existente.
- Asesoría y Demo hacen preguntas de negocio antes de elegir día y hora cuando el cliente inicia el agendamiento.
- Si el cliente pide explícitamente horarios o disponibilidad, se muestran directamente hasta 5 días con cantidad de cupos y luego todos los horarios libres del día. Estos mensajes no pasan por la IA.
- Conversar es solo por chat: tema → negocio → comodidad → conversación amigable → oferta de cita. Se conserva `explicacion` como alias antiguo.
- Los planes no se ofrecen en el chat libre; se explican en la Asesoría. Si preguntan por precios, se da una explicación breve de valor y se ofrece profundizar en una Asesoría.
- Cualquier `1`, `2`, `3` o `4` activa el flujo correspondiente aunque no exista un borrador previo; también se aceptan `uno`, `dos`, `tres`, `cuatro`, `1.`, `1)` y `opción 1`.
- Los submenús tienen máximo 5 opciones numeradas y usan “(Escribe 0 para volver)” como instrucción al pie. No se incluye “Ir al principio” como opción numerada.
- El cierre del flujo Conversar incluye “Hablar con un operador”; responde que un operador contactará al cliente y envía al dueño una solicitud con nombre y número.
- La opción 4 abre la tienda en WhatsApp: categorías, productos, imagen, variante, cantidad y confirmación. Es compra directa de un producto; no hay carrito en WhatsApp.
- Todos los productos del catálogo tienen precio cargado, se pueden agregar al carrito y pedir por WhatsApp y en el flujo de tienda. Si el dueño vuelve a marcar “Precio por confirmar” en `/admin`, el producto muestra “Precio por confirmar”, no se puede agregar al carrito ni pedir por WhatsApp y ofrece consultar con un operador.
- Los borradores del flujo de tienda se guardan en `database/store/chat-drafts.json` y vencen a las 2 horas.
- Las respuestas se guardan en el borrador y en la cita (`answers`), y se incluyen en el aviso al dueño.
- Los borradores de agendamiento activos vencen a las 2 horas; el menú principal se mantiene 24 horas.
- El cliente puede cancelar con `cancelar A-1001`; el reagendamiento queda para una fase posterior.
- El dueño consulta desde el self-chat del número del bot (573205956494) usando comandos que empiezan por `#`:
  - `#citas`, `#citas hoy`, `#citas mañana`, `#citas 2026-11-16`
  - `#citas pendientes`
  - `#disponibilidad [fecha] [asesoria|demo]`
  - `#cancelar A-1001`
  - `#bloquear 2026-11-16 14:00 15:00`
  - `#ayuda`
- Los mensajes del dueño no se guardan como conversación de cliente ni entran al resumen.
- Para autorizar números adicionales de dueño/operador, agregar `OWNER_PHONES=573...,573...` en `.env`.
- Recordatorios automáticos al cliente **24 h** y **1 h** antes.
- Resumen diario al dueño a las **08:00** hora Bogotá.
- El backup JSON incluye `appointments`.
- Pendiente para Fase 2: pestaña Agenda en el panel y sincronización con Google Calendar.

### 1.5.2 CTA y recordatorio de inactividad

- El CTA fijo de 4 opciones ya no se añade a las respuestas de IA. El cierre es contextual según el modo: `ENSEÑAR` pregunta si quiere verlo aplicado; `VENDER` ofrece Asesoría o Demo; `CONVERSAR` cierra con pregunta abierta.
- El menú fijo de 4 opciones solo aparece si el cliente escribe `menu`, `opciones` o `ayuda`.
- No se añade CTA si la respuesta ya contiene opciones numeradas, un menú, modo conversación libre o la instrucción “Responde con el número”.
- La IA no debe generar el menú principal ni el CTA; el sistema los envía por separado cuando corresponde.
- Cada mensaje de IA se clasifica como `CONVERSAR`, `ENSEÑAR` o `VENDER` mediante `flows/modeDetector.js`.
- `ENSEÑAR` usa `knowledge/teaching.json` con concepto → ejemplo → beneficio → siguiente paso.
- `CONVERSAR` no vende ni muestra menú. `VENDER` propone una acción concreta.
- El bot recuerda último modo, último tema, último producto y tipo de negocio; usa esa memoria solo si aporta y sin revelarla como ficha interna.
- Las respuestas generadas por IA se limitan a 3 líneas y 320 caracteres; se eliminan títulos, separadores y líneas vacías repetidas. El recorte conserva o añade una pregunta final.
- No existe versión larga del CTA.
- En los primeros mensajes la IA recibe la instrucción `MODO INICIAL`: máximo 2 líneas, sin explicaciones largas.
- El menú inicial se mantiene corto: “Asesoría — 30 min”, “Demo — 30 min”, “Conversar” y “Tienda”.
- Las preguntas guiadas terminan con una instrucción breve tipo “Responde 1–5.”.
- Los planes no se ofrecen de forma proactiva. Se explican en la Asesoría.
- Si el cliente pregunta por planes o precios, el bot da una explicación breve de valor y ofrece profundizar en una Asesoría.
- No se añade CTA en flujos activos de citas, mensajes manuales, recordatorios de citas ni comandos del dueño.
- Se omite en contextos emocionales detectados como `wisdom` o `mixed`.
- Se acepta número o palabra (`asesoria`, `demo`, `conversar`, `conversacion`, `tienda`; `explicacion` queda como alias antiguo).
- Si el cliente responde `sí`, `ok`, `agendar` o `dale`, se muestra el menú.
- El CTA se elimina del historial que se envía a la IA y del resumen para evitar que contamine la memoria.
- Recordatorio por inactividad:
  - A los **10 minutos** sin respuesta del cliente.
  - Una vez por mensaje del cliente.
  - Solo dentro de las últimas 24 horas.
  - No se envía con flujo activo, cita próxima, modo sabiduría/mixto, bot desactivado o desde el dueño.
- Configuración en `database/settings.json`: `customerCta.shortModeMessages` (solo para `MODO INICIAL`), `shortText` y `text` (ambos con el CTA de una línea).
- Actividad del cliente en `contacts.json`: `lastCustomerMessageAt` y `lastCtaReminderAt`.

### 1.5.3 Respuestas programadas

- Se configuran por contacto desde el botón de reloj del chat.
- Se guardan en `database/scheduled-replies.json`.
- Se envía un único mensaje programado.
- Opciones:
  - Texto de la respuesta.
  - Activa/inactiva.
  - Enviar en el próximo mensaje o después de 1 h, 6 h, 24 h o 7 días sin hablar.
  - Enviar una sola vez o cada vez que el cliente vuelva.
- Se envía cuando el cliente vuelve a escribir y se cumple el tiempo de inactividad.
- Reemplaza la respuesta normal de ese mensaje; no se suma IA ni CTA.
- No interrumpe un flujo activo de Asesoría, Demo o Conversar.
- Si es de una sola vez, queda inactiva después de enviarse.
- Admite `{{nombre}}` y `{{numero}}`.
- El backup JSON incluye `scheduledReplies`.

### 1.5.4 Nota para la IA

- Cada contacto puede tener una nota interna escrita por el operador.
- La nota se guarda en el mismo archivo del contacto, en el campo `aiNote`.
- Es independiente del resumen automático: regenerar el resumen no borra la nota.
- Se inyecta en cada respuesta de IA y en Operador + IA como contexto confidencial.
- La IA no debe citarla, revelarla ni mencionarla al cliente.
- Máximo 1000 caracteres.
- Se muestra en la tarjeta de resumen desplegada y se edita desde el modal.
- Se elimina al borrar o purgar la conversación.
- El backup JSON incluye `aiNotes`.

### 1.5.5 Configuración del agente

- Se edita desde **Configuración → Agente IA**.
- Se guarda en `database/settings.json` dentro de `agent`.
- Campos:
  - `name`: nombre visible del agente (máximo 40 caracteres).
  - `tone`: warm, professional, direct, consultative, empathetic.
  - `salesFocus`: low, balanced, high.
  - `responseLength`: very_short, short, medium, free.
  - `emojiLevel`: none, low, moderate.
  - `extraInstructions`: instrucciones adicionales, máximo 2000 caracteres.
- Se inyecta en todas las respuestas de IA y en Operador + IA.
- Las instrucciones adicionales tienen prioridad sobre el prompt base.
- No pueden desactivar las reglas fijas de seguridad, confidencialidad, no inventar información ni la política de planes.
- No se aplican a los menús deterministas de citas.
- No requiere reiniciar el bot.

### 1.5.6 Llamadas

- Configuración en `database/settings.json` dentro de `calls`.
- `calls.enabled: true` activa el rechazo automático de llamadas.
- `voiceMessage` se envía al rechazar una llamada de voz.
- `videoMessage` se envía al rechazar una videollamada.
- El evento `call` de Baileys se procesa solo para llamadas individuales, no grupales, y solo en estado `offer`.
- La llamada se rechaza con `sock.rejectCall()`.
- El mensaje se guarda en la conversación como respuesta de IA.
- Se registra la llamada en `database/call-log.json` con `number`, `name`, `isVideo` y `timestamp`.
- El panel recibe `call-logged` y actualiza la pestaña Llamadas.
- No se procesan llamadas offline para evitar responder a eventos viejos.

### 1.5.7 Notas de voz

- Las notas de voz se detectan como `audioMessage`.
- Se descargan con `downloadMediaMessage` de Baileys.
- Se guardan en `media/audio/<numero>/<messageId>.<ext>`.
- Se transcriben con Mistral Voxtral en español fijo.
- Modelo por defecto: `voxtral-mini-latest`.
- La transcripción se guarda como `body` del mensaje entrante.
- Metadatos guardados: `mediaType`, `audioFile`, `audioMime`, `audioDuration`.
- La IA, el resumen, el menú, las citas y Operador + IA usan la transcripción como texto normal.
- Si el bot está deshabilitado, el audio se guarda y transcribe, pero no se responde.
- Si falla la descarga o transcripción, se guarda un mensaje de error y no se envía a la IA.
- El audio se reproduce desde `/api/media/audio/:number/:file`, ruta protegida por sesión.
- Los audios se eliminan a los 30 días y al borrar o purgar conversaciones.
- Variables opcionales: `MISTRAL_TRANSCRIBE_MODEL`, `MISTRAL_TRANSCRIBE_LANGUAGE`, `AUDIO_RETENTION_DAYS`, `AUDIO_MAX_SECONDS`, `AUDIO_MAX_BYTES`.

### 1.6 IA

- `buildSystemPrompt()` (`server.js:2879`) arma el prompt usando `bot-knowledge.json`:
  - `nexus_system_prompt`;
  - reglas de longitud, estilo y regla de no ofrecer planes de forma proactiva;
  - `catalogos_planes` solo si `includePlans` es `true`;
  - `preguntas_frecuentes`;
  - `guia_keywords` solo si `includePlans` es `true`;
  - `micro_educacion`, `urls_estrategicas`;
  - catálogo de productos físicos (`store.buildProductDigest()`): nombre, categoría, precio COP, descripción corta y enlace `https://n1nexus.com/producto/<slug>`, con reglas de máximo 1-2 recomendaciones por respuesta; excluye Software/planes y se omite en modo `CONVERSAR`.
- Las preguntas de precio de un producto de la tienda no pasan por el atajo de planes: `planIntent` se omite cuando el mensaje menciona un producto, y la caída por palabras clave responde con nombre, precio y enlace.
- En chat libre `includePlans` es `false`; los planes se explican en la Asesoría.
- En Operador + IA se incluye el catálogo solo si la nota del operador menciona planes.
- El JSON se cachea 60 segundos (`KNOWLEDGE_CACHE_TTL`).
- Historial enviado a la IA: resumen acumulado + últimos 10 mensajes del archivo del contacto.
- El resumen se guarda en el mismo archivo del contacto, cubre los mensajes anteriores a la ventana de 10 y se actualiza cada 10 mensajes nuevos.
- Primer resumen a los 20 mensajes; luego cada 10 mensajes fuera de la ventana reciente.
- Si la actualización del resumen falla, se conserva el resumen anterior y la respuesta sigue usando los últimos 10.
- Gemini: `gemini-2.0-flash`, `maxOutputTokens: 400`, `temperature: 0.7`, timeout 30 s.
- Mistral: `mistral-tiny`, `max_tokens: 300`, timeout 25 s.
- Si no hay texto o falla la IA, se usan respuestas por palabras clave (`server.js:213`).
- El historial de IA se toma del historial persistido por contacto, por lo que sobrevive a reinicios.
- El resumen también se usa al refinar borradores del operador.
- El panel muestra una tarjeta "Resumen IA" sobre el chat y permite regenerarlo manualmente.

### 1.7 Datos

- `loadJSON()` y `saveJSON()` se usan para configuración; las conversaciones se guardan por contacto con escritura atómica (archivo temporal + rename).
- Cada contacto tiene un archivo en `conversations/` con su historial completo y un resumen acumulado.
- Esquema del archivo:

```json
{
  "version": 2,
  "number": "573146830756",
  "name": "Luz",
  "updatedAt": "2026-11-14T...",
  "summary": {
    "text": "Cliente interesada en tienda online...",
    "throughIndex": 20,
    "updatedAt": "2026-11-14T...",
    "model": "gemini-2.0-flash",
    "version": 1
  },
  "messages": []
}
```

- `summary.throughIndex` indica cuántos mensajes cubre el resumen; los últimos 10 se envían completos y no se repiten.
- Al borrar o purgar una conversación también se borra su resumen.
- El backup JSON incluye `summaries`.
- Un crash durante el guardado de una conversación no debería corromper el archivo anterior; aun así, hay que hacer backups.
- `contacts.json` guarda `botEnabled`, `unreadCount`, `notes`, `lastMessage`, `lastInteraction`, `lastCustomerMessageAt` y `lastCtaReminderAt`.
- `database/` debe existir. En Git solo se versiona `database/.gitkeep`.
- `.gitignore` excluye datos sensibles, `.env`, `auth_info/`, `package-lock.json`, locks y markers.

### 1.8 Autenticación del panel

- `express-session` con `MemoryStore` (`server.js:17`).
- Login en `POST /api/login` (`server.js:34`) con credenciales **hardcodeadas** en el código.
  - El usuario y la contraseña actuales están en `server.js:36`.
  - Cámbialos antes de publicar el panel (ver sección 3.1).
- Middleware de protección en `server.js:51`: todo redirige a `/login` salvo assets, `/login`, `/api/login` y `/socket.io/`.
- Socket.IO valida la misma sesión en `server.js:569`.
- La sesión vive en memoria: al reiniciar PM2 o el proceso, hay que volver a iniciar sesión.
- No hay CSRF, rate limiting, 2FA ni recuperación de contraseña.

### 1.9 Endpoints HTTP

Públicas: `/`, `/categoria/:slug`, `/producto/:slug`, `/store/*` y `/api/store/*`. El resto requiere sesión administrativa.

| Método | Ruta | Función |
|---|---|---|
| GET | `/login` | Página de acceso |
| POST | `/api/login` | Iniciar sesión |
| POST | `/api/logout` | Cerrar sesión |
| GET | `/` | Tienda pública |
| GET | `/categoria/:slug` | Categoría de la tienda |
| GET | `/producto/:slug` | Detalle de producto |
| GET | `/api/store/catalogo` | Catálogo público |
| GET | `/api/store/producto/:slug` | Producto público |
| POST | `/api/store/pedidos` | Crear pedido desde el carrito |
| GET | `/admin` | Administrador de tienda |
| GET | `/admin/chat` | Panel de WhatsApp |
| GET | `/status` | Estado del proceso, WhatsApp, memoria y logs recientes |
| GET/POST/PUT/DELETE | `/api/saved-contacts` | CRUD de contactos guardados |
| GET/POST/PUT/DELETE | `/api/predefined-texts` | CRUD de textos rápidos |
| GET/PUT | `/api/settings` | Leer y guardar configuración |
| GET | `/api/conversations` | Todas las conversaciones |
| GET/DELETE | `/api/conversations/:number` | Leer o borrar una conversación |
| GET | `/api/conversations/:number/summary` | Leer el resumen de una conversación |
| POST | `/api/conversations/:number/summary/regenerate` | Regenerar el resumen manualmente |
| POST | `/api/purge-conversations` | Borrar todas las conversaciones |
| GET | `/api/backup-conversations` | Descargar backup JSON |
| POST | `/api/disconnect` | Cerrar sesión de WhatsApp y borrar `auth_info/` |
| POST | `/api/restart` | Reiniciar el bot conservando la sesión |
| GET/POST/PUT/DELETE | `/api/admin/store/products` | CRUD de productos |
| GET/POST/PUT/DELETE | `/api/admin/store/categories` | CRUD de categorías |
| GET | `/api/admin/store/orders` | Pedidos de la tienda |
| PUT | `/api/admin/store/orders/:id/status` | Cambiar estado y ajustar stock |
| POST | `/api/admin/store/upload` | Subir imagen de producto |
| GET/PUT | `/api/admin/store/settings` | Configuración de la tienda |

La tienda pública incluye un botón flotante de WhatsApp; en páginas de producto abre el chat con el nombre y SKU del producto.

La sexta categoría es **Cámaras de acción** (`/categoria/camaras`), dedicada a cámaras deportivas, grabación de aventuras y accesorios de captura.

Las categorías **Hogar inteligente** y **Gaming** están ocultas: sus categorías y productos demo permanecen inactivos y solo son editables desde `/admin`.

El Redmi Buds 6 Play es el primer producto de Audio, tiene 5 imágenes oficiales locales, 10 unidades por color (Negro, Blanco, Azul y Rosa), garantía de 12 meses y precio de $60.000 COP.

El realme Buds T200 Lite es el segundo producto de Audio, con 5 imágenes oficiales locales, 10 unidades por color (Negro, Gris y Morado), driver de 12.4 mm, hasta 48 horas de batería, garantía de 12 meses y precio de $120.000 COP.

El QCY T13 Pro es el tercer producto de Audio, con 5 imágenes oficiales locales, 10 unidades por color (Negro, Blanco, Azul y Azul oscuro), ANC adaptativa de 50 dB, driver de 13 mm, Bluetooth 6.0, hasta 47 horas de batería, garantía de 12 meses y precio de $80.000 COP.

El Redmi Buds 8 Active es el cuarto producto de Audio, con 5 imágenes oficiales locales, 10 unidades por color (Azul, Negro y Blanco), driver de 14.2 mm, Bluetooth 5.4, hasta 37 horas de batería, garantía de 12 meses y precio de $100.000 COP.

El Xiaomi Sound Pocket es el quinto producto de Audio, con 5 imágenes oficiales locales, 10 unidades en Negro, potencia de 5 W, subwoofer integrado, batería de 1000 mAh con hasta 10 horas, Bluetooth 5.4, TWS, micrófono manos libres, resistencia IP67, garantía de 12 meses y precio de $80.000 COP.

El Xiaomi Sound Outdoor es el sexto producto de Audio, con 5 imágenes oficiales locales, 10 unidades por color (Negro, Azul, Rojo, Dorado y Verde), potencia total de 30 W (20 W + 10 W), batería de 2600 mAh con hasta 12 horas, Bluetooth 5.4, TWS, conexión de hasta 100 altavoces, micrófono manos libres, resistencia IP67, garantía de 12 meses y precio de $180.000 COP.

El JBL Go 5 es el séptimo producto de Audio, con 5 imágenes oficiales locales, 10 unidades por color (Negro, Azul y Rojo), transductor de 45 mm, 4,8 W RMS, hasta 8 horas más 2 con Playtime Boost, Bluetooth 6.0, audio USB-C sin pérdidas, AirTouch, Auracast, iluminación ambiental, resistencia IP68 y a caídas, garantía de 12 meses y precio de $220.000 COP.

El Sony WH-CH520 es el octavo producto de Audio, con 5 imágenes oficiales locales, 10 unidades por color (Amarillo, Negro, Blanco, Beige, Azul y Rosa), driver de 30 mm, hasta 50 horas de batería con AAC, carga rápida USB-C, DSEE, Bluetooth 5.2, conexión multipunto, micrófono, app Sony | Sound Connect y un diseño on-ear de 147 g, garantía de 12 meses y precio de $180.000 COP.

El JBL Tune 530BT es el noveno producto de Audio, con 5 imágenes oficiales locales, 10 unidades por color (Negro, Azul, Blanco, Beige y Lavanda), driver de 33 mm, JBL Pure Bass, hasta 76 horas de música, 45 horas de conversación, carga rápida de 5 minutos para 5 horas, Bluetooth 6.0, conexión multipunto, dos micrófonos con formación de haces, Voice Aware, app JBL Headphones y diseño plegable de 152 g, garantía de 12 meses y precio de $190.000 COP.

El soundcore Q20i es el décimo producto de Audio, con 5 imágenes oficiales locales, 10 unidades por color (Negro, Azul, Blanco y Rosa), ANC híbrido con 2 micrófonos internos y 2 externos, drivers de 40 mm, BassUp, Hi-Res por AUX, hasta 60 horas sin ANC y 40 horas con ANC, carga rápida de 5 minutos para 4 horas, Bluetooth 5.0, conexión multipunto, app soundcore, modo Transparencia y diseño over-ear de 245 g, garantía de 12 meses y precio de $180.000 COP.

El JBL Clip 5 es el undécimo producto de Audio, con 5 imágenes oficiales locales, 10 unidades por color (Negro, Azul, Rojo, Morado y Blanco), transductor de 45 mm, 7 W RMS, respuesta de 95 Hz a 20 kHz, relación señal/ruido mayor a 85 dB, Bluetooth 5.3 (A2DP 1.4 y AVRCP 1.6), hasta 12 horas de reproducción más 3 horas con Playtime Boost, carga de 3 horas (5 V/1 A), batería de polímero de litio de 5,32 Wh (3,8 V/1400 mAh), certificación IP67, mosquetón integrado, Auracast, conexión multipunto, app JBL Portable, 86,3 × 134,5 × 46 mm, 285 g, garantía de 12 meses y precio de $220.000 COP.

El JBL Flip 7 es el duodécimo producto de Audio, con 5 imágenes oficiales locales, 10 unidades por color (Negro, Azul, Rojo, Morado, Rosa, Turquesa y Squad), woofer de 45 × 80 mm y tweeter de 16 mm, 25 W RMS para el woofer más 10 W RMS para el tweeter, respuesta de 60 Hz a 20 kHz, relación señal/ruido mayor a 80 dB, Bluetooth 5.4 (A2DP 1.4 y AVRCP 1.6), AI Sound Boost, hasta 14 horas de reproducción más 2 horas con Playtime Boost, carga de 2,5 horas (5 V/3 A), batería de polímero de litio de 17,28 Wh (3,6 V/4800 mAh), IP68 y resistencia a caídas de 1 m, audio sin pérdidas por USB-C, sistema PushLock con correa y mosquetón, Auracast, app JBL Portable, 182,5 × 69,5 × 71,5 mm, 560 g, garantía de 12 meses y precio de $390.000 COP.

El JBL Charge 6 es el decimotercer producto de Audio, con 5 imágenes oficiales locales, 10 unidades por color (Negro, Azul, Rojo, Rosa, Turquesa, Morado y Squad), woofer de 53 × 93 mm y tweeter de 20 mm, 30 W RMS para el woofer más 15 W RMS para el tweeter, respuesta de 56 Hz a 20 kHz (-6 dB), relación señal/ruido mayor a 80 dB, Bluetooth 5.4 (A2DP 1.4 y AVRCP 1.6), AI Sound Boost, hasta 24 horas de reproducción más 4 horas con Playtime Boost, carga rápida de 10 minutos para 150 minutos, carga completa en 3 horas (3 A máx., entrada de 5 a 20 V), batería de polímero de litio de 34 Wh (7,2 V/4722 mAh), IP68 y resistencia a caídas de 1 m, banco de energía USB-C de entrada y salida (cable no incluido), audio sin pérdidas por USB-C, correa de asa extraíble, Auracast, app JBL Portable, 229 × 99 × 94 mm, 990 g, garantía de 12 meses y precio de $580.000 COP.

El Redmi Watch 6 es el primer producto de Wearables, con 5 imágenes oficiales locales, 10 unidades por color (Negro obsidiana, Gris plata y Azul glaciar), pantalla AMOLED de 2,07", cuerpo de aluminio de 9,9 mm, hasta 24 días de batería, GNSS de doble antena L1, más de 150 modos deportivos, resistencia al agua 5ATM, garantía de 12 meses y precio de $180.000 COP.

El CMF Watch Pro 2 es el segundo producto de Wearables, con 5 imágenes oficiales locales, 10 unidades por color (Naranja, Gris oscuro, Gris ceniza y Azul), pantalla AMOLED de 1,32", hasta 11 días de batería, GPS multipropósito, más de 120 modos deportivos, biseles intercambiables, resistencia IP68, garantía de 12 meses y precio de $320.000 COP.

El Huawei Watch Fit 3 es el tercer producto de Wearables, con 5 imágenes oficiales locales, 10 unidades por color (Negro, Gris, Blanco, Verde y Rosa), pantalla AMOLED de 1,82", cuerpo de aluminio de 9,9 mm, 26 g, hasta 10 días de batería, GPS integrado, más de 100 modos deportivos, resistencia al agua 5ATM, garantía de 12 meses y precio de $340.000 COP.

El Huawei Watch GT 6 Pro es el cuarto producto de Wearables, con 5 imágenes oficiales locales, 10 unidades por color (Negro, Café y Titanio), pantalla AMOLED de 1,47", cristal de zafiro, caja de titanio de grado aeroespacial, hasta 21 días de batería, GNSS de doble banda L1+L5, potenciómetro de muñeca, ECG, más de 100 modos deportivos, resistencia 5ATM/IP69, buceo en apnea hasta 40 m, garantía de 12 meses y precio de $1.200.000 COP.

El Samsung Galaxy Watch Ultra2 es el quinto producto de Wearables, con 5 imágenes oficiales locales, 10 unidades en Gris titanio LTE, pantalla Super AMOLED de 1,52" con 5.000 nits, caja de titanio de grado 4, cristal de zafiro, Snapdragon Wear Elite, 2 GB de RAM, 64 GB de almacenamiento, batería de 800 mAh con carga rápida, LTE eSIM, GPS de doble banda L1+L5, ECG, impedancia biométrica, resistencia 10ATM/IP69K/MIL-STD-810H/EN13319, garantía de 12 meses y precio de $1.600.000 COP.

El Huawei Watch Ultimate 2 es el sexto producto de Wearables, con 5 imágenes oficiales locales, 10 unidades por color (Negro, Azul y Verde), pantalla LTPO AMOLED de 1,5" con 3.500 nits, caja de circonio metal líquido, bisel de cerámica nanocristalina, cristal de zafiro, buceo hasta 150 m, comunicación por sonar hasta 30 m, LTE eSIM, Wi-Fi 6, GNSS de doble banda L1+L5, más de 17.000 campos de golf, X-TAP, ECG, hasta 4,5 días de batería, garantía de 12 meses y precio de $2.500.000 COP.

El Google Pixel Watch 5 es el séptimo producto de Wearables, con 5 imágenes oficiales locales, 10 unidades por variante (41 mm en Obsidiana, Gris niebla, Verde oliva y Oro champagne; 45 mm en Obsidiana, Gris niebla y Verde oliva), pantalla Actua 360 LTPO AMOLED de hasta 3.000 nits, caja de aluminio 100 % reciclado, Gorilla Glass 5 3D, Snapdragon W5 Gen 2, Wear OS 7.0, 64 GB, Gemini, LTE eSIM, SOS por satélite, GPS de doble frecuencia, ECG, SpO2, temperatura cutánea, cEDA, detección de ausencia de pulso, hasta 30/40 horas con AOD, garantía de 12 meses y precio de $2.200.000 COP.

El 1Hora GAR322 es el primer producto de Energía y accesorios, con 5 imágenes oficiales locales, 10 unidades en Negro, potencia de 65 W, dos puertos USB-C y uno USB-A, tecnología GaN, PD 3.1/PPS, cable USB-C a USB-C de 2 m incluido, 207 g, garantía de 12 meses y precio de $90.000 COP.

La 1Hora GAR148 (modelo GAR148) es un producto de Energía y accesorios, con 5 imágenes oficiales locales, 10 unidades en Negro, capacidad de 10.000 mAh con cuatro cables integrados (USB-C, USB-A macho, Lightning y Micro-USB), pantalla LED de batería, dos linternas integradas, entrada USB-C de 5V/2A, salida USB de 5V/2.1A, protección contra cortocircuitos, sobrecorriente, sobretensión y sobretemperatura, garantía de 12 meses y precio de $80.000 COP.

La 1Hora GAR158 (modelo GAR158) es un producto de Energía y accesorios, con 5 imágenes oficiales locales, 10 unidades en Negro, capacidad de 20.000 mAh con hasta 22,5 W de Power Delivery, dos puertos USB-C (entrada/salida) y uno USB-A para tres salidas simultáneas, pantalla LED y linterna, 145,2 × 69 × 28,6 mm, ~430 g, garantía de 12 meses y precio de $90.000 COP.

La 1Hora GAR159 (modelo GAR159) es un producto de Energía y accesorios, con 5 imágenes oficiales locales, 10 unidades en Negro, capacidad de 20.000 mAh con cuatro cables integrados (USB-C, USB-A macho, Lightning y Micro-USB), pantalla LED de batería, dos linternas integradas, entrada USB-C de 5V/2A, salida USB de 5V/2.1A, protección contra cortocircuitos, sobrecorriente, sobretensión y sobretemperatura, garantía de 12 meses y precio de $90.000 COP.

El Xiaomi 67W GaN Charger (2C1A) US es el segundo producto de Energía y accesorios, con 5 imágenes oficiales locales, 10 unidades en Blanco, potencia de 67 W, GaN de tercera generación, dos puertos USB-C y uno USB-A, carga rápida PD de 65 W, cable de 6 A y 1,5 m incluido, garantía de 12 meses y precio de $100.000 COP.

El Samsung 25W Power Adapter es el tercer producto de Energía y accesorios, con 5 imágenes oficiales locales, 10 unidades en Negro, carga súper rápida de 25 W, PD 3.0 PPS, tecnología GaN, consumo en espera menor a 5 mW, al menos 20 % de plástico reciclado, 58,9 g, cable no incluido, garantía de 12 meses y precio de $80.000 COP.

El Xiaomi 33W Power Bank 20000mAh (cable integrado) es un producto de Energía y accesorios, con 5 imágenes oficiales locales, 10 unidades en Tan y 10 en Azul, capacidad de 20000 mAh (12000 mAh nominales a 5V/3A), salida de hasta 33 W y carga bidireccional de 30 W, cable USB-C integrado, dos puertos USB-C adicionales y uno USB-A (tres salidas simultáneas), nueve capas de protección, cuerpo PC+ABS de 147 × 69 × 24,3 mm y ~420 g, apto para avión (menos de 100 Wh), garantía de 12 meses y precio de $130.000 COP.

El Redmi 20000mAh Fast Charge Power Bank (modelo PB200LZM) es un producto de Energía y accesorios, con 5 imágenes oficiales locales, 10 unidades en Negro y 10 en Blanco, capacidad de 20000 mAh / 74 Wh (12000 mAh nominales a 5.1V/3.6A), carga rápida bidireccional de 18 W, dos salidas USB-A (hasta 18 W cada una, 5.1V/3.6A combinado), entradas USB-C y Micro-USB, batería de polímero de litio, modo de carga de baja corriente, 154 × 73,6 × 27,3 mm, ~447 g, apto para avión (menos de 100 Wh), garantía de 12 meses y precio de $130.000 COP.

El UGREEN Nexode Power Bank 100W 20000mAh (SKU 25188, modelo PB205) es un producto de Energía y accesorios, con 5 imágenes oficiales locales, 10 unidades en Gris, capacidad de 20000 mAh / 72 Wh con celdas 21700, salida de hasta 100 W por USB-C1, recarga de hasta 65 W (100 % en ~1,6 h), USB-C2 de 30 W y USB-A de 22,5 W, tres dispositivos simultáneos con reparto dinámico, pantalla LED de porcentaje, carcasa ignífuga UL 94 V-0, 139 × 80 × 26,5 mm, ~420 g, cable USB-C a USB-C de 100 W incluido, apto para avión (menos de 100 Wh), garantía de 12 meses y precio de $400.000 COP.

El Anker Zolo Power Bank 10K (modelo A1685) es un producto de Energía y accesorios, con 5 imágenes oficiales locales, 10 unidades en Negro, capacidad de 10.000 mAh / 37 Wh, cable USB-C integrado en ángulo recto con carga rápida de hasta 30 W, entrada USB-C de hasta 20 W, carga inalámbrica magnética de 5 W / 7,5 W, salida total de 15 W, cable trenzado resistente a más de 10.000 flexiones, soporte ajustable de 35°–45° en vertical y 55°–65° en horizontal, imán de 13 N, ActiveShield 2.0, 105,5 × 69,2 × 20,7 mm, ~240 g, garantía de 12 meses y precio de $180.000 COP.

La UGREEN Power Bank Magnética 10.000mAh 25W Qi2.2 (modelo 65958) es un producto de Energía y accesorios, con 5 imágenes oficiales locales, 10 unidades en Plateado, capacidad de 10.000 mAh / 36 Wh, carga inalámbrica certificada Qi 2.2 de 25 W, cable-correa USB-C integrado de 30 W, entrada USB-C de 30 W (recarga en ~2,5 h con cargador de 30 W no incluido), 17 imanes N52 (~8 N), pantalla LED de porcentaje, 13 niveles de protección con detección FOD, 110,8 × 70 × 21 mm, ~254 g, garantía de 12 meses y precio de $400.000 COP.

La Xiaomi Magnetic Power Bank 5000mAh (modelo WPB0507) es un producto de Energía y accesorios, con 5 imágenes oficiales locales, 10 unidades en Blanco, capacidad de 5000 mAh / 18,5 Wh (2800 mAh nominales a 5V/2.4A), carga inalámbrica magnética de 7,5 W, entrada USB-C de 20 W, salida USB-C de 18 W, carga simultánea por cable e inalámbrica de 10 W máx., recarga en ~2,2 h con adaptador PD de 20 W, atracción MagSafe de 10 N, cuerpo de 12 mm, control térmico NTC, nueve protecciones y detección FOD, 103,7 × 68,3 × 12 mm, ~140 g, apta para avión (menos de 100 Wh), garantía de 12 meses y precio de $280.000 COP.

La AKASO V50 Elite abre la categoría Cámaras de acción, con 5 imágenes oficiales locales, 10 unidades, video 4K/60FPS, EIS 2.0, lente de 170°, estuche impermeable de 40 m, dos baterías, garantía de 12 meses y precio de $600.000 COP. Se activa con el mismo procedimiento desde `/admin`.

La AKASO Brave 7 es el segundo producto de Cámaras de acción, con 5 imágenes oficiales locales, 10 unidades, doble pantalla, video 4K30FPS, EIS 2.0, resistencia IPX8 hasta 10 m, dos baterías, garantía de 12 meses y precio de $750.000 COP. Se activa con el mismo procedimiento desde `/admin`.

La DJI Osmo Action 4 es el tercer producto de Cámaras de acción, con 5 imágenes oficiales, 10 unidades, sensor de 1/1.3\", video 4K/120fps, 10-bit D-Log M, 18 m de resistencia al agua, dos videos oficiales, garantía de 12 meses y precio de $900.000 COP. Los videos se editan en `/admin` con el formato `Título | URL del MP4 o YouTube | Póster`.

La Insta360 Ace Pro es el cuarto producto de Cámaras de acción, co-diseñada con Leica, con 5 imágenes oficiales locales, 10 unidades, sensor de 1/1.3\", video 8K24 y 4K120, PureVideo, estabilización FlowState, pantalla abatible de 2,4\", resistencia al agua de 10 m, un video oficial de YouTube, garantía de 12 meses y precio de $1.500.000 COP. Se activa con el mismo procedimiento desde `/admin`.

La GoPro HERO10 Black es el quinto producto de Cámaras de acción, con 5 imágenes oficiales locales, 10 unidades, procesador GP2, video 5,3K60 y 4K120, fotos de 23 MP, HyperSmooth 4.0, pantallas frontal y trasera, resistencia al agua de 10 m, un video oficial de YouTube, garantía de 12 meses y precio de $1.600.000 COP. Se activa con el mismo procedimiento desde `/admin`.

La Insta360 X4 Air Combo es el sexto producto de Cámaras de acción, con 5 imágenes oficiales locales, 10 unidades en la versión Starter Combo, doble sensor de 1/1,8", video 360° de 8K a 30 fps y 6K a 50 fps, video de lente única 4K a 60 fps, fotos de 29 MP, estabilización FlowState y Horizon Lock 360, lentes reemplazables, pantalla táctil de 2,09", resistencia al agua de 15 m sin carcasa, batería removible de 2010 mAh (88 minutos en 8K), Wi-Fi y Bluetooth BLE 5.2, USB-C 3.0, 165 g y 46 × 113,8 × 37 mm. El combo incluye dos baterías, selfie stick invisible de 114 cm, capuchón de lente, funda protectora, paño, cable USB-C y pegatinas Insta360, garantía de 12 meses y precio de $1.800.000 COP.

La AKASO 360 es el séptimo producto de Cámaras de acción, con 5 imágenes oficiales locales, 10 unidades en la versión Standard Combo, doble sensor de 1/2 pulgada y 48 MP, video 360° de 5.7K a 30 fps y 4K a 60 fps, video de lente única 2.8K a 60 fps, fotos de 72 MP y modo DNG8 RAW, estabilización 360° Horizon Steady, View Lock Steady y SuperSmooth, selfie stick invisible, seguimiento de sujeto con IA, Smart Clip, pantalla táctil de 2,29 pulgadas (480 × 800), dos micrófonos estéreo con cortavientos, Wi-Fi dual 2.4/5 GHz, Bluetooth BLE 4.2, microSD hasta 512 GB, batería de 1350 mAh con 60 minutos en 5.7K, montaje de 1/4 pulgada, 180 g y 109,8 × 46,9 × 30,8 mm. Es resistente a salpicaduras y lluvia, no sumergible; el Standard Combo incluye dos baterías, cable USB-C, paño, funda protectora y guía de inicio rápido, garantía de 12 meses y precio de $1.300.000 COP.

La categoría Software (`software`, código `SW`, ruta `/categoria/software`) agrupa los planes de hosting, dominio y desarrollo web. Ofrece tres planes comprables con precio real (sin `pricePending`) y 99 unidades por variante, cada uno con una portada local generada en `public/store/img/products/plan-<tier>/`, más una tarjeta de Software como Servicio (SaaS) para cotización a medida. Se administran desde `/admin` como cualquier producto.

El Plan Essential (`prd_plan_essential`) cuesta $290.000 COP e incluye hosting y dominio por 12 meses, landing page profesional de 5 secciones clave, diseño responsive, formulario de contacto, galería de imágenes y videos, soporte 24h y no es autoadministrable. El Plan Start (`prd_plan_start`) cuesta $490.000 COP e incluye hosting y dominio por 12 meses, landing page N1 de 10 secciones, tienda de categorías y productos (hasta 20), integración con WhatsApp, galería de imágenes y videos, soporte 24h y galería/tienda autoadministrable.

El Plan Pro (`prd_plan_pro`) cuesta $890.000 COP e incluye hosting Premium con dominio, 100 % autoadministrable, panel CMS + dashboard, catálogo ilimitado, WhatsApp Business API, carrito y checkout, y 12 meses de soporte directo.

El Software como Servicio (`prd_plan_saas`, "Software como Servicio — Cotización a medida") reemplaza a Enterprise y Diamante como la oferta superior de Software. Es una tarjeta de solo cotización (`pricePending: true`, `stockPending: true`, precio 0) que no se puede agregar al carrito; su CTA "Cotizar a medida" abre WhatsApp con el mensaje `Hola, quiero cotizar el servicio de software a medida (Software como Servicio — Cotización a medida).`. Usa `public/store/img/automation/automation-page.jpg` como portada. Seed: `store/seed-plan-saas.json`.

El Plan Enterprise (`prd_plan_enterprise`) y el Plan Diamante (`prd_plan_diamante`) quedaron inactivos (`active: false`) y ocultos de la tienda; siguen editables desde `/admin`.

La sección de Automatización (`/automatizacion` y el banner `renderAutomationPromo()` en el home y en la categoría Software) ya no muestra precios mensuales. Ahora se presenta como una promoción: la automatización (web, bot de WhatsApp con IA, base de datos, tienda por chat y agenda) va incluida sin costo mensual adicional al adquirir cualquier plan de Software. `renderAutomation()` muestra las 5 capacidades y un bloque "Automatización incluida en cualquier plan de Software" con enlaces a `/categoria/software` y a WhatsApp.

La categoría Software incluye además una **Zona Free · Demo** (`renderFreeZone()` en `public/store/store.js`, estilos `.free-zone*` en `store.css`) después de la grilla de planes. Es un panel destacado para conocer la tecnología gratis con tres tarjetas: **Bot en vivo** (abre WhatsApp con el mensaje de la Zona Free), **Demo web** (abre el primer enlace del portafolio, o `/automatizacion` si no hay) y **Tienda online** (abre `/`). No muestra precios.

La tienda incluye tres páginas estáticas servidas como rutas del SPA: **Quiénes somos** (`/quienes-somos`, `renderAbout()`), **Contacto** (`/contacto`, `renderContact()`) y **Términos y condiciones** (`/terminos-y-condiciones`, `renderTerms()`). El contenido vive en `public/store/store.js` y toma los datos de contacto de `settings` (WhatsApp, correo, ubicación y responsable). Enlazan desde una fila legal en el footer (`public/store/index.html`, `.footer-legal`) y se estilizan con `.static-*` en `store.css`.

La tienda está preparada para agentes de IA. El `publicRouter` de `store/store.js` (montado antes del middleware de auth en `server.js`) sirve `/robots.txt` (con `Content-Signal: search=yes, ai-train=no`, bloqueo de `/admin`, `/login` y `/api/`, y puntero al sitemap), `/sitemap.xml` (dinámico: páginas estáticas + categorías activas + productos activos, con alternos `xhtml:link` ES/EN), `/llms.txt` (resumen en Markdown en español), `/en/llms.txt` (inglés), `/home.md` (inicio en Markdown), `/en/home.md` (inglés) y `/.well-known/mcp/server-card.json` (MCP Server Card SEP-1649 con `transport.endpoint` `/mcp`, CORS `*`). La ruta HTML del SPA emite un header `Link` (RFC 8288, según idioma) hacia `llms.txt` y el alterno Markdown, y un header `Content-Signal`; `/` responde `text/markdown` cuando el `Accept` es `text/markdown`. El servidor inyecta en `public/store/index.html` (marcadores `<!--seo-head-->` y `<!--seo-schema-->`) el título, la descripción, el canonical, los alternos hreflang, Open Graph y el JSON-LD `@graph` (con `Product` en fichas). `registerWebMcpTools()` en `public/store/store.js` registra las herramientas WebMCP bilingües `search_products`, `get_product`, `list_categories` y `get_contact` mediante `document.modelContext`/`navigator.modelContext` cuando el navegador lo soporta. Las rutas de agente deben vivir en `publicRouter` porque `express.static('public')` está detrás del auth y `robots.txt`/`sitemap.xml` no están en la lista de extensiones permitidas.

La tienda pública es bilingüe ES/EN. El idioma se elige con la cookie `nexus_lang` (`es|en`, 1 año) y, si no existe, con `Accept-Language`: una visita con preferencia inglesa a `/ruta` redirige 302 a `/en/ruta`, y una cookie `nexus_lang=es` en `/en…` redirige de vuelta. Las rutas inglesas son `/en`, `/en/categoria/:slug`, `/en/producto/:slug`, `/en/quienes-somos`, `/en/contacto`, `/en/terminos-y-condiciones` y `/en/automatizacion`. `public/store/i18n.js` contiene los diccionarios `window.NEXUS_I18N` (`es`/`en`, ~242 claves cada uno); `public/store/store.js` usa `state.lang`, `t(clave, vars)`, `field(objeto, 'campo')` (lee `campoEn` en inglés), `setting('clave')` (lee `claveEn`) y `localPath()` para enlaces. `public/store/index.html` usa atributos `data-i18n`, `data-i18n-placeholder` y `data-i18n-aria`, además del botón `#langToggle` junto al carrito. Las traducciones de datos viven en `database/store/*.json`: `nameEn`, `shortDescriptionEn` y `descriptionEn` en productos, `nameEn` en variantes, `nameEn`/`descriptionEn` en categorías, y `taglineEn`, `heroTitleEn`, `heroTextEn`, `shippingTextEn`, `warrantyTextEn`, `deliveryTextEn`, `developerRoleEn` en settings; `portfolio.json` guarda `titleEn`, `subtitleEn`, `nameEn` de grupos y `labelEn` de ítems. `normalizeProductInput()` preserva esos campos `*En` al guardar desde `/admin`. Los precios siguen en COP y el carrito (`nexus-store-cart-v1`) se comparte entre idiomas; admin, login y el bot de WhatsApp siguen solo en español.

La tienda tiene un **modo RGB / tema claro gaming** opcional para la parte pública. El botón `#rgbToggle` del header (junto al selector ES/EN) activa la clase `html.rgb-on` y enciende efectos RGB animados sin modificar el fondo oscuro base (`--bg`). El estado se guarda en `localStorage` (`nexus-rgb`, por defecto apagado) y un script inline en `public/store/index.html` aplica la clase antes del primer pintado. Todos los estilos viven en `public/store/store.css` bajo el selector `html.rgb-on`: glow animado en botones, anillo RGB en tarjetas y paneles, franjas LED en header/footer, degradado animado en títulos, glow del FAB de WhatsApp y de la marca, y un brillo ambiental fijo (`body::before`, `z-index:-1`, `pointer-events:none`) que no toca el `background` del body. `@media (prefers-reduced-motion: reduce)` desactiva las animaciones; en móvil el botón se compacta. La clave `theme.rgb` de `public/store/i18n.js` alimenta el `aria-label`, y `store.js` sincroniza `aria-pressed`.

### 1.9.1 Pedidos de tienda por WhatsApp

- Al crear un pedido web, el dueño recibe un mensaje con código, cliente, productos, total y estado.
- Al confirmar un pedido, recibe un aviso de confirmación y el stock se descuenta.
- Comandos del dueño:
  - `#pedidos` — últimos 10 pedidos.
  - `#pedidos hoy` — pedidos del día.
  - `#pedidos pendientes` — nuevos y contactados.
  - `#pedido PED-1001` — detalle de un pedido.
  - `#ventas` — pedidos confirmados y total vendido.
- Los avisos se envían al WhatsApp del dueño y a los números de `OWNER_PHONES`.

### 1.10 Eventos Socket.IO

Cliente → servidor:
`mark-read`, `toggle-read-status`, `update-contact-notes`, `set-bot-enabled`, `add-contact`, `delete-chat`, `regenerate-summary`, `submit-operator-draft`, `operator-inject-context`, `send-message`, `send-media`, `get-call-log`, `clear-call-log`.

Servidor → cliente:
`status`, `contacts`, `conversations`, `new-message`, `summary-updated`, `summaries-cleared`, `qr-code`, `send-result`, `call-logged`.

> `call-logged` se escucha en el frontend, pero el backend no detecta llamadas. El registro de llamadas queda vacío hasta implementar el evento `call` de Baileys.

### 1.11 Locks, reconexión y apagado

- `acquireLock()` (`server.js:862`) escribe `.bot.lock` con `PID|timestamp`.
- Heartbeat cada 15 s (`server.js:895`).
- Si el heartbeat tiene más de 60 s, se considera obsoleto y se fuerza el takeover.
- `.deploy.marker` (`server.js:917`) permite que una instancia nueva apague a la vieja.
- `startBot()` (`server.js:946`) hace `acquireLock()` y arranca Baileys.
- Reconexión:
  - código **440**: otra instancia tomó el control; no reconecta;
  - códigos **401/404** o `loggedOut`: sesión cerrada; no reconecta;
  - otros: backoff exponencial hasta 10 intentos, con mínimo 10 s entre intentos.
- Al salir (`SIGINT`/`SIGTERM`) se libera el lock.

### 1.12 Limitaciones conocidas

1. **Credenciales y secreto hardcodeados** en `server.js:18` y `server.js:36`.
2. **Sin HTTPS propio**: depende del proxy. El panel no marca la cookie como `secure`.
3. **Sin rate limiting ni CSRF**; el panel queda expuesto si no se restringe.
4. **Una sola instancia**: no usar PM2 cluster; los JSON y el lock no soportan concurrencia.
5. **JSON sin escritura atómica**: riesgo de corrupción si el proceso muere al guardar.
6. **Sesiones en memoria**: se pierden al reiniciar.
7. **`operatorContexts` no se consume** en `getGeminiReply()` / `getMistralReply()`.
8. **No hay detector de llamadas**: el call-log no se alimenta.
9. **Sin tests, lint ni typecheck**.
10. **Baileys no es la API oficial de WhatsApp**: existe riesgo de bloqueo del número. Usar un número dedicado y evitar spam.

---

## 2. Cómo iniciarlo en local

### 2.1 Requisitos

- Windows, Linux o macOS.
- Node.js 20 o 22 LTS (en este equipo hay Node 22.15.0).
- npm.
- Una cuenta de WhatsApp para escanear el QR.
- API keys de Google AI Studio y/o Mistral.

No se necesita XAMPP, Apache ni MySQL. El proyecto no usa base de datos relacional.

### 2.2 Instalación

Abrir PowerShell en la carpeta del proyecto:

```powershell
cd C:\xampp\htdocs\serverMaster1\bot-test_nexus_02_3205956494
npm install
```

Revisar `.env`:

```powershell
notepad .env
```

Contenido esperado (con claves reales, nunca las subas a Git):

```env
MISTRAL_API_KEY=tu_clave_de_mistral
GOOGLE_API_KEY=tu_clave_de_google_ai_studio
PORT=3091
NODE_ENV=production
```

Si no hay `.env`, crear uno en la raíz del proyecto. Sin `GOOGLE_API_KEY` el bot usa Mistral; sin `MISTRAL_API_KEY` usa solo palabras clave.

### 2.3 Arranque

```powershell
npm start
```

Salida esperada:

```
Iniciando servidor...
Node: v22.x.x
Platform: win32
Memory: ...MB
Servidor en puerto 3091
Iniciando WhatsApp...
Baileys version: ...
```

Abrir el panel:

```
http://localhost:3091/login
```

Las credenciales actuales están en `server.js:36`. Cámbialas antes de publicar el panel.

### 2.4 Primer uso

1. Iniciar sesión en el panel.
2. Esperar el QR en pantalla.
3. En WhatsApp: **Dispositivos vinculados → Vincular un dispositivo**.
4. Escanear el QR.
5. Cuando el panel muestre `WhatsApp conectado`, enviar un mensaje de prueba desde otro número.
6. La sesión queda guardada en `auth_info/`; en el próximo arranque no debería pedir QR.

### 2.5 Detener y reiniciar

- Detener: `Ctrl + C` en la terminal. El lock se libera con `SIGINT`.
- Reiniciar: volver a ejecutar `npm start`.
- No abrir dos terminales con `npm start`: la segunda no arrancará WhatsApp por el lock o por el puerto ocupado.

### 2.6 Problemas típicos en local

| Síntoma | Causa probable | Solución |
|---|---|---|
| `EADDRINUSE` | Otro proceso usa el puerto 3091 | `Get-NetTCPConnection -LocalPort 3091`; cerrar el proceso o cambiar `PORT` en `.env` |
| `Otra instancia activa` | `.bot.lock` de una ejecución anterior | Verificar que no haya un `node` vivo; borrar `.bot.lock` y reintentar |
| No aparece el QR | `auth_info/` con sesión inválida | Detener, borrar el contenido de `auth_info/`, arrancar y escanear de nuevo |
| `Sesión cerrada` (401/404) | WhatsApp invalidó la sesión | Borrar `auth_info/` y volver a escanear |
| Código 440 | Otra instancia usa la misma sesión | Dejar una sola instancia y reiniciar |
| No responde a mensajes | Bot desactivado para el contacto | Revisar el interruptor de bot en el panel |
| Error de IA | API key inválida o sin cuota | Revisar logs y claves |

---

## 3. Preparación antes de producción

### 3.1 Seguridad obligatoria

Antes de exponer el panel a Internet:

1. **Rotar las API keys** de Google AI Studio y Mistral. Las claves actuales estuvieron en texto plano en `.env`; se consideran comprometidas.
2. **Cambiar el secreto de sesión** (`server.js:18`). Generar uno nuevo:
   ```bash
   openssl rand -hex 32
   ```
   Reemplazar el valor actual de `secret` (ver `server.js:18`) por el valor generado, idealmente leyéndolo de `process.env.SESSION_SECRET`.
3. **Cambiar el usuario y la contraseña del panel** (`server.js:36`). Idealmente moverlos a variables de entorno:
   ```js
   const ADMIN_EMAIL = process.env.ADMIN_EMAIL;
   const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
   ```
4. **Usar HTTPS** (Nginx + Certbot) y, cuando se modifique el código, marcar la cookie como `secure: true` y configurar `app.set('trust proxy', 1)`.
5. **Restringir el acceso al panel**: firewall, VPN, Cloudflare Access o autenticación básica adicional en Nginx.
6. **Nunca versionar** `.env`, `auth_info/`, `contacts.json`, `conversations/` ni `database/*.json`.
7. **Permisos**:
   ```bash
   chmod 600 .env
   chmod 700 auth_info
   ```
8. **Número dedicado** para el bot. No usar el número personal. Baileys es no oficial y puede provocar bloqueos.

### 3.2 Qué datos migrar

Si quieres conservar la operación actual:

| Archivo | ¿Migrar? | Nota |
|---|---|---|
| `contacts.json` | Sí | Contactos y estado del bot |
| `conversations/` | Sí | Historial de mensajes |
| `bot-knowledge.json` | Sí | Ya está versionado en Git |
| `database/settings.json` | Sí | Configuración del negocio |
| `database/saved-contacts.json` | Sí | Contactos guardados |
| `database/predefined-texts.json` | Sí | Textos rápidos |
| `database/call-log.json` | Opcional | Solo si hay registros |
| `auth_info/` | Opcional | Solo si quieres conservar la sesión de WhatsApp |
| `.env` | No subir | Configurar variables en el servidor |
| `node_modules/` | No | Se instala en el servidor |
| `.git/` | No | No es necesario para ejecutar |
| `.bot.lock`, `.deploy.marker` | No | Se generan solos |

**Sobre `auth_info/`:** si lo copias, debes detener el bot local antes. Dos procesos con la misma sesión provocan el código 440. Si hay cualquier duda, es más limpio no copiarlo y escanear un QR nuevo en producción.

**Sobre `package-lock.json`:** está en `.gitignore`. Para despliegues manuales conviene incluirlo en el ZIP y usar `npm ci`; si no lo subes, usa `npm install`. A futuro, quítalo de `.gitignore` para tener builds reproducibles.

### 3.3 Backup antes de tocar producción

En local, copiar a una carpeta segura:

```powershell
$fecha = Get-Date -Format "yyyy-MM-dd_HHmm"
Compress-Archive -Path contacts.json,conversations/,bot-knowledge.json,database -DestinationPath "backup-nexus-$fecha.zip"
```

El panel también permite descargar un backup desde `GET /api/backup-conversations` (requiere sesión).

---

## 4. Despliegue en Hostinger Web/Cloud compartido

> **Conclusión primero:** este plan **no es apto para el bot en producción**. Hostinger documenta que los Web Apps de Web/Cloud:
> - ejecutan el proceso **on demand** y lo detienen cuando no hay tráfico;
> - **no aceptan WebSockets entrantes** (Socket.IO no puede mantener el panel en vivo);
> - **no permiten bots, workers ni procesos 24/7**;
> - cortan requests a los **120 segundos**;
> - no permiten puertos personalizados ni servicios extra;
> - reemplazan la carpeta de build en cada despliegue, por lo que `auth_info/` y los JSON escritos en runtime pueden perderse.
>
> Un bot de WhatsApp necesita estar conectado siempre. En compartido se desconecta al suspender el proceso y se pierden mensajes. La sección se incluye solo para pruebas o para entender el procedimiento.

### 4.1 Requisitos del plan compartido

- Hostinger **Business**, **Unlimited**, **Cloud Startup**, **Cloud Professional**, **Cloud Enterprise** o **Cloud Enterprise Plus**.
- Los planes Premium/Business básicos que no incluyan Node.js no sirven.
- Node.js 18, 20, 22 o 24.
- Dominio o subdominio apuntando a Hostinger.

### 4.2 Limitaciones frente a lo que necesita el bot

| Necesidad del bot | ¿Web/Cloud compartido? |
|---|---|
| Proceso Node activo 24/7 | No: se detiene sin tráfico |
| WebSocket entrante para Socket.IO | No |
| Conexión persistente a WhatsApp | Solo mientras el proceso está despierto |
| Conservar `auth_info/` entre despliegues | No garantizado |
| Conservar conversaciones escritas en runtime | No garantizado; se reemplaza el build |
| Requests largos (IA) | Límite de 120 s |
| Puerto propio | No; usar `process.env.PORT` |

### 4.3 Procedimiento de despliegue (solo prueba)

1. Entrar a hPanel → **Sitios web** → **Crear sitio** → **Web App** (o **Añadir sitio web → Node.js**).
2. Elegir el dominio o subdominio.
3. Preparar un ZIP del proyecto con:
   - `server.js`
   - `package.json`
   - `package-lock.json` (recomendado)
   - `public/`
   - `bot-knowledge.json`
   - `database/.gitkeep` y, si migras, los JSON de `database/`
   - `contacts.json` y `conversations/` si migras datos
   - **No incluir**: `node_modules/`, `.git/`, `.env`, `auth_info/`, `.bot.lock`, `.deploy.marker`
4. Subir el ZIP como origen del proyecto.
5. Configuración de build:
   - Framework: **Express** u **Other**
   - Node.js: **22**
   - Root directory: la carpeta que contiene `server.js` (si el ZIP tiene una carpeta raíz, indicarla; si no, `/`)
   - Build command: vacío
   - Output directory: vacío
   - Entry file: `server.js`
   - Package manager: `npm`
6. Variables de entorno en hPanel:
   ```
   MISTRAL_API_KEY=...
   GOOGLE_API_KEY=...
   NODE_ENV=production
   ```
   **No definir `PORT`**: Hostinger lo inyecta y el código ya usa `process.env.PORT || 3000`. Tampoco subir `.env`.
7. Desplegar y revisar **Runtime Logs**.
8. Abrir `https://tudominio.com/login`, iniciar sesión y escanear el QR. Si el QR no llega al panel por falta de WebSocket, revisar los logs: Baileys imprime el QR en consola.
9. Probar un mensaje entrante mientras el proceso está despierto.

### 4.4 Keep-alive (parche, no solución)

Para reducir la suspensión por inactividad se puede golpear el sitio cada 5 minutos:

- Monitor externo (UptimeRobot, Better Stack, cron de otro servidor) apuntando a:
  ```
  https://tudominio.com/login
  ```
- O un cron job de hPanel:
  ```bash
  curl -s -o /dev/null -A "N1NexusKeepAlive" https://tudominio.com/login
  ```

Esto **no** resuelve:
- la ausencia de WebSockets entrantes;
- la pérdida de la conexión de WhatsApp durante cada suspensión o redeploy;
- la pérdida de `auth_info/` y JSON en el siguiente despliegue;
- los límites de proceso y los 120 s de request.

### 4.5 Persistencia en compartido

- La app vive en `~/domains/{dominio}/hbuilds/current/nodejs`.
- Los archivos bajo `hbuilds/` y `public_html` los administra el sistema de despliegue. Las ediciones manuales por File Manager, FTP o SSH **no sobreviven** al siguiente deploy.
- Si el build queda en solo lectura, `auth_info/`, `.bot.lock` y los JSON no se podrán escribir y el bot fallará al arrancar.
- Antes de cada redeploy: descargar `auth_info/`, `contacts.json`, `conversations/` y `database/*.json`.
- Después del deploy: volver a subirlos a `hbuilds/current/nodejs`.
- Si no haces esto, perderás la sesión de WhatsApp y el historial.
- Para una operación real, esta manipulación manual es demasiado frágil.

### 4.6 Veredicto

Usa Web/Cloud compartido solo para validar que el panel carga y que el bot responde mientras está despierto. Para producción, migra a VPS (sección 5). Si el presupuesto no permite VPS, la alternativa correcta no es compartido: es un servicio always-on con WebSockets (otro VPS, Railway, Render, Fly.io) o la API oficial de WhatsApp Cloud, que implica reescribir la integración.

---

## 5. Despliegue recomendado en Hostinger VPS

Esta es la ruta de producción. Da control total, permite el puerto interno, WebSockets, PM2 y Nginx.

### 5.1 Contratar el VPS

- Hostinger VPS **KVM 1** como mínimo; KVM 2 si habrá más carga o varios bots.
- Sistema operativo: **Ubuntu 24.04 LTS**.
- Ubicación: la más cercana a los usuarios (por ejemplo, Brasil o EE. UU.).
- Configurar una **clave SSH** durante la compra si es posible.
- Guardar IP, usuario `root` y contraseña/clave.

### 5.2 DNS

En el panel de Hostinger (o en el proveedor del dominio):

1. Crear un registro **A** para el subdominio, por ejemplo `bot.tudominio.com`, apuntando a la IP del VPS.
2. Esperar la propagación (puede tardar minutos u horas).
3. Verificar:
   ```powershell
   nslookup bot.tudominio.com
   ```

No continúes con Certbot hasta que el dominio resuelva a la IP correcta.

### 5.3 Conectarse por SSH

Desde PowerShell:

```powershell
ssh root@TU_IP
```

Si configuraste clave SSH, no pedirá contraseña.

Crear un usuario de despliegue (recomendado):

```bash
adduser deploy
usermod -aG sudo deploy
su - deploy
```

Añadir tu clave pública al usuario si corresponde:

```bash
mkdir -p ~/.ssh
chmod 700 ~/.ssh
nano ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
```

### 5.4 Preparar el servidor

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git nginx certbot python3-certbot-nginx ufw fail2ban unzip
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v
npm -v
sudo npm install -g pm2
```

Verifica que Node sea 20 o 22 LTS.

### 5.5 Subir el código

Elegiste SFTP/SSH manual. Hay dos formas válidas. Ejecuta los comandos del servidor como el usuario `deploy`.

#### Opción A: SFTP/SCP desde Windows

Crear un ZIP sin dependencias ni secretos:

```powershell
cd C:\xampp\htdocs\serverMaster1\bot-test_nexus_02_3205956494
$fecha = Get-Date -Format "yyyy-MM-dd"
Compress-Archive -Path server.js,package.json,package-lock.json,bot-knowledge.json,public,database,AGENTS.md,instrucciones.md -DestinationPath "n1nexus-$fecha.zip"
scp .\n1nexus-$fecha.zip deploy@TU_IP:/tmp/
```

Si migras conversaciones y contactos, añade explícitamente:

```powershell
Compress-Archive -Path contacts.json,conversations/ -DestinationPath "datos-$fecha.zip"
scp .\datos-$fecha.zip deploy@TU_IP:/tmp/
```

La carpeta `database/` ya va incluida en el ZIP principal. Si prefieres no migrar la configuración, quita `database` de ese ZIP y crea la carpeta vacía en el servidor con `mkdir -p /var/www/n1nexus/database`.

En el servidor:

```bash
sudo mkdir -p /var/www/n1nexus
sudo chown deploy:deploy /var/www/n1nexus
unzip /tmp/n1nexus-*.zip -d /var/www/n1nexus
cd /var/www/n1nexus
```

Si subes datos:

```bash
unzip /tmp/datos-*.zip -d /var/www/n1nexus
```

También puedes usar **WinSCP** o **FileZilla** por SFTP al puerto 22, subiendo a `/var/www/n1nexus`.

#### Opción B: Git

```bash
sudo mkdir -p /var/www/n1nexus
sudo chown deploy:deploy /var/www/n1nexus
git clone https://github.com/antiguament/bot-test_nexus_02_320595.git /var/www/n1nexus
cd /var/www/n1nexus
```

Si el repo es privado, usa un token o una deploy key. Recuerda que los JSON de datos y `.env` no están en Git: hay que copiarlos aparte.

### 5.6 Crear `.env` en el servidor

```bash
cd /var/www/n1nexus
nano .env
chmod 600 .env
```

Contenido:

```env
MISTRAL_API_KEY=tu_clave_nueva
GOOGLE_API_KEY=tu_clave_nueva
PORT=3091
NODE_ENV=production
```

Opcional si modificas el código para leerlos:

```env
SESSION_SECRET=un_valor_largo_y_aleatorio
ADMIN_EMAIL=tu_correo
ADMIN_PASSWORD=tu_contraseña_nueva
```

No uses las claves antiguas. Genera nuevas.

### 5.7 Instalar dependencias

Si subiste `package-lock.json`:

```bash
cd /var/www/n1nexus
npm ci --omit=dev
```

Si no lo subiste:

```bash
npm install --omit=dev
```

`node_modules/` no se sube desde Windows: se instala en Linux para evitar binarios incompatibles.

### 5.8 Primer arranque y QR

Opción recomendada: primer arranque en primer plano y túnel SSH para ver el panel, sin exponer el puerto 3091.

En una terminal de Windows:

```powershell
ssh -L 3091:127.0.0.1:3091 deploy@TU_IP
```

En el servidor:

```bash
cd /var/www/n1nexus
node server.js
```

En Windows, abrir:

```
http://localhost:3091/login
```

Iniciar sesión y escanear el QR. Cuando el log diga `WhatsApp CONECTADO`, detener el proceso con `Ctrl + C` en el servidor. La sesión queda guardada en `auth_info/`.

Si prefieres usar PM2 desde el primer arranque, crea primero `ecosystem.config.js` (sección 5.9) y ejecuta `pm2 start ecosystem.config.js`. No dejes dos procesos con el mismo nombre ni dos instancias usando la misma sesión de WhatsApp.

### 5.9 PM2 en producción

Crear `ecosystem.config.js` en `/var/www/n1nexus`:

```js
module.exports = {
  apps: [
    {
      name: 'n1nexus-bot',
      script: 'server.js',
      cwd: '/var/www/n1nexus',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '700M',
      time: true,
      env: {
        NODE_ENV: 'production',
        PORT: 3091
      }
    }
  ]
};
```

**Importante:** `instances: 1` y `exec_mode: 'fork'`. No usar cluster: el lock, los JSON y la sesión de WhatsApp no soportan múltiples procesos.

Arrancar y persistir:

```bash
cd /var/www/n1nexus
pm2 start ecosystem.config.js
pm2 save
pm2 startup systemd -u deploy --hp /home/deploy
```

`pm2 startup` imprime un comando con `sudo`. Cópialo y ejecútalo tal como aparece. Luego:

```bash
pm2 save
pm2 status
pm2 logs n1nexus-bot --lines 100
```

Comandos útiles:

```bash
pm2 restart n1nexus-bot
pm2 stop n1nexus-bot
pm2 delete n1nexus-bot
pm2 monit
```

### 5.10 Nginx como reverse proxy

Crear el sitio:

```bash
sudo nano /etc/nginx/sites-available/n1nexus
```

Contenido:

```nginx
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}

server {
    listen 80;
    listen [::]:80;
    server_name bot.tudominio.com;

    client_max_body_size 25m;

    location / {
        proxy_pass http://127.0.0.1:3091;
        proxy_http_version 1.1;

        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
        proxy_buffering off;
    }
}
```

Activar:

```bash
sudo ln -s /etc/nginx/sites-available/n1nexus /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

`client_max_body_size 25m` es necesario para enviar multimedia; Express acepta hasta 10 MB de JSON, pero base64 aumenta el tamaño. `proxy_read_timeout` largo mantiene viva la conexión WebSocket.

### 5.11 HTTPS con Certbot

Con el DNS ya apuntando al VPS:

```bash
sudo certbot --nginx -d bot.tudominio.com
sudo certbot renew --dry-run
```

Certbot modifica el bloque de Nginx para 443 y renueva automáticamente. Verifica:

```
https://bot.tudominio.com/login
```

### 5.12 Firewall

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status
```

No abras el puerto 3091. Solo Nginx debe hablar con Node en `127.0.0.1`.

Endurecer SSH (opcional pero recomendado):

```bash
sudo nano /etc/ssh/sshd_config
```

Valores recomendados:

```
PermitRootLogin no
PasswordAuthentication no
PubkeyAuthentication yes
```

Luego:

```bash
sudo systemctl restart ssh
```

Asegúrate de tener una clave SSH funcionando antes de desactivar contraseñas.

### 5.13 Verificación

```bash
pm2 status
pm2 logs n1nexus-bot --lines 50
curl -I http://127.0.0.1:3091/login
curl -I https://bot.tudominio.com/login
```

En el panel:

1. Iniciar sesión.
2. Confirmar estado `WhatsApp conectado`.
3. Enviar un mensaje desde otro número.
4. Verificar que responde la IA.
5. Probar un mensaje manual y un archivo.
6. Descargar un backup.

### 5.14 Actualizaciones

Antes de actualizar, backup:

```bash
cd /var/www/n1nexus
mkdir -p /var/backups/n1nexus
tar -czf /var/backups/n1nexus/pre-update-$(date +%F_%H%M).tar.gz \
  contacts.json conversations/ bot-knowledge.json database auth_info .env
```

Subir los archivos nuevos por SFTP/SCP (por ejemplo `server.js` y `public/`) y luego:

```bash
cd /var/www/n1nexus
npm install --omit=dev
pm2 restart n1nexus-bot
pm2 logs n1nexus-bot --lines 50
```

Si había un `.bot.lock` viejo y el proceso anterior ya no existe:

```bash
rm -f .bot.lock .deploy.marker
pm2 restart n1nexus-bot
```

Rollback: detener PM2, restaurar el backup, restaurar archivos, `pm2 start`.

### 5.15 Backups automáticos

Crear script:

```bash
sudo nano /usr/local/bin/n1nexus-backup.sh
```

Contenido:

```bash
#!/usr/bin/env bash
set -euo pipefail

APP_DIR=/var/www/n1nexus
BACKUP_DIR=/var/backups/n1nexus
mkdir -p "$BACKUP_DIR"

TS=$(date +%F_%H%M)
tar -czf "$BACKUP_DIR/n1nexus_$TS.tar.gz" \
  -C "$APP_DIR" \
  contacts.json conversations/ bot-knowledge.json database .env auth_info

find "$BACKUP_DIR" -type f -name '*.tar.gz' -mtime +14 -delete
```

Permisos y prueba:

```bash
sudo chmod +x /usr/local/bin/n1nexus-backup.sh
sudo /usr/local/bin/n1nexus-backup.sh
ls -lh /var/backups/n1nexus
```

Cron diario a las 03:15:

```bash
sudo crontab -e
```

```cron
15 3 * * * /usr/local/bin/n1nexus-backup.sh >> /var/log/n1nexus-backup.log 2>&1
```

Los backups incluyen `auth_info/` y `.env`: guárdalos cifrados y con permisos restringidos.

### 5.16 Monitoreo y mantenimiento

- `pm2 monit` para CPU, memoria y logs.
- `pm2 logs n1nexus-bot` para errores.
- `df -h` para disco.
- `free -h` para memoria.
- Rotación de logs de PM2:
  ```bash
  pm2 install pm2-logrotate
  pm2 set pm2-logrotate:max_size 10M
  pm2 set pm2-logrotate:retain 7
  ```
- Actualizaciones de seguridad:
  ```bash
  sudo apt update && sudo apt upgrade -y
  sudo apt install unattended-upgrades -y
  sudo dpkg-reconfigure --priority=low unattended-upgrades
  ```
- Reiniciar el VPS una vez para comprobar que PM2 levanta el bot automáticamente.

---

## 6. Operación, comandos y solución de problemas

### 6.1 Uso del panel

- **Contactos**: lista lateral; el interruptor define si el bot responde a ese contacto.
- **Chat**: mensajes entrantes, respuestas IA, mensajes manuales y archivos.
- **Borrador**: escribe una nota corta y la IA la convierte en mensaje final.
- **Textos rápidos**: plantillas reutilizables. En móvil inician ocultos; la flecha despliega y el estado se guarda en el navegador.
- **Contactos guardados**: agenda del operador.
- **Configuración**: datos del negocio, llamadas y preferencias.
- **Llamadas**: registro vacío hasta implementar detección de llamadas.
- **Backup**: descarga un JSON con conversaciones, contactos, configuración y textos.
- **Reiniciar / Desconectar**: reinicia el bot o cierra la sesión de WhatsApp y borra `auth_info/`.

### 6.2 Comandos esenciales

Local (Windows):

```powershell
cd C:\xampp\htdocs\serverMaster1\bot-test_nexus_02_3205956494
npm install
npm start
```

VPS:

```bash
cd /var/www/n1nexus
pm2 status
pm2 logs n1nexus-bot --lines 100
pm2 restart n1nexus-bot
pm2 monit
sudo nginx -t
sudo systemctl reload nginx
sudo certbot renew --dry-run
sudo ufw status
```

### 6.3 Solución de problemas

| Síntoma | Causa probable | Solución |
|---|---|---|
| `EADDRINUSE` | Puerto 3091 ocupado | `pm2 list`; `sudo lsof -i :3091`; detener duplicado; en VPS confirmar que solo hay una instancia |
| `Otra instancia activa` | Lock viejo o proceso duplicado | Verificar procesos; si no hay un Node vivo, `rm -f .bot.lock`; `pm2 restart` |
| El QR no aparece | Sesión inválida o evento no llega | Revisar `pm2 logs`; borrar `auth_info/`; reiniciar; escanear |
| `401` / `loggedOut` | WhatsApp cerró la sesión | Borrar `auth_info/` y escanear un QR nuevo |
| Código `440` | Dos instancias con la misma sesión | Dejar una sola instancia; borrar `auth_info/` y escanear de nuevo |
| `502 Bad Gateway` | Node caído o Nginx apunta a puerto incorrecto | `pm2 status`; `pm2 logs`; `curl http://127.0.0.1:3091/login`; revisar `proxy_pass` |
| `503` en compartido | Límite de procesos del plan | Detener otros Web Apps o subir de plan |
| `413 Request Entity Too Large` | Archivo mayor al límite de Nginx | Subir `client_max_body_size` y reiniciar Nginx |
| `504 Gateway Timeout` | IA lenta o timeout | Revisar claves/cuota; aumentar `proxy_read_timeout`; revisar logs |
| El panel carga pero no actualiza | WebSocket bloqueado o compartido sin WS | Usar VPS; verificar headers `Upgrade`/`Connection`; revisar proxy |
| Se pierde la sesión del panel al reiniciar | `MemoryStore` de express-session | Volver a iniciar sesión; para persistir sesiones habría que cambiar el store |
| JSON corrupto | Crash durante `writeFileSync` | Restaurar backup; validar con `node -e "JSON.parse(require('fs').readFileSync('contacts.json'))"` |
| Se perdieron conversaciones tras deploy en compartido | El build reemplazó la carpeta | Restaurar backup; migrar a VPS |
| Disco lleno | Logs o backups acumulados | `df -h`; rotar logs; limpiar backups viejos |
| WhatsApp bloqueado | Uso no oficial o spam | Usar número dedicado; reducir volumen; revisar políticas |

---

## 7. Checklist final

### Antes de producción

- [ ] API keys rotadas y guardadas solo en `.env` o variables del panel.
- [ ] Contraseña del panel cambiada.
- [ ] Secreto de sesión cambiado.
- [ ] Backup de contactos, conversaciones y configuración.
- [ ] Decidido si se migra `auth_info/` o se escanea QR nuevo.
- [ ] Dominio o subdominio con registro A.
- [ ] Plan correcto: VPS para producción real.

### En el VPS

- [ ] Ubuntu actualizado.
- [ ] Node 20/22 LTS y PM2 instalados.
- [ ] Código en `/var/www/n1nexus` con propietario correcto.
- [ ] `.env` con permisos `600`.
- [ ] `npm ci --omit=dev` o `npm install --omit=dev`.
- [ ] PM2 en fork, una instancia, `pm2 save` y `pm2 startup`.
- [ ] Nginx con headers WebSocket y `client_max_body_size`.
- [ ] HTTPS con Certbot y renovación probada.
- [ ] UFW activo; 3091 no expuesto.
- [ ] SSH con clave; root y contraseñas deshabilitados si es posible.
- [ ] Backup automático y restauración probada.
- [ ] Logs de PM2 con rotación.
- [ ] Reinicio del VPS probado.

### Después de publicar

- [ ] Panel abre por HTTPS.
- [ ] Login funciona.
- [ ] WhatsApp conectado.
- [ ] Mensaje entrante recibe respuesta IA.
- [ ] Mensaje manual funciona.
- [ ] Envío de archivo funciona.
- [ ] Bot desactivado por contacto funciona.
- [ ] Backup descargable.
- [ ] Logs sin errores repetidos.
- [ ] Número dedicado y sin spam.

---

## 8. Anexos

### A. Plantilla de `.env`

```env
MISTRAL_API_KEY=reemplazar_por_clave_nueva
GOOGLE_API_KEY=reemplazar_por_clave_nueva
PORT=3091
NODE_ENV=production
```

En Hostinger compartido no subas `.env`: configura las claves en hPanel y deja que Hostinger inyecte `PORT`.

### B. `ecosystem.config.js`

```js
module.exports = {
  apps: [
    {
      name: 'n1nexus-bot',
      script: 'server.js',
      cwd: '/var/www/n1nexus',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_memory_restart: '700M',
      time: true,
      env: {
        NODE_ENV: 'production',
        PORT: 3091
      }
    }
  ]
};
```

### C. Nginx completo

```nginx
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}

server {
    listen 80;
    listen [::]:80;
    server_name bot.tudominio.com;

    client_max_body_size 25m;

    location / {
        proxy_pass http://127.0.0.1:3091;
        proxy_http_version 1.1;

        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
        proxy_buffering off;
    }
}
```

### D. Script de backup

```bash
#!/usr/bin/env bash
set -euo pipefail

APP_DIR=/var/www/n1nexus
BACKUP_DIR=/var/backups/n1nexus
mkdir -p "$BACKUP_DIR"

TS=$(date +%F_%H%M)
tar -czf "$BACKUP_DIR/n1nexus_$TS.tar.gz" \
  -C "$APP_DIR" \
  contacts.json conversations/ bot-knowledge.json database .env auth_info

find "$BACKUP_DIR" -type f -name '*.tar.gz' -mtime +14 -delete
```

### E. Keep-alive solo para compartido (no recomendado)

Monitor externo cada 5 minutos:

```
https://tudominio.com/login
```

Cron de hPanel:

```bash
curl -s -o /dev/null -A "N1NexusKeepAlive" https://tudominio.com/login
```

Recuerda: no soluciona la falta de WebSockets ni la suspensión del proceso.

### F. Estructura del proyecto

```
bot-test_nexus_02_3205956494/
├── server.js
├── package.json
├── package-lock.json
├── .env
├── .gitignore
├── AGENTS.md
├── instrucciones.md
├── bot-knowledge.json
├── contacts.json
├── conversations/
├── auth_info/
├── database/
│   ├── .gitkeep
│   ├── settings.json
│   ├── saved-contacts.json
│   ├── predefined-texts.json
│   └── call-log.json
├── public/
│   ├── index.html
│   ├── login.html
│   └── muestra/index.html
└── .nexus/
    ├── zion_profile.md
    ├── core_profile.md
    └── orion_profile.md
```

### G. Orden recomendado para pasar a producción

1. Rotar claves y contraseñas.
2. Contratar VPS KVM 1 con Ubuntu 24.04.
3. Configurar DNS.
4. Preparar servidor, Node, PM2, Nginx y firewall.
5. Subir código y datos.
6. Crear `.env`.
7. Instalar dependencias.
8. Arrancar, escanear QR y probar.
9. Configurar SSL.
10. Programar backups.
11. Probar reinicio del VPS.
12. Apagar el bot local para que no compita por la sesión de WhatsApp.

---

Fin del documento.
