# Catálogo y ofertas noviembre 2026

**Goal:** Aplicar el CSV aprobado a todos los canales, con ofertas por calendario y auditoría de margen bruto.
**Architecture:** Proyección pública sin costos, fuente privada para importación y auditoría. Un calendario anual en `src/data/offers.config.json`; el servidor y PostgreSQL resuelven el precio efectivo. Al vencer vuelve el PVP, sin retirar el plan. Ancla no lleva una falsa fecha de vencimiento.
**Tech Stack:** Next.js 16, React, PostgreSQL/Supabase, Node.
**Spec:** Brief `CODEX_brief_precios_2026-11.md` y CSV adjuntos. El usuario delega la elección del sistema.

## Restricciones

- SKU exacto; precios del CSV sin fórmulas ni redondeos comerciales.
- Costos y tarifas B2B fuera del bundle público; canje SimCoins máximo 5%; sin cupones sobre ofertas.
- Excluir candidatos ocultos de fichas, búsquedas y sitemap; respetar bloqueos operativos existentes.
- No cambiar órdenes históricas ni cambios previos del usuario.

## Ejecución

- [x] Importación validada, snapshot privado anterior y auditoría por SKU con margen sobre venta y markup sobre costo.
- [x] Calendario probado en límites inclusivos, enero/año nuevo y zona America/Panama.
- [x] Catálogo público, recomendación 10 GB, opciones adicionales, comparador Europa y contador sin reinicio ficticio.
- [x] Migración de precios efectivos, protección en checkout, snapshots privados y B2B por nivel.
- [x] Tests de reglas comerciales, PostgreSQL, typecheck y revisión de cambios. Documentar activación/despliegue pendiente si no se publica.

## Review focus

- Una pestaña abierta al vencer no debe seguir ofreciendo el precio antiguo.
- Ancla es permanente y no debe mostrar urgencia inventada.
- Una importación futura del proveedor no debe republicar SKUs fuera de la lista aprobada.
- Plan sin binding verificado no puede venderse.
- Los márgenes comparan precios por SKU; no estiman utilidad neta ni ventas ponderadas.
