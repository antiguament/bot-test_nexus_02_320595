# Registro de ejemplos de mensajes — N1 NEXUS

Documento de estudio para comparar cómo se generan los mensajes del bot en distintos escenarios.

> Nota: esta versión conserva los 40 escenarios originales. Los menús, CTA y agenda fueron ajustados en Fases 1 y 2. La suite definitiva de 50 escenarios se actualizará en Fase 3.

## Leyenda

- **D**: mensaje determinístico; el texto sale directamente del código.
- **IA**: mensaje generado por Gemini/Mistral; el ejemplo es orientativo y puede variar.
- **CTA**: se añade `¿Agendamos? 1 Asesoría · 2 Demo · 3 Conversar · 4 Tienda`.
- **Menú**: incluye opciones numeradas.
- **Imagen**: se envía una imagen por WhatsApp.
- **Notifica**: se envía un aviso al WhatsApp del dueño.
- Los nombres, teléfonos y productos son placeholders. No usar datos reales en pruebas.

## Mapa de generación

| Elemento | Función o archivo |
|---|---|
| Bienvenida inicial | `sendWelcomeMessage()` |
| Menú principal | `buildMainMenu()` |
| Preguntas de flujos | `buildQuestionMenu()` |
| Explicación de Conversar | `buildTeachingExplanation()` |
| Flujo de tienda | `handleStoreChat()` |
| Pedido y stock | `store.createStoreOrder()` |
| Respuestas libres | `getMistralReply()` / `getGeminiReply()` |
| Recorte de respuestas | `shortenReply()` |
| Comandos del dueño | `handleOwnerCommand()` |
| Notificaciones de pedidos | `store.setOrderNotifier()` |

## Reglas generales actuales

- La IA responde en máximo **3 líneas y 320 caracteres**.
- Los mensajes determinísticos, menús y confirmaciones no se recortan.
- El menú principal tiene 4 opciones.
- El CTA se omite cuando ya hay opciones, menú o modo conversación.
- El stock solo se descuenta al confirmar un pedido.

---

## 1. Onboarding y conversación

### 01. Primer saludo de contacto nuevo

- **Contexto:** el contacto escribe por primera vez.
- **Entrada:** `Hola`
- **Tipo:** D
- **Generado por:** `sendWelcomeMessage()`
- **Respuesta esperada:**

> ¡Hola, [Nombre]! Qué gusto saludarte. Soy NEXUS. ¿Cómo estás hoy?

- **Reglas:** sin menú, sin CTA, sin venta.
- **CTA:** No · **Menú:** No · **Notifica:** No.

### 02. Segundo mensaje genérico: aparece el menú

- **Contexto:** ya se envió la bienvenida.
- **Entrada:** `Hola`
- **Tipo:** D
- **Generado por:** `showMainMenu()` / `buildMainMenu()`
- **Respuesta esperada:**

> Claro, sigamos.
> ¿Qué te gustaría hacer hoy?
>
> 1. Asesoría — 30 min
> 2. Demo — 45 min
> 3. Conversar
> 4. Tienda
>
> Responde 1, 2, 3 o 4.

- **Reglas:** una sola vez; sin CTA.
- **CTA:** No · **Menú:** Sí · **Notifica:** No.

### 03. Primer mensaje con pregunta concreta

- **Contexto:** contacto nuevo pregunta algo específico.
- **Entrada:** `¿Qué incluye una página web?`
- **Tipo:** IA
- **Generado por:** `getMistralReply()` / `getGeminiReply()`
- **Respuesta esperada (ejemplo):**

> Una página web reúne tu propuesta, tus servicios y un canal de contacto claro. Lo importante es que sea rápida, adaptable y fácil de entender para tu cliente.
>
> —
> ¿Agendamos? 1 Asesoría · 2 Demo · 3 Conversar · 4 Tienda

- **Reglas:** no forzar el menú; máximo 3 líneas de cuerpo.
- **CTA:** Sí · **Menú:** No · **Notifica:** No.

### 04. Saludo de contacto recurrente

- **Contexto:** el contacto ya conversó antes y ya recibió el menú.
- **Entrada:** `Hola`
- **Tipo:** IA
- **Generado por:** `getMistralReply()` / `getGeminiReply()`
- **Respuesta esperada (ejemplo):**

> ¡Hola de nuevo! Qué bueno tenerte por aquí. ¿En qué te puedo ayudar hoy?
>
> —
> ¿Agendamos? 1 Asesoría · 2 Demo · 3 Conversar · 4 Tienda

- **Reglas:** no repetir el menú; no repetir la presentación completa.
- **CTA:** Sí · **Menú:** No · **Notifica:** No.

### 05. Cliente expresa tristeza o cansancio

- **Contexto:** el mensaje tiene intención emocional.
- **Entrada:** `Hoy estoy muy cansada y no sé por dónde empezar`
- **Tipo:** IA
- **Generado por:** `getMistralReply()` con `conversationMode`
- **Respuesta esperada (ejemplo):**

> Te entiendo. Hay días en los que todo pesa más y no pasa nada por detenerse un momento. ¿Quieres contarme qué es lo que más te está cansando hoy?

- **Reglas:** primero validar; sin menú ni CTA; máximo 3 líneas.
- **CTA:** No · **Menú:** No · **Notifica:** No.

### 06. Cliente habla de familia o pide consejo

- **Contexto:** conversación personal o de sabiduría.
- **Entrada:** `Tengo un problema con mi familia y no sé qué hacer`
- **Tipo:** IA
- **Generado por:** `getMistralReply()` con `conversationMode`
- **Respuesta esperada (ejemplo):**

> Gracias por confiarme algo tan personal. A veces la familia necesita más escucha que respuestas. ¿Qué es lo que más te duele de esta situación?

- **Reglas:** usar una frase de sabiduría solo si encaja; sin venta.
- **CTA:** No · **Menú:** No · **Notifica:** No.

### 07. Cliente dice “solo quiero conversar”

- **Contexto:** intención explícita de conversación.
- **Entrada:** `Solo quiero conversar un rato`
- **Tipo:** IA
- **Generado por:** `getMistralReply()` con `conversationMode`
- **Respuesta esperada (ejemplo):**

> Claro que sí. A veces hace bien hablar sin prisa. ¿Qué te gustaría compartir conmigo?

- **Reglas:** no iniciar flujo de citas; no mostrar menú.
- **CTA:** No · **Menú:** No · **Notifica:** No.

### 08. Cliente escribe `menu` después de varios mensajes

- **Contexto:** el cliente pide volver a las opciones.
- **Entrada:** `menu`
- **Tipo:** D
- **Generado por:** `showMainMenu()`
- **Respuesta esperada:**

> Claro, sigamos.
> ¿Qué te gustaría hacer hoy?
>
> 1. Asesoría — 30 min
> 2. Demo — 45 min
> 3. Conversar
> 4. Tienda
>
> Responde 1, 2, 3 o 4.

- **Reglas:** el comando explícito siempre muestra el menú.
- **CTA:** No · **Menú:** Sí · **Notifica:** No.

### 09. Respuesta de IA demasiado larga

- **Contexto:** el modelo genera un texto con títulos y listas.
- **Entrada:** `Necesito que me expliques todo sobre mi proyecto`
- **Tipo:** IA + recorte
- **Generado por:** `getMistralReply()` → `shortenReply()`
- **Salida antes del recorte (ejemplo):**

> **Vamos a priorizar lo que más te conviene hoy:**
> 1. Asesoría técnica...
> 2. Revisión de instrucciones...
> ---
> **Tip técnico:** ...

- **Salida final esperada:**

> Vamos a priorizar lo que más te conviene hoy:
> 1. Asesoría técnica rápida: para ajustar lo urgente con el programador.
> 2. Revisión de instrucciones: el programador ya está revisando el resumen.

- **Reglas:** máximo 3 líneas / 320 caracteres; elimina `---` y títulos.
- **CTA:** Sí, si no hay menú · **Menú:** No.

### 10. Cliente saluda después de recibir el menú

- **Contexto:** el menú ya fue enviado, pero el cliente vuelve a saludar.
- **Entrada:** `Buenas`
- **Tipo:** IA
- **Generado por:** `getMistralReply()`
- **Respuesta esperada (ejemplo):**

> ¡Buenas! Qué gusto leerte. ¿Seguimos con lo que estábamos viendo o prefieres contarme algo nuevo?

- **Reglas:** no repetir el menú completo.
- **CTA:** Sí · **Menú:** No · **Notifica:** No.

---

## 2. Planes y asesoría

### 11. Pregunta por precios o planes

- **Contexto:** el cliente pregunta cuánto cuesta o qué planes hay.
- **Entrada:** `¿Cuánto cuestan los planes?`
- **Tipo:** D
- **Generado por:** rama `planIntent()` de `messages.upsert`
- **Respuesta esperada:**

> Para no venderte humo: el plan correcto depende de lo que quieras lograr. Si tu meta es vender, una tienda online te ordena catálogo, pedidos y stock; si es presencia, una landing clara puede convertir mejor. Si quieres, lo profundizamos en una Asesoría con tu caso real.
>
> —
> ¿Agendamos? 1 Asesoría · 2 Demo · 3 Conversar · 4 Tienda

- **Reglas:** no inventar precios; ofrecer Asesoría.
- **CTA:** Sí · **Menú:** No · **Notifica:** No.

### 12. Cliente inicia Asesoría: primera pregunta

- **Contexto:** el cliente elige `1` o `Asesoría`.
- **Entrada:** `1`
- **Tipo:** D
- **Generado por:** `startServiceFlow()` / `buildQuestionMenu()`
- **Respuesta esperada:**

> ¿Qué tipo de negocio tienes?
> 1. Ropa
> 2. Comida
> 3. Servicios
> 4. Artesanías
> 5. Otro
> 6. Ir al principio
>
> Responde 1-6.

- **Reglas:** el primer submenú incluye “Ir al principio”.
- **CTA:** No · **Menú:** Sí · **Notifica:** No.

### 13. Cliente completa preguntas de Asesoría: fecha

- **Contexto:** terminó las preguntas de negocio.
- **Entrada:** respuestas guardadas
- **Tipo:** D
- **Generado por:** `beginDateSelection()` / `buildDateMenu()`
- **Respuesta esperada (ejemplo):**

> ¿Qué día prefieres?
> 1. lunes, 24 de noviembre
> 2. martes, 25 de noviembre
> 3. miércoles, 26 de noviembre
> 4. jueves, 27 de noviembre
> 5. viernes, 28 de noviembre
>
> Responde con el número.

- **Reglas:** mostrar solo días con cupo.
- **CTA:** No · **Menú:** Sí · **Notifica:** No.

### 14. Cliente elige horario: cita confirmada

- **Contexto:** el cliente eligió día y hora disponible.
- **Entrada:** `1`
- **Tipo:** D
- **Generado por:** `createAppointment()` / `sendAndStoreReply()`
- **Respuesta esperada (ejemplo):**

> Listo, tu cita quedó confirmada.
>
> Asesoría (30 min)
> lunes, 24 de noviembre a las 10:00 a. m.
> Código: A-1001
>
> Si no puedes asistir, escribe: cancelar A-1001

- **Reglas:** crear la cita y notificar al dueño.
- **CTA:** No · **Menú:** No · **Notifica:** Sí.

### 15. Cliente inicia Demo

- **Contexto:** el cliente elige `2` o `Demo`.
- **Entrada:** `2`
- **Tipo:** D
- **Generado por:** `startServiceFlow()` / `buildQuestionMenu()`
- **Respuesta esperada:**

> ¿Qué te gustaría ver en la demo?
> 1. Tienda online
> 2. Página web / landing
> 3. WhatsApp integrado
> 4. Panel autoadministrable
> 5. Otra cosa
> 6. Ir al principio
>
> Responde 1-6.

- **Reglas:** flujo similar a Asesoría.
- **CTA:** No · **Menú:** Sí · **Notifica:** No.

### 16. Cliente inicia Conversar

- **Contexto:** el cliente elige `3` o `Conversar`.
- **Entrada:** `3`
- **Tipo:** D
- **Generado por:** `startTeachingFlow()` / `buildQuestionMenu()`
- **Respuesta esperada:**

> ¿De qué te gustaría conversar?
> 1. Cómo funciona una página web
> 2. Cómo funciona una tienda online
> 3. WhatsApp Business
> 4. SEO y marketing
> 5. Dominio y hosting
> 6. Otro tema
> 7. Ir al principio
>
> Responde 1-7.

- **Reglas:** tono amigable; no vender planes.
- **CTA:** No · **Menú:** Sí · **Notifica:** No.

### 17. Cierre de Conversar

- **Contexto:** el cliente terminó tema, negocio y comodidad.
- **Entrada:** respuestas del flujo
- **Tipo:** D
- **Generado por:** `showTeachingExplanation()`
- **Respuesta esperada:**

> [Explicación breve y amigable sobre el tema.]
>
> ¿Quieres que un operador te acompañe con esto?
> 1. Sí, agendar Asesoría
> 2. Sí, agendar Demo
> 3. Seguir conversando por aquí
> 4. Hablar con un operador

- **Reglas:** no repetir el menú principal.
- **CTA:** No · **Menú:** Sí · **Notifica:** No.

### 18. Cliente elige hablar con un operador

- **Contexto:** el cliente elige la opción 4 del cierre de Conversar.
- **Entrada:** `4`
- **Tipo:** D
- **Generado por:** `requestOperatorContact()`
- **Respuesta al cliente:**

> Perfecto. En cualquier momento un operador te contactará.

- **Notificación al dueño:**

> Solicitud para hablar con un operador
> Cliente: [Nombre]
> Número: [Número]

- **Reglas:** no crear cita; limpiar el flujo.
- **CTA:** No · **Menú:** No · **Notifica:** Sí.

---

## 3. Tienda por WhatsApp

### 19. Cliente entra a Tienda

- **Contexto:** el cliente elige `4` o `tienda`.
- **Entrada:** `4`
- **Tipo:** D
- **Generado por:** `handleStoreChat()` / `sendStoreCategories()`
- **Respuesta esperada:**

> Tienda N1 NEXUS
>
> 1. Audio (10)
> 2. Wearables (10)
> 3. Hogar inteligente (10)
> 4. Gaming (10)
> 5. Energía y accesorios (10)
>
> 0. Volver al menú

- **Reglas:** no mostrar todos los productos de golpe.
- **CTA:** No · **Menú:** Sí · **Notifica:** No.

### 20. Cliente elige una categoría

- **Contexto:** el cliente responde `1` en Tienda.
- **Entrada:** `1`
- **Tipo:** D
- **Generado por:** `sendStoreProducts()`
- **Respuesta esperada (ejemplo):**

> Audio
>
> 1. Aura Buds ANC — $249.000
> 2. Pulse One — $329.000
> 3. Studio Monitor N1 — $589.000
> 4. Bass Cube — $399.000
> 5. Air Clip — $199.000
> ...
> 10. DJ Core — $849.000
>
> 0. Volver a categorías

- **Reglas:** máximo 10 productos; indicar agotados si aplica.
- **CTA:** No · **Menú:** Sí · **Notifica:** No.

### 21. Cliente elige un producto: imagen y variantes

- **Contexto:** el cliente elige un producto.
- **Entrada:** `1`
- **Tipo:** D + imagen
- **Generado por:** `sendStoreProduct()` / `sendStoreProductImage()`
- **Respuesta esperada:**

> [Imagen del producto: Aura Buds ANC — $249.000]
>
> Aura Buds ANC
> Audífonos inalámbricos con cancelación activa.
>
> Variantes:
> 1. Negro — $249.000 (3 disponibles)
> 2. Blanco — $259.000 (2 disponibles)
>
> 0. Volver a productos

- **Reglas:** si no hay imagen, se envía solo el texto.
- **CTA:** No · **Menú:** Sí · **Imagen:** Sí · **Notifica:** No.

### 22. Cliente elige variante y cantidad

- **Contexto:** el cliente eligió una variante.
- **Entrada:** `1`
- **Tipo:** D
- **Generado por:** `handleStoreChat()` → paso `store_quantity`
- **Respuesta esperada:**

> ¿Cuántas unidades de Aura Buds ANC (Negro) quieres?
> Máximo disponible: 3.
>
> 0. Volver

- **Reglas:** validar que la cantidad no supere el stock.
- **CTA:** No · **Menú:** Sí · **Notifica:** No.

### 23. Cliente confirma pedido por WhatsApp

- **Contexto:** el cliente elige cantidad y confirma.
- **Entrada:** `2`
- **Tipo:** D
- **Generado por:** `store.createStoreOrder()`
- **Respuesta al cliente:**

> Pedido PED-1001 creado.
>
> 2x Aura Buds ANC (Negro)
> Total: $498.000
>
> Un operador te contactará para coordinar el pago y la entrega.

- **Notificación al dueño:**

> Nuevo pedido web PED-1001
>
> Cliente: [Nombre]
> Teléfono: [Número]
> Pedido:
> - 2x Aura Buds ANC (Negro) — $498.000
>
> Total: $498.000
> Estado: Nuevo

- **Reglas:** no descontar stock al crear; el pedido queda en `nuevo`.
- **CTA:** No · **Menú:** No · **Notifica:** Sí.

### 24. Producto o variante agotada

- **Contexto:** el cliente elige una variante sin stock.
- **Entrada:** `2`
- **Tipo:** D
- **Generado por:** `sendStoreProduct()` / `handleStoreChat()`
- **Respuesta esperada:**

> Aura Buds ANC
> Audífonos inalámbricos con cancelación activa.
>
> Variantes:
> 1. Negro — $249.000 (3 disponibles)
> 2. Blanco — $259.000 (agotado)
>
> 0. Volver a productos

- **Reglas:** la variante agotada no se puede seleccionar.
- **CTA:** No · **Menú:** Sí · **Notifica:** No.

### 25. Producto sin imagen

- **Contexto:** el producto no tiene imágenes cargadas.
- **Entrada:** `1`
- **Tipo:** D
- **Generado por:** `sendStoreProduct()` sin `sendStoreProductImage()`
- **Respuesta esperada:**

> Aura Buds ANC
> Audífonos inalámbricos con cancelación activa.
>
> Variantes:
> 1. Negro — $249.000 (3 disponibles)
>
> 0. Volver a productos

- **Reglas:** no enviar imagen vacía ni romper el flujo.
- **CTA:** No · **Menú:** Sí · **Imagen:** No · **Notifica:** No.

---

## 4. Web y pedidos

### 26. Pedido creado desde la web

- **Contexto:** el cliente finaliza el carrito en la tienda web.
- **Entrada:** `POST /api/store/pedidos`
- **Tipo:** D / API
- **Generado por:** `store.createStoreOrder()`
- **Respuesta esperada (JSON):**

> `{ "success": true, "order": { "code": "PED-1001", "status": "nuevo", "total": 498000 }, "whatsappUrl": "https://wa.me/..." }`

- **Regla:** recalcular precios y validar stock en el servidor.
- **CTA:** No · **Menú:** No · **Notifica:** Sí.

### 27. Aviso de pedido nuevo al dueño

- **Contexto:** se creó un pedido web o de WhatsApp.
- **Entrada:** evento `created`
- **Tipo:** D
- **Generado por:** `store.setOrderNotifier()` / `formatStoreNotification()`
- **Respuesta esperada:**

> Nuevo pedido web PED-1001
>
> Cliente: [Nombre]
> Teléfono: [Número]
> Pedido:
> - 1x [Producto] ([Variante]) — $[Total]
>
> Total: $[Total]
> Estado: Nuevo

- **Reglas:** enviar al WhatsApp del dueño y a `OWNER_PHONES`.
- **CTA:** No · **Menú:** No · **Notifica:** Sí.

### 28. Aviso de pedido confirmado

- **Contexto:** el administrador confirma el pedido.
- **Entrada:** cambio a `confirmado`
- **Tipo:** D
- **Generado por:** `formatStoreNotification(order, 'confirmed')`
- **Respuesta esperada:**

> Pedido confirmado PED-1001
>
> Cliente: [Nombre]
> Total: $[Total]
> Stock actualizado.

- **Reglas:** avisar solo al confirmar.
- **CTA:** No · **Menú:** No · **Notifica:** Sí.

### 29. Confirmación descuenta stock

- **Contexto:** el pedido pasa de `nuevo` a `confirmado`.
- **Entrada:** `confirmado`
- **Tipo:** D / lógica interna
- **Generado por:** ruta de estado de pedido en `store/store.js`
- **Resultado esperado:**

> Variante Negro: stock 3 → 2
> Pedido: nuevo → confirmado

- **Reglas:** validar stock antes de descontar; nunca dejar stock negativo.
- **CTA:** No · **Menú:** No · **Notifica:** Sí.

### 30. Cancelación devuelve stock

- **Contexto:** se cancela un pedido que ya estaba confirmado.
- **Entrada:** `cancelado`
- **Tipo:** D / lógica interna
- **Generado por:** ruta de estado de pedido en `store/store.js`
- **Resultado esperado:**

> Variante Negro: stock 2 → 3
> Pedido: confirmado → cancelado

- **Reglas:** devolver solo si el pedido estaba confirmado.
- **CTA:** No · **Menú:** No · **Notifica:** No.

### 31. Dueño consulta `#pedidos`

- **Contexto:** el dueño escribe desde su propio WhatsApp.
- **Entrada:** `#pedidos`
- **Tipo:** D
- **Generado por:** `handleOwnerCommand()` / `formatStoreOrderList()`
- **Respuesta esperada:**

> Pedidos recientes
> PED-1001 · [Cliente] · $498.000 · Nuevo
> PED-1000 · [Cliente] · $249.000 · Confirmado
>
> Escribe #pedido CODIGO para ver el detalle.

- **Reglas:** mostrar máximo 10 pedidos.
- **CTA:** No · **Menú:** No · **Notifica:** No.

---

## 5. Operación y casos especiales

### 32. Nota de voz transcrita correctamente

- **Contexto:** el cliente envía una nota de voz.
- **Entrada:** audio OGG/Opus de 8 segundos.
- **Tipo:** D + IA
- **Generado por:** `processIncomingAudio()` / `transcribeAudio()` / IA
- **Transcripción esperada:**

> Hola, quiero saber si tienen audífonos con cancelación de ruido.

- **Respuesta esperada (ejemplo):**

> Sí, tenemos Aura Buds ANC con cancelación activa. ¿Los buscas para música, trabajo o viajes?
>
> —
> ¿Agendamos? 1 Asesoría · 2 Demo · 3 Conversar · 4 Tienda

- **Reglas:** la transcripción se guarda como mensaje del cliente.
- **CTA:** Sí · **Menú:** No · **Notifica:** No.

### 33. Error al transcribir una nota de voz

- **Contexto:** Mistral no responde o el audio está vacío.
- **Entrada:** audio no procesable.
- **Tipo:** D
- **Generado por:** `processIncomingAudio()`
- **Respuesta esperada:**

> No pude procesar tu nota de voz. ¿Me la puedes escribir, por favor?

- **Reglas:** conservar el audio; no enviarlo a la IA.
- **CTA:** No · **Menú:** No · **Notifica:** No.

### 34. Pregunta desconocida

- **Contexto:** el cliente pregunta algo fuera del conocimiento del bot.
- **Entrada:** `¿Trabajan con energía solar industrial?`
- **Tipo:** IA
- **Generado por:** `getMistralReply()` con `manejo_desconocimiento`
- **Respuesta esperada (ejemplo):**

> Es una pregunta muy interesante, pero no tengo esa información detallada en este momento. ¿Quieres que lo revisemos juntos en una Asesoría?
>
> —
> ¿Agendamos? 1 Asesoría · 2 Demo · 3 Conversar · 4 Tienda

- **Reglas:** no inventar; ofrecer Asesoría.
- **CTA:** Sí · **Menú:** No · **Notifica:** No.

### 35. Recordatorio de cita 24 h / 1 h

- **Contexto:** el cliente tiene una cita próxima.
- **Entrada:** temporizador del scheduler.
- **Tipo:** D
- **Generado por:** `processAppointmentReminders()`
- **Respuesta esperada:**

> Recordatorio: tienes una cita de Asesoría el [Fecha] a las [Hora]. Código: [Código]. Si no puedes asistir, escribe: cancelar [Código].

- **Reglas:** 24 h y 1 h antes; no añadir CTA.
- **CTA:** No · **Menú:** No · **Notifica:** No.

### 36. Recordatorio por inactividad

- **Contexto:** el cliente no responde en 10 minutos.
- **Entrada:** temporizador de inactividad.
- **Tipo:** IA / D
- **Generado por:** lógica de inactividad
- **Respuesta esperada (ejemplo):**

> ¿Seguimos? Puedo ayudarte a elegir la mejor opción para tu proyecto. ¿Qué parte te gustaría revisar primero?

- **Reglas:** una vez por mensaje; no durante un flujo activo.
- **CTA:** Sí, si corresponde · **Menú:** No.

### 37. Respuesta programada al volver un cliente

- **Contexto:** el cliente vuelve después del tiempo configurado.
- **Entrada:** `Hola, volví`
- **Tipo:** D
- **Generado por:** `getScheduledReplyForIncoming()`
- **Respuesta esperada (ejemplo):**

> ¡Qué bueno tenerte de vuelta! Cuéntame en qué te puedo ayudar.

- **Reglas:** reemplaza la respuesta normal de ese mensaje; no se suma IA ni CTA.
- **CTA:** No · **Menú:** No · **Notifica:** No.

### 38. Llamada rechazada

- **Contexto:** el cliente llama por voz o video.
- **Entrada:** evento `call` con `status: offer`.
- **Tipo:** D
- **Generado por:** `handleIncomingCall()`
- **Respuesta al cliente:**

> Gracias por contactarnos. En este momento nuestro sistema no recibe llamadas telefónicas. Pronto un operador se pondrá en contacto contigo. ¡Gracias!

- **Reglas:** rechazar la llamada, guardar el mensaje y registrar en `database/call-log.json`.
- **CTA:** No · **Menú:** No · **Notifica:** Sí, mediante el registro de llamadas.

### 39. CTA omitido porque ya hay menú u opciones

- **Contexto:** una respuesta de IA contiene opciones numeradas.
- **Entrada:** `¿Qué opciones tengo?`
- **Tipo:** IA
- **Generado por:** `sendAndStoreReply()` / `appendCta()`
- **Respuesta esperada:**

> Tienes estas opciones:
> 1. Asesoría
> 2. Demo
> 3. Conversar

- **Reglas:** `hasNumberedOptions()` detecta opciones y no añade CTA.
- **CTA:** No · **Menú:** Sí · **Notifica:** No.

### 40. CTA omitido en modo conversación libre

- **Contexto:** el cliente está hablando de un tema personal.
- **Entrada:** `A veces siento que no avanzo`
- **Tipo:** IA
- **Generado por:** `getMistralReply()` con `conversationMode`
- **Respuesta esperada (ejemplo):**

> A veces avanzar no se siente como avanzar, sino como sostener. No tienes que resolverlo todo hoy. ¿Qué es lo que más te gustaría ordenar primero?

- **Reglas:** sin menú, sin CTA y sin venta; máximo 3 líneas.
- **CTA:** No · **Menú:** No · **Notifica:** No.

---

## Cierre

Estos 40 escenarios sirven como base para comparar respuestas, detectar cambios de tono, revisar longitudes y comprobar que cada flujo respete sus reglas. Los textos de IA son ejemplos de referencia; los textos determinísticos deben compararse contra el código.
