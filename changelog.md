# Changelog

Registro de cambios del proyecto N1 NEXUS VIP. Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [2026-12-03] — Logo del store, sitemap para agentes y arranque en 3091

### Changed
- **Logo en la tienda**: el header y el footer de `public/store/index.html` ahora usan `public/store/img/brand/logo.jpg` (1024×1024) en lugar del texto "N1" del `.brand-mark`. Se añadió `.brand-logo { object-fit: cover; background: transparent; }` en `public/store/store.css`.
- **Servidor local**: PM2 quedó apuntando a este proyecto (`bot-test_nexus_02_3205956494`) en el puerto 3091, reemplazando la instancia anterior de `servidor01\...\wpp-node-simple` (3045).
- **Sitemap para agentes (isagentready)**: `/sitemap.xml` ahora es un `sitemapindex` con tres hijos (`/sitemap-pages.xml`, `/sitemap-categories.xml`, `/sitemap-products.xml`) para evitar los 429 de hCDN contra XML dinámicos grandes. Se añadieron `/sitemap_index.xml` y `/sitemap-index.xml` (antes caían en el catch-all y redirigían a `/login`).
- **Cache-Control** `public, max-age=3600` en todos los sitemaps, `robots.txt`, `llms.txt` y `home.md`.
- **`robots.txt`**: grupos explícitos para `GPTBot`, `ChatGPT-User`, `OAI-SearchBot`, `ClaudeBot`, `Claude-Web`, `PerplexityBot`, `Google-Extended`, `CCBot`, `Googlebot` y `Bingbot`, manteniendo `Sitemap:` y `Content-Signal`.
- **`buildSeoHead()`**: añade `<link rel="sitemap" type="application/xml" href="…/sitemap.xml" />` en el HTML.
- **Negociación de contenido**: el homepage solo devuelve Markdown cuando `text/markdown` tiene más prioridad (q) que `text/html`; antes cualquier `Accept` que lo mencionara devolvía Markdown y los escáneres no veían el JSON-LD. `Vary` ahora incluye `Accept`.

### Note
- Config de opencode: `glm-4.7-flash` con `limit.output = 6000` en `~/.config/opencode/opencode.jsonc` (requiere reiniciar opencode para aplicarse).

## [2026-12-02] — Modo RGB (tema claro gaming)

### Added
- **Modo RGB / tema claro gaming en la tienda pública**: botón `#rgbToggle` en el header (junto al selector ES/EN) que activa `html.rgb-on` y enciende efectos RGB animados **sin cambiar el fondo oscuro base** (`--bg` se mantiene). Estado persistido en `localStorage` (`nexus-rgb`, default apagado), aplicado antes del primer pintado con un script inline en `public/store/index.html` para evitar parpadeo.
- **Efectos** (todos en `public/store/store.css` bajo `html.rgb-on`, con `@keyframes rgb-slide/rgb-glow/rgb-ring/rgb-hue/rgb-ambient/rgb-fab-glow`):
  - Halo RGB animado en botones (`.primary-button`, `.cart-button`, `.ghost-button`, `.variant-button`, `.rgb-toggle`).
  - Anillo RGB animado en tarjetas y paneles (`.product-card`, `.category-card`, `.hero-card`, `.portfolio-group`, `.free-zone-card`, `.automation-feature`, y `.modal-card`/`.cart-drawer` solo cuando están abiertos).
  - Franja LED arcoíris en el borde inferior del header y superior del footer.
  - Títulos con degradado arcoíris animado (hero, `section-head`, páginas estáticas, ficha de producto, carrito/modal y estados vacíos).
  - FAB de WhatsApp con glow ciclado y `brand-mark` con `hue-rotate`.
  - Brillo ambiental de fondo (`body::before` fijo, `z-index:-1`, `pointer-events:none`) que no modifica el `background` del body.
- Clave i18n `theme.rgb` en ES/EN para el `aria-label` del botón y atributo `aria-pressed` sincronizado.

### Changed
- **Accesibilidad**: `@media (prefers-reduced-motion: reduce)` desactiva todas las animaciones del modo RGB; en móvil (≤700px) el botón RGB se compacta.
- Documentación actualizada: `AGENTS.md`, `instrucciones.md` y este changelog.

## [2026-12-02] — Tienda en inglés (i18n)

### Added
- **Tienda pública bilingüe ES/EN**: la tienda detecta el idioma por la cookie `nexus_lang` (`es|en`, 1 año) y, si no existe, por `Accept-Language`; las rutas en inglés son `/en`, `/en/categoria/:slug`, `/en/producto/:slug`, `/en/quienes-somos`, `/en/contacto`, `/en/terminos-y-condiciones` y `/en/automatizacion`. El middleware del `publicRouter` redirige 302 a `/en…` para preferencia inglesa sin cookie y de vuelta a `/…` con cookie `es`, y responde con `Vary: Accept-Language, Cookie`.
- **Diccionario de interfaz**: `public/store/i18n.js` con `window.NEXUS_I18N` (`es`/`en`, ~242 claves cada uno). `public/store/store.js` usa `state.lang`, `t(clave, vars)`, `field()`, `setting()` y `localPath()`; `public/store/index.html` incorpora `data-i18n`, `data-i18n-placeholder`, `data-i18n-aria` y el botón `#langToggle` con estilo `.lang-toggle`.
- **Contenido traducido en datos**: `nameEn`/`shortDescriptionEn`/`descriptionEn` en los 43 productos activos, `nameEn` en todas las variantes, `nameEn`/`descriptionEn` en las 5 categorías activas, `taglineEn`/`heroTitleEn`/`heroTextEn`/`shippingTextEn`/`warrantyTextEn`/`deliveryTextEn`/`developerRoleEn` en `settings.json` y `titleEn`/`subtitleEn`/`nameEn`/`labelEn` en `portfolio.json`.
- **SEO y agentes bilingües**: `pageMeta()`, `buildSeoHead()`, `buildSchema()` y `storePageHtml()` generan por idioma título, descripción, canonical, hreflang ES/EN/x-default, Open Graph y JSON-LD (incluye `Product`) inyectados en los marcadores `<!--seo-head-->` y `<!--seo-schema-->`. `/sitemap.xml` lista ambas variantes con `xhtml:link`; se añaden `/en/llms.txt` y `/en/home.md`; el header `Link` y las herramientas WebMCP son conscientes del idioma.

### Changed
- **Traducciones preservadas en el admin**: `normalizeProductInput()` en `store/store.js` conserva `nameEn`, `shortDescriptionEn`, `descriptionEn` y el `nameEn` de las variantes (emparejadas por id) al guardar desde `/admin`.
- **Español intacto**: admin, login y el bot de WhatsApp siguen solo en español; los precios se mantienen en COP y el carrito (`nexus-store-cart-v1`) se comparte entre idiomas.
- Documentación actualizada: `AGENTS.md`, `instrucciones.md` y este changelog.

## [2026-12-02]

### Security
- **Advisories de Axios (DoS)**: se actualiza `axios` de 1.18.1 a **1.22.0** (`package.json` → `^1.22.0`, lockfile actualizado), lo que resuelve dos issues del rango afectado (1.0.0–1.20.0, fijados en 1.21.0):
  - **Starvation del event loop por rate-limiting** (`maxRate` positivo < 2 B/s en el adaptador HTTP de Node; un chunk de ≥101 bytes reencola el mismo buffer en `process.nextTick()` y bloquea el proceso). El proyecto no usa `maxRate` en ningún archivo.
  - **Consumo de recursos en la serialización** (`toFormData`/`params` con claves terminadas en `[]`: un objeto `{length: N}` grande provoca una asignación síncrona masiva antes de enviar la petición). El proyecto no usa `toFormData`, multipart, `paramsSerializer` ni claves `[]`; solo hace POSTs JSON a Mistral/Gemini.
  Actualización de higiene de dependencias; el repo no exponía ninguno de los dos sinks. Sin cambios de código.
- **DoS en Engine.IO (chunked polling POST)**: se agrega `"overrides": { "engine.io": "^6.6.13" }` en `package.json` y se actualiza el lockfile, resolviendo `engine.io@6.6.13` (antes 6.6.9, vulnerable a buffering sin límite que podía agotar memoria vía POST de polling con muchos chunks pequeños). `socket.io` permanece en 4.8.3. Sin cambios de código en `server.js`.

### Changed
- **Área Software rediseñada**: la categoría Software ahora solo ofrece los planes Essential, Start y Pro (comprables). Los planes Enterprise y Diamante quedaron desactivados (ocultos) en `database/store/products.json` y en sus seeds `store/seed-plan-enterprise.json` y `store/seed-plan-diamante.json`.
- **Software como Servicio (SaaS)**: en lugar de Enterprise y Diamante se agrega la card `prd_plan_saas` ("Software como Servicio — Cotización a medida") con `pricePending` y `stockPending`, sin precio fijo. Invita a cotizar a medida con un CTA "Cotizar a medida" que abre WhatsApp con el mensaje `Hola, quiero cotizar el servicio de software a medida (Software como Servicio — Cotización a medida).` Seed en `store/seed-plan-saas.json`, registrada en `overrideFiles` de `store/store.js` e insertada en `database/store/products.json`.
- **Frontend**: `public/store/store.js` detecta la card de cotización (`isQuoteProduct()`) y muestra "Cotizar a medida" / "Cotizar" en tarjeta, overlay y detalle, sustituyendo el botón de carrito deshabilitado por un enlace "Cotizar a medida" por WhatsApp.
- **Automatización sin precios (promoción)**: `/automatizacion` y el banner `renderAutomationPromo()` ya no muestran precios mensuales (se eliminaron los niveles Básico/Estándar/Pro/Full N1 con valor). Ahora la automatización se presenta como una promoción incluida sin costo mensual adicional en cualquier plan de Software (`renderAutomation()` + `.automation-included` en `store.css`), con enlaces a `/categoria/software` y WhatsApp. El hero y la card SaaS también se ajustaron (se quitó "desde $30.000").
- **Zona Free en Software**: nueva sección `renderFreeZone()` en la categoría Software, después de la grilla de planes, para conocer la tecnología gratis con tres accesos: Bot en vivo (WhatsApp), Demo web (primer enlace del portafolio o `/automatizacion`) y Tienda online (`/`). Incluye una invitación "Te hacemos el demo de tu idea o negocio para que empieces hoy mismo" con CTA por WhatsApp. Sin precios. Estilos `.free-zone*` en `public/store/store.css`.
- Documentación actualizada: `AGENTS.md`, `instrucciones.md` y este changelog.

### Added
- **Preparación para agentes de IA (n1nexus.com)**: nuevas rutas en el `publicRouter` (antes del auth) — `/robots.txt` con `Content-Signal: search=yes, ai-train=no` y puntero al sitemap; `/sitemap.xml` dinámico (páginas estáticas + categorías activas + productos activos); `/llms.txt` y `/home.md` en Markdown; y `/.well-known/mcp/server-card.json` (SEP-1649, endpoint `/mcp`, CORS `*`). La ruta HTML del SPA emite `Link` (RFC 8288 → llms.txt + alterno Markdown) y `Content-Signal`, y `/` responde `text/markdown` con `Accept: text/markdown`.
- **Metadatos y datos estructurados**: `public/store/index.html` ahora incluye `link rel="canonical"`, un `<h1>` de respaldo y JSON-LD `@graph` (`Organization`, `WebSite`, `AboutPage`, `ContactPage`, `WebPage`) con correo y teléfono legibles por máquina. El footer añade un enlace `mailto:` y la página **Contacto** (`/contacto`, `renderContact()`). Las páginas de categoría y los estados 404/error usan `<h1>`; el canonical se actualiza por ruta en el cliente.
- **WebMCP**: `registerWebMcpTools()` en `public/store/store.js` registra `search_products`, `get_product`, `list_categories` y `get_contact` con `document.modelContext`/`navigator.modelContext` cuando el navegador lo soporta.
- **Páginas Quiénes somos y Términos y condiciones**: nuevas rutas del SPA `/quienes-somos` (`renderAbout()`) y `/terminos-y-condiciones` (`renderTerms()`) en `public/store/store.js`, servidas por el `publicRouter` de `store/store.js`. Quiénes somos presenta la marca, qué hace y contacto; Términos cubre titular (N1 NEXUS — Carlos Andrés Rodríguez Peña), pedidos, precios, stock, pagos, envíos, garantías, cambios y propiedad intelectual. Contenido estático con datos de contacto tomados de `settings`. Enlaces en el nuevo `.footer-legal` de `public/store/index.html` y estilos `.static-*`/`.footer-legal` en `store.css`.
- **Guion Video 1 — "La historia de la web"**: nuevo archivo `promocion-video1-historia-web.md` con la idea general, la tabla de planos y la narración en español (tono documental emocional, ~2 min) para el Episodio 1 de la serie de storytelling de YouTube. Cierra con un teaser a N1 NEXUS que prepara el Episodio 2 (historia de la marca). Las imágenes se crearán después.

## [2026-11-30]

### Added
- **Demos de diseño web en la categoría Software**: nuevo archivo `database/store/portfolio.json` con ejemplos reales agrupados por tipo de negocio (Restaurantes, Domicilios, Barberías y belleza, Tecnología, Moda, Víveres y Portafolios). Se expone en `GET /api/store/catalogo` y se renderiza en `/categoria/software` como una sección de tarjetas con links (abren en pestaña nueva).
- **Promoción en el inicio**: la home muestra, tras la colección de categorías, un bloque "Tu página web, diseñada para convertir" con CTA a `/categoria/software` invitando a conocer los diseños.
- Estilos responsive para ambas secciones (`.portfolio-*` y `.promo-web`) en `public/store/store.css`.
- **Footer del desarrollador**: la tienda y la pantalla de login muestran la información del responsable — Carlos Andrés Rodríguez Peña (Responsable), ubicación principal Medellín, Colombia, teléfono 573205956494, la leyenda "GRACIAS DIOS * TODO" y el copyright 2027. Los seis campos (`developerName`, `developerRole`, `developerLocation`, `developerPhone`, `footerLegend`, `copyrightYear`) se guardan en `database/store/settings.json` y son editables desde la pestaña Ajustes de `/admin`.
- **Carrusel de video en la home**: el inicio muestra un carrusel de 3 videos en bucle (`public/store/video/carousel/carousel-1..3.mp4`) con transición, flechas y puntos de navegación, servidos en `/store/video/carousel/`. El hero (título, copy, CTA y tarjetas de catálogo/envíos/garantía/entrega) se superpone sobre el video para optimizar el espacio. Se renderiza con `renderHero()`/`bindCarousel()` en `public/store/store.js` y estilos `.hero-video`/`.hero-content` en `public/store/store.css`.
- **Título animado por renglones**: el hero divide el título en 4 renglones ("Tecnología" / "que se" / "siente" / "distinta.") que entran desde los laterales de forma alternada (izquierda → derecha → izquierda → derecha), se quedan 3 s y salen en la dirección opuesta, en loop infinito (`renderHeroTitle()` + `startHeroTitleLoop()` en `public/store/store.js`). La fuente pasa a Syne y el tamaño se ajusta para el formato de 4 líneas.
- **Imágenes de categorías**: las cinco categorías activas (Audio, Wearables, Energía y accesorios, Cámaras de acción y Software) ahora muestran su imagen en la tarjeta del home. Las imágenes viven en `public/store/img/categories/` (`audio.jpg`, `wearables.jpg`, `energia.jpg`, `camaras.jpg`, `software.jpg`), se referencian en `database/store/categories.json` (campo `image`) y se renderizan en `public/store/store.js` con overlay degradado para legibilidad.
- **Imagen de la sección Diseño web**: el bloque `.promo-web` de la home ahora soporta una imagen de fondo (`public/store/img/promo/promo-web.jpg`) con overlay degradado para legibilidad y fallback al degradado si la imagen no existe (`onerror`).
- **Franja marquee**: debajo del contenido y encima del footer se añade una franja desplazable de derecha a izquierda con la leyenda "NO TIENES QUE ESPERAR UN AÑO PARA TENER UN BUEN PRODUCTO · N1NEXUS.COM" en loop infinito, con colores RGB sutiles (degradado de baja opacidad) y pausa al pasar el cursor. Implementada en `public/store/index.html` (`.marquee`) y `public/store/store.css`.
- **Portadas de planes en JPG + texto superpuesto**: las cinco portadas de Software ahora son `.jpg` (`plan-<tier>-cover.jpg`, referenciadas en `products.json` y seeds), y sobre ellas se superpone por código el nombre del plan (usando `model`) y el precio, con la etiqueta "N1 NEXUS · PLAN", tanto en la tarjeta como en la vista de detalle (`planOverlay()` en `public/store/store.js` + `.plan-overlay` en `store.css`).
- **Mensaje de bienvenida del chat**: `sendWelcomeMessage()` (`server.js`) ahora saluda y enseña que en `n1nexus.com` el cliente encuentra su página web o productos tecnológicos de última generación, sin ofrecer un producto determinado.
- **Sección Automatización**: nueva sección en la home (`renderAutomation()` en `public/store/store.js` + `.automation*` en `store.css`) que explica las 5 capacidades del sistema (web/tienda, bot WhatsApp con IA, base de datos, tienda por WhatsApp, servicios y agenda) y muestra 4 niveles con precio mensual (Básico $30.000, Estándar $60.000, Pro $100.000, Full N1 $150.000) con CTA "Cotizar automatización por WhatsApp".
- **Automatización con página propia**: el detalle completo de Automatización se movió a su propia página `/automatizacion` (ruta servida en `store/store.js` + `renderAutomationPage()`), y en la home solo queda un banner compacto de publicidad (`renderAutomationPromo()`) con CTA "Conocer el servicio", para no saturar el inicio y darle protagonismo al resto de productos.
- **Publicidad de Automatización en Software**: la categoría Software ahora también muestra el banner de Automatización.
- **Prueba del bot vía WhatsApp**: se eliminó el chat de ejemplo embebido en `/automatizacion` (y su endpoint `POST /api/store/ai-demo`) y se reemplazó por un bloque "¿Quieres probar el bot?" con CTA "Ensayar el chat por WhatsApp" (`renderDemoWhatsApp()` en `public/store/store.js`). El bot real se prueba escribiendo al WhatsApp.
- **Imagen del banner de Automatización**: el banner `.automation-promo` (home y categoría Software) ahora muestra la imagen `public/store/img/automation/automation-whatsapp.jpg` de fondo con overlay degradado para legibilidad y fallback al degradado si la imagen no existe.
- **Hero de la página de Automatización**: `/automatizacion` ahora tiene un hero con la imagen `public/store/img/automation/automation-page.jpg` (`renderAutomationHero()` + `.automation-hero` en `store.css`) con el título "Tu negocio, trabajando solo." superpuesto, y se quitó el encabezado duplicado de `renderAutomation()`.

## [2026-11-24]

### Added
- **Recomendación de productos por IA**: `buildSystemPrompt()` inyecta un digest del catálogo físico activo (39 productos: audio, wearables, energía y cámaras) con nombre, categoría, precio en COP, descripción corta y enlace directo `https://n1nexus.com/producto/<slug>`, generado por `store.buildProductDigest()`. La IA recomienda máximo 1-2 productos por respuesta con precio y enlace; excluye los planes de Software (siguen explicándose en la Asesoría) y omite el digest en modo `CONVERSAR`.
- **Preguntas de precio de productos**: `planIntent` ya no intercepta mensajes que mencionan un producto de la tienda, y la respuesta de respaldo por palabras clave devuelve nombre, precio y enlace en lugar del texto de planes.

### Changed
- **Precios cargados en el catálogo (38 productos)**: se definió `price`, se desmarcó `pricePending` y se asignó el mismo precio a todas las variantes, tanto en `database/store/products.json` como en sus seeds de `store/`. Ya no quedan productos con “Precio por confirmar” y todos se pueden agregar al carrito y comprar por web y por WhatsApp.
  - Audio: Redmi Buds 6 Play $60.000, realme Buds T200 Lite $120.000, QCY T13 Pro $80.000, Redmi Buds 8 Active $100.000, Xiaomi Sound Pocket $80.000, Xiaomi Sound Outdoor $180.000, JBL Go 5 $220.000, Sony WH-CH520 $180.000, JBL Tune 530BT $190.000, soundcore Q20i $180.000, JBL Clip 5 $220.000, JBL Flip 7 $390.000, JBL Charge 6 $580.000.
  - Cámaras de acción: AKASO V50 Elite $600.000, AKASO Brave 7 $750.000, DJI Osmo Action 4 $900.000, Insta360 Ace Pro $1.500.000, GoPro HERO10 Black $1.600.000, Insta360 X4 Air Combo $1.800.000, AKASO 360 $1.300.000.
  - Wearables: Redmi Watch 6 $180.000, CMF Watch Pro 2 $320.000, Huawei Watch Fit 3 $340.000, Huawei Watch GT 6 Pro $1.200.000, Samsung Galaxy Watch Ultra2 $1.600.000, Huawei Watch Ultimate 2 $2.500.000, Google Pixel Watch 5 $2.200.000.
  - Energía y accesorios: 1Hora GAR322 $90.000, Xiaomi 67W GaN Charger $100.000, Samsung 25W Power Adapter $80.000, 1Hora GAR148 $80.000, 1Hora GAR158 $90.000, 1Hora GAR159 $90.000, Xiaomi 33W Power Bank 20000mAh $130.000, Redmi 20000mAh Fast Charge $130.000, UGREEN Nexode 100W 20000mAh $400.000, Anker Zolo 10K 30W $180.000, UGREEN Magnética Qi2.2 $400.000, Xiaomi Magnetic Power Bank 5000mAh $280.000.
- Documentación actualizada: `AGENTS.md` e `instrucciones.md` ahora indican el precio de cada producto y el changelog refleja la carga masiva.

## [2026-11-23]

### Added
- **AKASO 360** (`prd_akaso_360`) en Cámaras de acción: cámara 360° con doble sensor de 1/2" y 48 MP, video 5.7K 30 fps y 4K 60 fps, lente única 2.8K 60 fps, fotos de 72 MP con DNG8 RAW, estabilización 360° Horizon Steady / View Lock Steady / SuperSmooth, selfie stick invisible, seguimiento con IA, Smart Clip, pantalla táctil de 2,29" (480×800), dos micrófonos estéreo con cortavientos, Wi-Fi 2.4/5 GHz, BLE 4.2, microSD hasta 512 GB, batería de 1350 mAh (60 min en 5.7K), 180 g y 109,8 × 46,9 × 30,8 mm; resistente a salpicaduras y lluvia, no sumergible. Standard Combo con dos baterías, cable USB-C, paño, funda y guía; 10 unidades, garantía de 12 meses, precio pendiente y cinco imágenes oficiales locales en `public/store/img/products/akaso-360/`. Seed: `store/seed-akaso-360.json`.
- **Insta360 X4 Air Combo** (`prd_insta360_x4_air`) en Cámaras de acción: cámara 360° de 8K y 165 g con doble sensor de 1/1,8", lentes reemplazables, video 360° 8K 30 fps y 6K 50 fps, lente única 4K 60 fps, fotos de 29 MP, FlowState y Horizon Lock 360, pantalla táctil de 2,09", resistencia al agua de 15 m (IPX8), batería removible de 2010 mAh (88 min en 8K, carga al 80 % en 36 min), Wi-Fi y BLE 5.2, USB-C 3.0, 46 × 113,8 × 37 mm. Starter Combo con dos baterías, selfie stick invisible de 114 cm, capuchón, funda, paño, cable USB-C y pegatinas; 10 unidades, garantía de 12 meses, precio pendiente y cinco imágenes oficiales locales en `public/store/img/products/insta360-x4-air/`. Seed: `store/seed-insta360-x4-air.json`.
- **JBL Charge 6** (`prd_jbl_charge_6`) en Audio: parlante Bluetooth portátil con AI Sound Boost, woofer de 53 × 93 mm y tweeter de 20 mm, 30 W RMS + 15 W RMS, 56 Hz-20 kHz, Bluetooth 5.4, hasta 24 horas más 4 con Playtime Boost, carga rápida de 10 minutos para 150 minutos, batería de 34 Wh, IP68 y resistencia a caídas de 1 m, banco de energía USB-C integrado, audio sin pérdidas por USB-C, correa de asa extraíble, Auracast y app JBL Portable; 229 × 99 × 94 mm y 990 g. 10 unidades en Negro, Azul, Rojo, Rosa, Turquesa, Morado y Squad, garantía de 12 meses, precio pendiente y cinco imágenes oficiales locales en `public/store/img/products/jbl-charge-6/`. Seed: `store/seed-jbl-charge-6.json`.
- **JBL Flip 7** (`prd_jbl_flip_7`) en Audio: parlante Bluetooth portátil con AI Sound Boost, woofer de 45 × 80 mm y tweeter de 16 mm, 25 W RMS + 10 W RMS, 60 Hz-20 kHz, Bluetooth 5.4, hasta 14 horas más 2 con Playtime Boost, batería de 17,28 Wh, carga en 2,5 horas, IP68 y resistencia a caídas de 1 m, audio sin pérdidas por USB-C, sistema PushLock con correa y mosquetón, Auracast, app JBL Portable; 182,5 × 69,5 × 71,5 mm y 560 g. 10 unidades en Negro, Azul, Rojo, Morado, Rosa, Turquesa y Squad, garantía de 12 meses, precio pendiente y cinco imágenes oficiales locales en `public/store/img/products/jbl-flip-7/`. Seed: `store/seed-jbl-flip-7.json`.
- **JBL Clip 5** (`prd_jbl_clip_5`) en Audio: parlante Bluetooth ultraportátil con transductor de 45 mm, 7W RMS, 95 Hz-20 kHz, Bluetooth 5.3, hasta 12 horas más 3 con Playtime Boost, batería de 5,32 Wh, carga en 3 horas, IP67, mosquetón integrado, Auracast, multipunto y app JBL Portable; 86,3 × 134,5 × 46 mm y 285 g. 10 unidades en Negro, Azul, Rojo, Morado y Blanco, garantía de 12 meses, precio pendiente y cinco imágenes oficiales locales en `public/store/img/products/jbl-clip-5/`. Seed: `store/seed-jbl-clip-5.json`.
- **Categoría Software** (`software`, código `SW`, `/categoria/software`): séptima categoría de la tienda para planes de hosting, dominio y desarrollo web. Aparece automáticamente en el nav, el home, el catálogo y el menú de WhatsApp.
- **Cinco planes de software** comprables con precio real (sin `pricePending`) y 99 unidades por variante:
  - `prd_plan_essential` — Plan Essential, $290.000 COP.
  - `prd_plan_start` — Plan Start, $490.000 COP (destacado).
  - `prd_plan_pro` — Plan Pro, $890.000 COP (destacado).
  - `prd_plan_enterprise` — Plan Enterprise, $1.590.000 COP.
  - `prd_plan_diamante` — Plan Diamante, variantes `Pago único` $2.490.000 y `Mensual` $249.000.
  Cada plan tiene una portada local generada en `public/store/img/products/plan-<tier>/` y su seed en `store/seed-plan-<tier>.json`.
- **Xiaomi Magnetic Power Bank 5000mAh** (`prd_xiaomi_magnetic_power_bank_5000`, modelo WPB0507) en la categoría Energía y accesorios: 5000 mAh / 18,5 Wh, carga inalámbrica magnética de 7,5 W, entrada USB-C de 20 W, salida por cable de 18 W, atracción MagSafe de 10 N, cuerpo de 12 mm, ~140 g y precio pendiente. 10 unidades en Blanco, garantía de 12 meses y cinco imágenes oficiales locales en `public/store/img/products/xiaomi-magnetic-power-bank-5000/`. Seed: `store/seed-xiaomi-magnetic-power-bank-5000.json`.
- **UGREEN Power Bank Magnética 10.000mAh 25W Qi2.2** (`prd_ugreen_qi2_25w_10000`, modelo 65958) en Energía y accesorios: 10.000 mAh / 36 Wh, Qi 2.2 de 25 W, cable-correa USB-C de 30 W, 17 imanes N52, pantalla LED, 13 protecciones con FOD y precio pendiente. 10 unidades en Plateado, garantía de 12 meses y cinco imágenes oficiales locales. Seed: `store/seed-ugreen-qi2-25w-10000.json`.
- Documentación de `AGENTS.md` e `instrucciones.md` y este changelog.

### Fixed
- Documentados en `AGENTS.md` e `instrucciones.md` los productos **1Hora GAR148**, **GAR158** y **GAR159**, que ya existían en el catálogo y en `overrideFiles` pero no tenían ficha en la documentación.

### Changed
- Registrados los nuevos seeds en `overrideFiles` de `store/store.js` y añadidos los productos a `database/store/products.json`.
- Añadida la categoría `software` a `database/store/categories.json` con acento `#9db4ff` y orden 7.
