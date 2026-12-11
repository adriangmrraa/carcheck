# CAR CHECK Shop

La ruta es una vidriera, sin pago online. `catalog.json` es un snapshot revisable del catálogo público; no incluye clientes ni leads.

- Precio de producto: 70% del precio vigente general publicado por la fuente para la misma moneda y presentación, sin usar cuotas, precio tachado ni descuentos exclusivos del medio de pago. El cálculo usa centavos y redondeo al centavo.
- No se importan licencias o programas sueltos. Los packs se muestran en su categoría; confirmar licencia, alcance, equipo y disponibilidad antes de cobrar.
- No se infieren precios donde no están publicados. Los datos se originan en las URLs incluidas en el snapshot. Las ilustraciones son originales y no son fotos exactas de cada modelo.
- Para revisar una actualización desde la raíz: `pip install lxml` y `python3 scripts/shop_import.py --pages 14 --out /tmp/carcheck-catalog-review.json`. Comparar diferencias y validar variantes antes de publicar.
- `db/carcheck-foundation.sql` prepara la etapa opcional de PostgreSQL/Neon. No está ejecutada y no contiene datos privados ni credenciales. El catálogo publicado no debe leer las tablas privadas.

## Imágenes por SKU
- El catálogo toma cada portada de `public/shop/product-images.json`, por ID estable. Si falta el registro o el archivo, conserva una ilustración de referencia. Las escenas del carrusel no cambian.
- La colección inicial son 41 artes propios en WebP: portadas para packs e ilustraciones identificadas por modelo para equipos. No representan fotografías del hardware. Se regeneran con `python scripts/shop_media.py` (Pillow y las fuentes Barlow Condensed e Inter; `SHOP_FONT_ROOT` permite escoger su carpeta).
- Una foto solo reemplaza el WebP asignado tras verificar que muestra el modelo o combo exacto y que tenemos autorización de uso comercial. Registrar origen y una referencia no sensible de esa autorización en el manifiesto con clase `photo-approved`. No reducir fotografías de un combo a las de un solo componente.
- Las imágenes del catálogo son públicas; no dependen de Postgres ni requieren credenciales. Confirmar que los 41 IDs mapean a WebP diferentes y que el fallback funciona en navegador antes de desplegar.
