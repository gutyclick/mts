# Selección regional y planes recomendados

La petición sustituye el comparador de productos separados por una sola ficha por familia. Europa se presenta como **Región Europa**: Base 33, Plus 34 y Ampliada + Marruecos 41. También se agrupan Sudamérica y Norteamérica; las regiones con una sola cobertura publicada conservan su ficha sin mostrar opciones ficticias.

`src/data/regional-families.json` define las familias y la cobertura base. Norteamérica parte de EE.UU./Canadá y permite añadir México. Sudamérica parte del paquete de seis países. No se agrupan itinerarios diferentes solo por pertenecer al mismo continente.

El selector mantiene exactamente GB, duración y modalidad al cambiar de cobertura. Muestra precio total y diferencia respecto a Base, calculada con los precios efectivos aprobados. Si no existe la combinación, deshabilita la opción. Las diferencias de países se calculan con el contenido real del SKU: Plus 34 añade Ucrania y Turquía pero excluye Gibraltar; el paquete de 41 recupera Gibraltar y añade otros destinos, incluido Marruecos. Se muestran también los destinos retirados.

Los nombres de países proceden de un diccionario estático compartido por servidor y navegador para evitar diferencias de traducción durante la hidratación. El carrito conserva el destino técnico y el SKU exactos de la opción elegida. Precios, ofertas y tarifas B2B siguen procediendo del catálogo aprobado.

Las búsquedas, listados y sitemap muestran una sola ficha por familia: 215 destinos visibles, con 197 países y 18 entradas regionales. Las 1.117 identidades comerciales siguen disponibles detrás del selector. Los enlaces antiguos de variantes redirigen a la ficha canónica y conservan la selección de SKU.

Los GB principales se ordenan de menor a mayor. El recomendado sigue preseleccionado y lleva una insignia ámbar independiente del indicador azul de selección. Se mantienen las opciones adicionales de 1 GB y 50 GB.

Validación: pruebas de agrupación, identidades y diferencias de cobertura; TypeScript y ESLint; navegador en escritorio y a 320/390 px, cambio Base → Plus → Ampliada, precios $15/$25/$30, carrito con SKU Plus, y redirección de enlaces anteriores. No se crean pagos ni órdenes en esas pruebas.

Publicado en `https://www.mytripsim.com`, despliegue `dpl_ChtvKPHUHeQcyVBnkryxSKTDdQw2`. Verificadas en producción las redirecciones 308 de las cuatro fichas regionales secundarias y el sitemap sin duplicados; checkout live habilitado. Evidencia y capturas en `private-data/deployments/pricing-november/`.
