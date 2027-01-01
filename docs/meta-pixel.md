# Meta Pixel — MyTripSIM

Pixel: `1787726812346482`. La integración combina el píxel del navegador con CAPI para ViewContent, AddToCart, InitiateCheckout y Purchase. El envío real requiere META_CAPI_ENABLED=true y el token privado vinculado al proyecto mts.

## Eventos

- `PageView`: rutas públicas permitidas, una vez por navegación. No se ejecuta en cuenta, administración, soporte privado, instalación ni páginas de recibos.
- `ViewContent`: SKU y precio USD del plan seleccionado. Incluye cambios de cobertura regional.
- `AddToCart`: SKU, cantidad añadida y precio USD cuando está disponible en la selección. No mide intentos que exceden el límite del carrito.
- `InitiateCheckout`: importe y contenido del carrito, sin campos de contacto, enviados desde la página técnica de medición.
- `Purchase`: importe y moneda reales de pago, procedentes del endpoint autorizado del recibo. Solo órdenes pagadas en live creadas desde la activación de esta integración. Las órdenes históricas y de prueba no se miden.

El ID de compra es un HMAC SHA-256 específico de Meta, generado con `ANALYTICS_HASH_SECRET`; no se comparte el UUID del pedido. Se entrega como `eventID`, preparado para reutilizarlo al añadir CAPI. El navegador recuerda hasta 100 IDs seudónimos para evitar repetir compras al recargar un recibo. Borrar datos del sitio o cambiar de navegador elimina esa memoria; CAPI conserva además los IDs en una cola privada durante siete días para deduplicación duradera.

## Consentimiento y datos

Meta tiene una casilla independiente de Google Ads y las estadísticas propias. La preferencia `mts_meta_ads_consent_v1` caduca en un máximo de 180 días. Se solicita una elección nueva a los visitantes que solo tenían permiso de Google. Antes de aceptar no se carga `fbevents.js` ni un píxel `noscript`.

Se respetan DNT y GPC. La retirada revoca el consentimiento del SDK, detiene los eventos y elimina las cookies `_fbp`/`_fbc` accesibles desde el sitio. Durante la lectura inicial de una preferencia existente no se borran las cookies de un visitante que ya había aceptado. Se desactiva la configuración automática y no se proporciona correspondencia avanzada de correos/teléfonos.

Las conversiones de checkout se envían mediante un iframe de mismo origen en `/meta-pixel/events`, sin parámetros y con `referrerPolicy="no-referrer"`. Así el SDK recibe una URL fija, no la URL privada del recibo. El protocolo comprueba origen, ventana remitente y campos admitidos. La página técnica es `noindex`. No recibe correos, tarjetas, QR, códigos de instalación, mensajes privados ni el UUID del pedido.

Los avisos de cookies y privacidad se actualizan en español e inglés.

## Pruebas y siguiente etapa

Las pruebas unitarias cubren alcance de rutas, permisos, esquema de eventos, moneda, pagos pendientes/test, historial e ID estable de compra. Las pruebas del navegador sustituyen el SDK de Facebook por uno simulado y comprueban los cinco eventos, independencia de permisos, GPC, retirada, URL fija sin referente y deduplicación al recargar. No envían compras ficticias a Meta.

CAPI usa la variable privada compartida `META_CAPI_ACCESS_TOKEN`, vinculada al proyecto mts, y `META_CAPI_ENABLED=true` como interruptor. La credencial solo se lee en el servidor y se transmite en el cuerpo HTTPS a Graph API v25.0, nunca en URL, registros o código del cliente. La ruta interna de prueba requiere la credencial del trabajador y un código Meta TEST explícito; sus cuatro eventos sintéticos siempre incluyen test_event_code y nunca se insertan en la cola live.

La autorización Meta se sincroniza en /api/meta/consent mediante una cookie HttpOnly y un grant privado con la misma caducidad de la preferencia local (hasta 180 días). El servidor comprueba origen, DNT/GPC y agentes automatizados. Se limita la creación de grants por IP seudonimizada y los eventos por sesión/minuto. /api/meta/event admite solo los tres eventos públicos seleccionados; rechaza Purchase y URL privadas, parámetros extra o SKU no publicados. Los valores de estos eventos representan la selección del navegador; nunca confirman ingresos.

Al preparar un pago web se adjuntan permiso y datos técnicos mínimos a la orden autorizada. El webhook Stripe o IPN Yappy confirmado despierta el trabajador; un cron firmado cada cinco minutos recupera pendientes sin depender de volver al recibo. Purchase usa exclusivamente importe/moneda y fecha de pago del pedido live pagado, más el mismo HMAC del píxel. No se adjuntan órdenes históricas sin permiso ni pedidos móviles/B2B. Los pagos íntegramente gratuitos no producen Purchase.

La cola usa leases de dos minutos, lotes de cinco, hasta doce intentos con espera exponencial y ventana de 24 horas. Los fallos de red, límites y errores transitorios se reintentan; errores definitivos quedan como tombstones sin datos del cliente. La retirada borra datos pendientes y adjuntos, y el trabajador vuelve a comprobar el permiso antes del envío; una petición ya en vuelo puede terminar. El cleanup periódico elimina grants vencidos, adjuntos de más de 24 horas y eventos de más de siete días. Las tablas y RPC son privadas para service_role.

## Publicación y verificación

Publicado en https://www.mytripsim.com el 10 de noviembre de 2026, despliegue `dpl_9XeDEwXQpQhsEmxAtr3SQY6ZDE1L`. Las pruebas de navegador con SDK simulado pasaron también contra producción. El SDK oficial y la configuración del píxel respondieron HTTP 200; el SDK reconoció el ID y contabilizó dos eventos, sin errores de consola. La sesión automatizada no observó solicitudes de transmisión `/tr`, por lo que no acredita recepción en Meta. El código descargado incluye bloqueo de bots y detección de HeadlessChrome/WebDriver; es una explicación posible, no una causa confirmada. Falta verificar recepción desde una visita normal con consentimiento en Eventos de prueba del Administrador de eventos. No se enviaron compras ficticias a Meta.

## Verificación CAPI — 10 de noviembre de 2026

La variable compartida sensible META_CAPI_ACCESS_TOKEN quedó vinculada a mts. El despliegue candidato desactivado dpl_2tycmrpbUgiCTBGoeXsKs3jFk7dh envió los cuatro eventos con TEST21177 y Meta respondió events_received=1 para cada uno. La credencial permaneció dentro de Vercel. Se habilitó META_CAPI_ENABLED después de esta aceptación. Las pruebas unitarias y de base de datos (20 comprobaciones seleccionadas), TypeScript, ESLint y navegador con servicios simulados pasaron; el navegador comprobó también la coincidencia de IDs entre píxel y CAPI. La aceptación de prueba verifica el token y el transporte; no acredita aún una compra real posterior al despliegue ni su atribución publicitaria.

Despliegue final publicado: dpl_23BUQJDwqvKHuFWmEbA1CVJVkCjS (https://mts-hd0fx9or4-guzzfirec-1094s-projects.vercel.app), promovido a los dominios de MyTripSIM. El trabajador de producción confirmó configured=true; las comprobaciones reales verificaron autorización, bloqueo DNT y rechazo de Purchase del cliente. Las pruebas de navegador con SDK y relay simulados también pasaron contra www.mytripsim.com. Cron mts-meta-capi activo cada cinco minutos.
