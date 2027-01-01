# MyTripSim para Android y iOS

Versión de viajeros en Expo/React Native, con el logo, las mascotas, los colores, las tipografías y los botones de la web. Inicio con destinos populares; directorio de países y regiones; selección de planes; carrito persistente; checkout nativo Stripe; estado de pedidos; Mis TripSim con QR y enlaces de instalación; registro y recuperación; SimCoins; compatibilidad; FAQ, chat y tickets; documentos legales dentro de la app. La interfaz está en español.

## Activar compras y verificación por correo

El código está preparado; la activación del backend requiere la migración específica `supabase/migrations/20261108000100_mobile_native_payments.sql`. Su ejecución contra producción está pendiente de la confirmación que exige Supabase. No ejecutar `db push` general: el historial remoto también lista migraciones previas ajenas a este cambio.

La nueva tabla de enlaces PaymentIntent/pedido y las dos funciones son privadas. El pedido utiliza el catálogo, precios, permisos, cola de entrega y reembolsos existentes. El webhook firmado incorpora eventos `payment_intent.*`; la pantalla de estado también reconcilia consultando Stripe desde el servidor, útil para pruebas locales sin webhook público.

Después de aplicar la migración aprobada, desde la raíz:

```powershell
npm.cmd run mobile:commerce:check
node scripts/check-mobile-commerce.mjs --enable-test
```

Reiniciar el backend local. La primera versión nativa cobra en USD, con tarjeta y 3DS mediante PaymentSheet. `MOBILE_CHECKOUT_ENABLED=true` y `MOBILE_CHECKOUT_MODE=test` habilitan solo la app local en prueba. El script nunca cambia el modo live de la web. Un pago test crea un pedido de prueba, sin emitir eSIM. La activación live es un paso posterior explícito (`MOBILE_CHECKOUT_MODE=live` y `MOBILE_CHECKOUT_LIVE_ENABLED=true`), con backend publicado y validado.

Las plantillas locales `supabase/templates/confirmation.html` y `recovery.html` incluyen un código de un solo uso para confirmar o recuperar desde la app. Es necesario publicarlas en Supabase para recibir ese código. Los enlaces web actuales siguen presentes. No se han publicado plantillas ni enviado correos durante esta implementación.

Para publicar: desplegar las rutas móviles y el webhook actualizado, aplicar la migración aprobada, habilitar sus eventos de PaymentIntent y usar un origen HTTPS en la app. Validar una compra test completa, 3DS, cancelación, reintentos y aislamiento de dos cuentas antes de habilitar compras reales.

## Ejecutar

Desde la raíz del repositorio:

En PowerShell usamos `npm.cmd` y `npx.cmd` para evitar el bloqueo de scripts, sin cambiar la política de ejecución de Windows.

```powershell
npm.cmd run mobile:setup
npm.cmd run mobile:api
```

Deja esa terminal abierta. Para la primera ejecución en Android, enciende el emulador desde Device Manager de Android Studio. En `apps/mobile/.env.local`, configura `EXPO_PUBLIC_API_URL=http://10.0.2.2:3100` para que el emulador acceda al backend de tu computadora.

En otra terminal, también desde la raíz del repositorio:

```powershell
cd apps/mobile
npm.cmd ci
npm.cmd run android
```

El último comando detecta Java incluido en Android Studio y el SDK de Android en su ubicación habitual de Windows. Configura `JAVA_HOME`, `ANDROID_HOME` y el PATH solo para el proceso de compilación, sin cambiar las variables globales de Windows. Después genera el proyecto Android, compila e instala la app en el emulador y arranca Metro. La primera compilación puede tardar varios minutos. Para comprobar solo las rutas, ejecuta `npm.cmd run android -- --check`.

Para sesiones posteriores, con la app de desarrollo ya instalada, puedes ejecutar `npm.cmd start` desde `apps/mobile` y pulsar `a` para abrirla en Android.

La configuración local se crea con la URL y clave **publicable** de Supabase y una IP LAN detectada. Revisa `EXPO_PUBLIC_API_URL` en `.env.local` si cambia tu red. El teléfono necesita alcanzar esa IP en la misma red; localhost en el teléfono es el propio teléfono. Reinicia Metro si cambias variables. Nunca uses claves secretas/service_role como `EXPO_PUBLIC_*`.

Se usa una development build propia. Para una compilación de desarrollo en la nube: `npx.cmd eas-cli@latest build --profile development --platform android` o `--platform ios`; requiere cuenta Expo y, en iOS físico, firma/registro de dispositivo. EAS necesita vincular el proyecto a tu cuenta. No se ha solicitado ni publicado ninguna compilación remota. Desde Windows no hay simulador iOS local.

## Verificación

### Error de Ninja/CMake por rutas largas en Windows

Si la compilación falla con `ninja: error: mkdir(...)` en una ruta larga dentro de `.cxx`, consulta la [guía oficial de Expo](https://docs.expo.dev/troubleshooting/windows-long-paths/). CMake 3.22.1 incluye Ninja 1.10.2, que no admite rutas largas.

En Android Studio, abre Settings > Languages & Frameworks > Android SDK > SDK Tools y activa Show Package Details. Esta computadora tiene CMake 4.1.2 con Ninja 1.12.1. El plugin `plugins/with-windows-cmake.cjs` conserva la selección al regenerar Android en Windows y permite cambiarla mediante `ANDROID_CMAKE_VERSION`. No impone esa versión a builds en nube/Linux. La versión seleccionada tiene que estar instalada.

Windows también debe tener rutas largas habilitadas. Si no lo están, ejecuta como administrador y reinicia Windows:

```powershell
New-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" -Name "LongPathsEnabled" -Value 1 -PropertyType DWORD -Force
```

Con Android Studio cerrado, elimina únicamente las cachés generadas `android/app/.cxx`, `android/app/build` y, si existen, `.cxx` y `build` dentro de `node_modules/react-native-worklets/android` y `node_modules/react-native-reanimated/android`. Abre de nuevo el proyecto Android, sincroniza Gradle y vuelve a compilar. No borres archivos fuente ni `node_modules` completo.

### Comprobaciones del código

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run export:check
```

En la raíz: `node --experimental-strip-types --test tests/mobile-api.test.mjs tests/customer-security.test.mjs`.

## Estado de esta entrega

- Las dependencias están aisladas; la web mantiene su estructura y dependencias.
- La app usa endpoints versionados `/api/mobile/v1/` para catálogo, carrito, checkout, cuenta, pedidos, eSIM, contenido, compatibilidad, billetera y soporte. Estos endpoints deben desplegarse antes de apuntar la app al dominio de producción.
- Sesiones en SecureStore; lecturas privadas mediante JWT validado, filtro de propietario y RLS. Los códigos de instalación se consultan al abrir una eSIM y no se guardan en almacenamiento persistente.
- Carrito y compra son nativos con precios USD validados de nuevo en el servidor. La UI no declara una compra pagada por el resultado visual del SDK: lo verifica el servidor.
- Las compilaciones preview/production necesitan `EXPO_PUBLIC_API_URL` HTTPS con las rutas móviles desplegadas. HTTP local se admite solamente en desarrollo.
- Registro, confirmación por código, recuperación y cambio de contraseña tienen formularios nativos. La recepción de códigos depende de publicar las plantillas preparadas.
- Se reutilizan los enlaces `esimsetup.apple.com` y `esimsetup.android.com`; hay datos manuales como alternativa. El funcionamiento del instalador requiere prueba en dispositivos reales compatibles.
- Falta validar en dos cuentas y dispositivos físicos: persistencia de sesión, recuperación, aislamiento, instalación, cierre de sesión y redes lentas. No se hicieron compras ni se emitieron eSIM de prueba.
- La app incluye el icono y la mascota de MyTripSim; preparar los recursos definitivos de tienda antes de publicar.
- Identificadores propuestos: `com.mytripsim.app`, sujetos a disponibilidad al configurar las tiendas.

Pendientes para una versión pública: activación/configuración del backend y prueba de compra completa; validación iOS en dispositivo; beta y políticas móviles. Yappy, canje de SimCoins/cupones, monedas de pago adicionales, notificaciones push necesitan adaptadores móviles específicos. La billetera muestra el saldo existente; no presenta un canje aún no implementado como disponible. Las tarjetas no implican tener Apple Pay/Google Pay configurados.

## Idioma y branding

En Cuenta, toca el engranaje de Ajustes para elegir Sistema, Español o Inglés. La primera apertura sigue el idioma del teléfono (español o inglés; otros idiomas usan inglés). La preferencia se guarda en el dispositivo y se conserva al cerrar sesión. Ayuda y documentos legales solicitan la versión correspondiente con locale. Los mensajes escritos por usuarios y los códigos de instalación se conservan sin traducción. El menú usa iconos activos sin fondo, en el azul #1677FF de la web.

Verificación de idiomas: node --test tests/mobile-language.test.mjs. Tipos/lint y exportaciones Hermes Android/iOS comprobados.
