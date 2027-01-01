# Auditoría para iOS y Android — MyTripSim

Fecha: 7 de noviembre de 2026. Referencia Git: `3324245`; se revisaron también los archivos presentes en el directorio de trabajo. Alcance: arquitectura y preparación para una aplicación de viajeros, no certificación de seguridad, revisión legal definitiva ni aprobación de las tiendas. No se modificó la aplicación ni producción, no se crearon cuentas y no se realizaron pagos o emisiones.

## Dictamen

Es viable crear una aplicación iOS/Android manteniendo el backend comercial actual. Recomiendo React Native con Expo y compilaciones de desarrollo propias. La reutilización es alta en servicios, datos y reglas; la interfaz web, la sesión del navegador y el checkout actual necesitan adaptación. No hay fundamento para prometer un porcentaje exacto de reutilización ni un plazo cerrado sin una prueba técnica.

No encontré un proyecto Expo/React Native/Capacitor, configuración EAS ni paquetes móviles en el manifiesto actual. No se trata de compilar Next.js directamente para las tiendas.

El primer lanzamiento debería atender a viajeros. Administración y portal B2B permanecerían en sus webs, compartiendo datos y operaciones con la app. No hace falta duplicar empresas, clientes, catálogo, pedidos ni proveedor.

## Inventario y reutilización

| Área | Evidencia del repositorio | Qué se conserva | Trabajo móvil |
|---|---|---|---|
| Catálogo y precios | `src/lib/catalog-server.ts`, `src/lib/supabase/catalog-api.ts`, `src/lib/regional-catalog-policy.ts` | Supabase, selección regional, disponibilidad y tarifas oficiales | API de catálogo para la app con la misma política; no consultar tablas sin reproducir esos filtros |
| Selector | `src/lib/plan-selection.ts`, `src/components/plan-configurator.tsx` | Algoritmos puros de GB/días/variante y resolución de SKU | Componentes y navegación nativos |
| Carrito | `src/lib/cart.ts`, `src/lib/cart-server.ts`, `src/components/commerce/cart-provider.tsx` | Esquema, límites, resolución y precio del servidor | Persistencia móvil; el proveedor web depende de almacenamiento y eventos del navegador |
| Usuarios | `src/lib/supabase/auth-server.ts:6`, `src/lib/account-actions.ts:10` | Mismos usuarios Supabase, verificación de correo y recuperación | Cliente nativo, almacenamiento seguro de sesión y enlaces de retorno |
| Pedidos/eSIM | `src/lib/customer-data.ts:42`, `:111`, `:138` | Estados, relaciones y datos del cliente | API autenticada de Mis TripSim con paginación y respuestas tipadas |
| Pagos | `src/app/api/checkout/session/route.ts`, `src/components/commerce/checkout.tsx` | Validaciones de precios, pedido, divisa y condiciones | Adaptador de pagos nativos; no reutilizar el SDK web como componente nativo |
| Entrega | `src/lib/fulfillment/server.ts:140`, `src/lib/fulfillment/core.ts` | Cola, leases, control del estado pagado, proveedor y publicación del perfil | Reutilizar servicio; añadir estado consultable y notificación móvil |
| Correo | `src/lib/fulfillment/email.ts`, `src/lib/fulfillment/server.ts:59` | Resend, entrega a beneficiario, también invitado | Conservar como respaldo, sin sustituirlo por push |
| Cupones/SimCoins | `src/lib/payments/coupons.ts`, `src/lib/simcoins/checkout-server.ts`, `src/lib/simcoins/engine.ts` | Cotización y canje validados por backend; reservas y reglas financieras | UI nativa y autenticación móvil para solicitar las mismas operaciones |
| Soporte | `src/lib/support/server.ts`, `src/lib/support/ai.ts`, `src/app/api/support/` | IA, contexto autorizado, conversaciones y tickets | Chat nativo y adaptación de los endpoints que dependen de cookies/origen |
| Idiomas/divisas | `src/lib/i18n.ts`, `src/lib/currency.ts`, `src/app/api/regional/pricing/route.ts` | ES/EN, monedas y cotización del servidor | Separar textos de rutas web y probar formateo en el motor móvil |
| Identidad visual | `public/images/sim/`, `public/images/simcoins/`, estilos y componentes actuales | Mascota, ilustraciones, paleta y criterios visuales | Nuevos componentes nativos; revisar tamaños/licencias de recursos y rendimiento |
| Analítica | `src/lib/analytics/client.ts` | Definición de eventos y deduplicación del servidor | Adaptador móvil con consentimiento; no incrustar scripts gtag del navegador |

`checkout-core.ts` mezcla esquemas con `node:crypto`; no debe exportarse entero al bundle móvil. Tampoco deben importarse módulos `server-only`, Next.js, claves privadas o SDKs de proveedor en la app. Separar contratos/esquemas puros de los adaptadores de servidor.

## Cambios necesarios antes de cobrar en una app nativa

### 1. Identidad y autorización

La sesión actual usa cookies mediante `@supabase/ssr` y `next/headers`. El checkout comprueba `Origin` y una cookie de navegador; `authorizedHoldOrder` también autoriza invitados a partir de esa cookie. Una app nativa no hereda esas credenciales del navegador.

Preparar endpoints móviles versionados que validen el access token de Supabase y comprueben la propiedad de cada pedido/eSIM. No eliminar las protecciones CSRF de la web para facilitar el móvil. No considerar el encabezado Origin una prueba de identidad.

Las tablas `customer_orders` y `customer_esims` ya tienen políticas por `auth.uid()` en `supabase/migrations/20261024000200_customer_accounts.sql:32`. Es una base reutilizable, no una certificación de que todas las operaciones nuevas estén cubiertas. Los accesos privilegiados deben conservar comprobaciones explícitas de propiedad.

Para invitados: generar una credencial de acceso al pedido limitada, revocable y almacenada de forma segura; no autorizar usando solo correo o UUID. La conversión posterior a cuenta requiere demostrar control del correo, nunca confiar en un correo enviado por la app.

Registro, confirmación y recuperación necesitan Universal Links/App Links verificados, allowlist de Supabase y un retorno web alternativo. No encontré archivos de asociación de aplicaciones en el proyecto revisado. Para sesiones nativas hay que gestionar la renovación con el ciclo de vida y una estrategia de almacenamiento seguro, sin asumir que cualquier sesión cabe íntegra en SecureStore. [Supabase React Native](https://supabase.com/docs/guides/auth/quickstarts/react-native), [opciones de almacenamiento](https://supabase.com/docs/reference/javascript/initializing).

### 2. Stripe: el principal cambio de integración

Actualmente se crean Checkout Sessions con `ui_mode: "elements"`. El webhook minorista procesa eventos `checkout.session.*`, verifica la sesión y sus artículos y después activa la emisión. Véanse `src/lib/payments/checkout-core.ts:90` y `src/app/api/payments/stripe/webhook/route.ts:75`.

Por tanto, un cliente nativo que simplemente cree un PaymentIntent y use PaymentSheet no completaría por sí solo el contrato actual de confirmación/emisión.

Recomiendo un servicio comercial común de preparación/confirmación del pedido, con dos adaptadores: Checkout Sessions para web y pago nativo para app. Si se elige PaymentSheet con PaymentIntents, añadir su vínculo inequívoco al pedido y sus eventos de confirmación/fallo; mapearlos al mismo resultado interno idempotente. Revisar las funciones SQL que actualmente guardan referencias de sesión, las devoluciones, reservas de promociones y la conciliación. No crear un segundo motor de pedidos ni duplicar la emisión.

El precio definitivo, coste validado, moneda, cupón, canje, recompensa y condiciones aceptadas se resuelven en el servidor. Cada intento debe quedar vinculado al usuario o invitado autorizado y a una instantánea del pedido. Un retorno de la app o resultado visual del SDK no autoriza emitir la eSIM.

Stripe ofrece componentes móviles para React Native y métodos dinámicos, incluyendo Apple Pay y Google Pay. Su aparición depende de configuración, dispositivo, país, moneda y compatibilidad; no puede prometerse mostrar todos en todas las compras. Elegir PaymentSheet, Flow Controller o Payment Element según la experiencia de condiciones antes de confirmar. [Integración móvil de Stripe](https://docs.stripe.com/payments/mobile).

Alternativa temporal: abrir un checkout web mediante navegador del sistema y volver con un enlace seguro. No basta abrir `/es/compra`: hay que resolver transferencia de carrito, identidad, propiedad del pedido y reanudación sin exponer tokens en URLs. Es una solución transitoria que también requiere integración y pruebas.

### 3. Abandono y pagos pendientes

`src/components/commerce/payment-hold.tsx` usa `visibilitychange`, `pagehide` y `sendBeacon`; la app necesita AppState y reconciliación al volver a primer plano. Abrir un banco, Apple Pay o una verificación 3DS no significa abandonar la compra.

Mantener el plazo comercial de cinco minutos en el servidor, sin depender de temporizadores que el sistema operativo puede suspender. Para un adaptador PaymentIntent no se puede reutilizar sin más la expiración de Checkout Sessions: hay que distinguir confirmado, fallido, cancelable y procesamiento asíncrono, conservando reservas hasta reconciliar el resultado.

### 4. Instalación y consumo

`src/lib/esim-installation.ts:1` ya construye enlaces rápidos iOS/Android. Son un punto de partida para abrir el asistente compatible del sistema, con QR y datos manuales como alternativa. Deben probarse en dispositivos reales; no demuestran instalación automática ni que el perfil esté activo.

Las APIs de aprovisionamiento iOS requieren autorización específica de Apple; Android aplica permisos o privilegios de operador y, en ciertos flujos, resolución mediante consentimiento. No prometer aprovisionamiento nativo universal antes de confirmar los permisos y la integración con eSIM Access. [Entitlement de Apple](https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.commcenter.fine-grained), [EuiccManager](https://developer.android.com/reference/android/telephony/euicc/EuiccManager).

Existen campos de consumo/actualización y una consulta del proveedor: `src/lib/integrations/esimaccess-api.ts:425`. La llamada de sincronización localizada está en `src/lib/admin/server.ts:107`. No se comprobó un refresco periódico para todos los clientes. Para mostrar consumo y alertas, diseñar primero actualización en servidor, límites del proveedor y fecha del último dato. No llamar «tiempo real» a una lectura antigua ni deducir activación por haber pulsado Instalar.

### 5. Push y funcionamiento sin conexión

No localicé registro de dispositivos/tokens ni integración APNs/FCM/Expo Push. Las notificaciones existentes son principalmente correos y avisos operativos; no equivalen a push móvil.

Añadir dispositivos asociados al usuario, consentimiento, revocación al salir/cambiar de cuenta, cola de eventos, reintentos y deduplicación. Empezar por «tu eSIM está lista». Bajo consumo/caducidad solo cuando haya datos fiables. Las notificaciones no deben incluir QR, LPA, códigos de activación o credenciales; al abrirlas se vuelve a verificar la autorización.

Guardar guías sin conexión es viable. El perfil privado/QR requiere caché cifrada, decisión explícita de producto y borrado al cerrar sesión; no compartir la caché entre cuentas. Estados, saldo y compras necesitan conexión y fecha de actualización visible. No dar por garantizada la instalación sin internet.

Expo recomienda development builds para probar capacidades nativas y push reales. [Development builds](https://docs.expo.dev/develop/development-builds/faq/).

## Tiendas y privacidad

La recomendación de Stripe se basa en que MyTripSim vende conectividad de telecomunicaciones, no funcionalidades digitales de la aplicación. Es una interpretación del modelo, no una aprobación de las tiendas. Apple contempla servicios consumidos fuera de la app y Google distingue pagos relacionados con telecomunicaciones. Documentar el servicio, proveedor y flujo para revisión; no presuponer aprobación o exención general de comisiones. SimCoins debería conservarse como recompensa promocional no transferible, sin vender paquetes de monedas ni desbloquear funciones digitales. [Apple 3.1.3(e)](https://developer.apple.com/app-store/review/guidelines/#goods-and-services-outside-of-the-app), [política de pagos de Google](https://support.google.com/googleplay/android-developer/answer/9858738).

No localicé una implementación de eliminación de cuenta en los archivos revisados. Apple exige poder iniciarla dentro de una app con creación de cuentas; Google pide también una vía externa accesible. Implementar solicitud autenticada, confirmación, revocación de sesiones y tratamiento de eSIM activas, soporte y recompensas, con conservación justificada de registros obligatorios. No eliminar indiscriminadamente facturas ni históricos financieros. [Apple: eliminación de cuenta](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion), [Google: eliminación de cuenta](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en).

Antes de enviar: completar App Privacy/Data safety y privacidad móvil con los SDK realmente incluidos. No trasladar automáticamente Consent Mode/gtag a la app. Evaluar ATT si se incorpora seguimiento sujeto a ese requisito. Evitar pedir contactos, ubicación precisa o identificadores de teléfono sin una función necesaria. Una app con navegación propia, Mis TripSim, guías y estados aporta valor móvil; una simple envoltura web requeriría especial atención a los requisitos de funcionalidad de la revisión de Apple.

Confirmar cuentas Apple Developer/Google Play, firma y certificados, Merchant ID/Apple Pay y configuración de Google Pay. Para publicar a nombre de YellowCat Enterprises LLC, verificar el alta de organización y D-U-N-S con Apple. No se comprobó que estas cuentas existan. [Inscripción de organizaciones](https://developer.apple.com/help/account/membership/program-enrollment/).

## Arquitectura propuesta

Mantener Next.js en su ubicación actual. Añadir `apps/mobile/` para Expo y `packages/shared/` solo para contratos, tipos, textos y funciones puras que se vayan extrayendo con pruebas. No mover toda la web a otra carpeta ni reorganizar Vercel como primer paso. Compatibilizar versiones de React y resolución de dependencias antes de incorporar workspaces. [Expo y monorepos](https://docs.expo.dev/guides/monorepos/).

```mermaid
flowchart TD
  Web[Web Next.js] --> Orders[Servicios comerciales comunes]
  App[App Expo iOS / Android] --> API[API móvil versionada y autenticada]
  API --> Orders
  Orders --> DB[Supabase: mismos usuarios y pedidos]
  Orders --> Stripe[Stripe: adaptador de cada canal]
  Stripe --> Events[Webhook verificado e idempotente]
  Events --> Queue[Cola existente de emisión]
  Queue --> Provider[eSIM Access]
  Queue --> Delivery[Mis TripSim y correo]
  Delivery --> Push[Cola push nueva]
```

Contratos sugeridos, todavía no implementados: catálogo/planes, cotización, creación y reanudación de pago, pedidos, estado de emisión, perfil privado, billetera, soporte, dispositivos push y solicitud de eliminación. No exponer endpoints administrativos ni credenciales del proveedor a la app. El catálogo debería seguir la política regional y de modalidades del servidor; el usuario no puede forzar una oferta oculta mediante un plan_id manipulado.

## Orden recomendado y criterios de salida

1. **Prueba técnica sin cobros reales:** Expo development build en iPhone y Android; login con usuario existente, catálogo filtrado, Mis TripSim y apertura de guía/enlace de instalación. Validar también confirmación y recuperación mediante enlaces. La app debe conservar sesión tras reinicio y aislar dos usuarios.
2. **Backend móvil:** contratos versionados, autorización por token, extracción del servicio de pedido, invitado seguro, eliminación de cuenta y pruebas de propiedad. La web sigue usando sus rutas y protecciones actuales.
3. **Compra nativa en Stripe test:** divisas de dos y cero decimales, cupones/SimCoins, condiciones antes de confirmar, 3DS, fallo, procesamiento pendiente, doble toque, app cerrada, webhook duplicado, reanudación y devolución. Mocks del proveedor; cero emisión real automatizada. Cada pago válido debe producir una sola orden y una sola solicitud de emisión por unidad.
4. **MVP visual completo:** Inicio/Explorar, destino, carrito, pago, estado del pedido, Mis TripSim, detalle/instalación, soporte y perfil/SimCoins. Mantener ES/EN y accesibilidad. Push «lista para instalar» y guías offline; consumo/alertas condicionados a sincronización fiable.
5. **Beta y tiendas:** TestFlight y prueba interna de Google Play, teléfonos reales y redes lentas; validar enlaces, wallets disponibles, accesibilidad, privacidad, borrado de cuenta y experiencia con compras web existentes. Preparar material para revisión y una cuenta revisora sin privilegios administrativos. Una eventual compra real exige autorización y un presupuesto específico.

## Pendientes externos y límites de esta auditoría

No se verificaron paneles de las tiendas, firma, entitlements de operador, configuración de wallets nativas ni condiciones comerciales de SDK/proveedor. Tampoco se ejecutaron builds móviles, una prueba en teléfonos o tests de penetración. No se inspeccionaron secretos ni se hicieron cambios de base de datos. Las conclusiones de reutilización se basan en el código, búsquedas y documentación oficial consultada en esta fecha.

La decisión recomendada es comenzar por la prueba técnica y los contratos móviles; no empezar creando una segunda base de datos ni trasladando toda la lógica comercial al teléfono.
