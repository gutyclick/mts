# Precios aprobados y ofertas — noviembre de 2026

El CSV adjunto es la fuente de precios. Se importaron 1.219 políticas: 1.117 planes publicables con identidad local y 102 no publicados (incluido `PH_50_30`, marcado visible en el CSV pero ausente del catálogo local). Los bloqueos operativos y la disponibilidad del proveedor siguen aplicándose. No se inventa un SKU para sustituirlo. Una consulta de solo lectura al proveedor confirmó que `PH_50_30` existe y es de 50 GB/30 días (evidencia en `sku-verification.json`); sigue pendiente incorporar/verificar su ficha técnica y binding en el catálogo local antes de venderlo.

## Funcionamiento

- `src/data/offers.config.json` es el único calendario editable. Ventanas inclusivas en hora de Panamá, con fin efectivo a medianoche del día siguiente. La ventana A abarca noviembre–enero y se repite cada año. B, C y D también se repiten anualmente.
- Al vencer se vuelve al PVP y desaparecen el tachado y el contador; el plan permanece comprable. Las pestañas abiertas actualizan la ficha y el carrito. No hace falta un cron ni cambiar precios en Stripe al rotar ofertas.
- `Ancla` sigue activa todo el año, según el brief. Lleva “Precio especial permanente”, sin fecha ni contador ficticios. Desactivar `enabled` permite pausar cualquier grupo.
- Después de cambiar el calendario, ejecutar la preparación/importación y desplegar la misma configuración en la app: PostgreSQL y Next deben usar exactamente el mismo archivo.
- Europa conserva tres identidades: EU-33, EU-30 y EU-43. Se retiraron EU-35, EU-31 y EU-42. El comparador expone países/redes y los precios de 10 GB. La frase “Por $1 más” solo aparece si la diferencia actual es realmente $1; la oferta de Europa ($15) frente al país ($19) no cumple esa condición.
- 10 GB recomendado por defecto; 1 GB y 50 GB en “Ver más opciones”. Los destinos sin promoción no aparecen entre los destacados.
- PostgreSQL valida el precio efectivo, bloquea cupones sobre ofertas y guarda SKU/costo/precio regular al crear órdenes. Los costos no se conceden a roles de navegador. Las órdenes históricas no se rellenan ni se recalculan.
- El portal B2B muestra neto, PVP sugerido y ganancia bruta. Los niveles se asignan desde Administración → Comercio B2B → Ajustes. Nuevas empresas: Aliada. Las cotizaciones nuevas usan la tarifa exacta del CSV, con pasos de $0.50, y conservan las comprobaciones de margen y costo fresco existentes. Las tarifas manuales anteriores quedan como referencia histórica.
- SimCoins mantiene el máximo de canje del 5% y sus controles de rentabilidad existentes.

## Importación y despliegue

Los siguientes comandos preparan archivos locales; no publican:

```powershell
node scripts/import-november-catalog.mjs 'C:\Users\guty5\Downloads\MyTripSIM_catalogo_precios_codex_2026-11_1.csv'
node --experimental-strip-types scripts/release-november-catalog.mjs
```

Los costos, tarifas, copia del CSV, captura anterior y auditoría quedan en `private-data/pricing-audit/november-2026/`, ignorado por Git. Preservar ese directorio: es la referencia de la auditoría. La proyección pública contiene precios de venta y datos técnicos; las reglas de descubrimiento no cargan el catálogo técnico completo en el navegador.

La migración `supabase/migrations/20261109000100_approved_catalog_offers.sql` debe aplicarse junto con esta versión de la aplicación. Durante la transición mantener deshabilitado el checkout: la versión anterior verifica precios Stripe de otra forma. Con la migración instalada, el comando siguiente prepara los precios regulares de Stripe y guarda bindings/políticas en una transacción de PostgreSQL:

```powershell
# Entorno test
node --experimental-strip-types scripts/release-november-catalog.mjs --apply
# Entorno live, cuando se ejecute la publicación coordinada
node --experimental-strip-types scripts/release-november-catalog.mjs --apply --live
```

Las credenciales se leen de `.env.local`, sin imprimirse. El comando no hace compras al proveedor ni cobra pagos. Una preparación Stripe parcial se puede reintentar. Verificar fichas, checkout test y B2B antes de volver a habilitar ventas. Publicación completada el 8 de noviembre de 2026 a las 23:34 (Panamá). Se prepararon ambos catálogos Stripe y se aplicaron migración, políticas y 2.234 bindings en una sola transacción, después de probar la misma operación con ROLLBACK contra producción. El despliegue aislado `dpl_HUF2wA1CzW4BBPZ7vXpFUAmpR3V5` se promovió a los dominios de MyTripSIM. No se incluyeron los cambios locales pendientes de la app móvil, soporte ni ilustraciones.

## Auditoría y validación

`AUDITORIA.md`, `audit.csv` y `audit.json` contienen el detalle por SKU. La base anterior es el archivo local de precios, no una captura de producción. De los 1.117 planes comparables, 806 aumentan margen regular, 181 lo reducen y 130 no cambian. Hay 14 precios de oferta, auditados aparte. Margen = (venta − costo)/venta; markup = (venta − costo)/costo. No confundir estos porcentajes ni presentar margen bruto como utilidad neta.

Se probaron calendario de Panamá, cruces de año, reaparición del precio regular, exclusiones, selección recomendada, privacidad, snapshots inmutables, cupones y B2B con PostgreSQL embebido. Validación final: 60 pruebas aprobadas, TypeScript y ESLint sin errores y build de producción con `next build --webpack` aprobado. Tras ejecutar las herramientas fuera del sandbox se verificaron por HTTP Europa 33 (200) y las fichas retiradas EU-42/EU-35 (404); Edge confirmó el diseño de escritorio/móvil, sin errores de navegador ni desbordamiento horizontal. Las capturas están en el directorio privado de auditoría (`europe-desktop.png`, `europe-mobile.png`). La prueba HTTP reproducible está en `scripts/check-approved-pricing-page.mjs` para una instancia local accesible en el puerto 3102.

## Verificación de producción

- [Sitio publicado](https://www.mytripsim.com) y [Europa 33](https://www.mytripsim.com/es/esim/europe-33-areas).
- 1.219 políticas, 1.117 planes disponibles; Europa 10 GB $15, Europa Plus $25, Europa + Marruecos $30, Colombia 5 GB $15 y Japón 10 GB $17 verificados en el carrito público.
- Checkout live habilitado; EU-42, EU-35 y EU-31 responden 404 y están fuera del sitemap.
- Preparación de orden test de Europa verificada por SQL con ROLLBACK: venta $15, regular $20, SKU y costo privado presentes. No hubo cobros, compras de eSIM ni órdenes de prueba persistidas.
- Los 29 artículos históricos conservaron importes, cantidades y bindings. El snapshot real anterior a la publicación coincide con el snapshot local de la auditoría en los 1.117 SKUs comparables (cero diferencias), por lo que sus resultados también reflejan los precios anteriores de producción.
- Copia previa de base de datos, rollback, lista de archivos incluidos y evidencia de verificación en `private-data/deployments/pricing-november/`.

## Ajuste posterior del selector regional

La ficha comercial se unificó como Región Europa, con selección Base/Plus/Ampliada y diferencias de países y precio. Sudamérica y Norteamérica usan el mismo sistema. Los GB se ordenan de menor a mayor y el recomendado lleva una insignia ámbar. Los destinos de descubrimiento son ahora 215; los 1.117 SKUs y sus precios se mantienen detrás del selector. Véase `docs/regional-coverage-selector.md` para el comportamiento y la verificación de producción.
