# Decisión de producto · certificados y publicación

Se adoptó como referencia visual el diploma recibido por correo el 25/12/2026: formato A4 apaisado, marco dorado, cintas diagonales, nombre destacado, curso y carga horaria, área para temario y bloque inferior de emisión/verificación. El diseño nuevo es propio de CAR CHECK, con su logo, sin copiar identidad, acreditación, firmas, sellos ni información personal del ejemplo. La plantilla no incluye DNI; se conserva la política de minimización de datos.

- Los textos de formación provienen del catálogo aprobado. Opcionalmente puede tener `modules` (1–4 módulos confirmados). No se inventan temarios ni duración.
- Firma/sello solo desde activos privados y autorizados; no se atribuye acreditación internacional o garantía.
- La demo no acredita formación y conserva su código/QR Vercel. Las emisiones existentes no son reescritas ni se reemplazan códigos.
- Las rutas de navegación, catálogo y verificación admiten la raíz de Vercel, el prefijo de GitHub Pages y un futuro dominio propio. La publicación GitHub Pages solo contiene el sitio, catálogo y demo ficticia: no es un sistema privado de emisión.
- GitHub Pages se habilita en Settings → Pages → GitHub Actions. El flujo comprueba que el artefacto no incluya certificados reales. El dominio se configura posteriormente en Settings → Pages y DNS, después de verificar titularidad; no se anticipa un CNAME.
- Los QR ya emitidos siguen apuntando al host de emisión original. Para migrar futuras emisiones al dominio propio, actualizar explícitamente el origen tras verificar la publicación segura y conservar la resolución del host anterior. Pages no ofrece las cabeceras no-cache/noindex de Vercel; no usarlo para emitir/publicar datos de alumnos sin una arquitectura de publicación privada revisada.
- Validación local: QR por lector independiente, PDF rasterizado, emisión/repetición/revocación, restricciones de catálogo, recorrido del navegador en ambos montajes y comprobación del artefacto público.

## Evidencia de despliegue · 25/12/2026

- Revisión funcional en main: `25cdf9a5b7800f7615ba426b484d32a48580d3a6`. Los 18 blobs coinciden con el checkout probado.
- Vercel: CI SUCCESS y descarga pública exacta del PDF nuevo. [Ficha demo](https://carchecksxe.vercel.app/certificaciones/CC-DE0000000000000000000001/): record.json HTTP 200, cuatro módulos ficticios, `Cache-Control: private, no-store, max-age=0` y `X-Robots-Tag: noindex, nofollow, noarchive`.
- GitHub Pages: Source **GitHub Actions** guardado en Settings; sin dominio personalizado y HTTPS obligatorio. El primer intento falló porque Pages estaba desactivado; tras activar la fuente y reejecutarlo, [workflow #26](https://github.com/adriangmrraa/carcheck/actions/runs/51728515061) finalizó SUCCESS en validación, configuración, subida y despliegue.
- URL [GitHub Pages](https://adriangmrraa.github.io/carcheck/) HTTP 200; [certificaciones](https://adriangmrraa.github.io/carcheck/certificaciones/) HTTP 200; ficha demo y PDF HTTP 200 con cuatro módulos. El PDF local, Vercel y Pages tienen el mismo SHA-256: `67b6d7c54ad5d2b17e50bc4ba65988a48ffd4578e0360f02c4c51a366766e80d`.
- QA: seis pruebas de certificados aprobadas, incluyendo QR real con libzbar, emisión/repetición/revocación, privacidad y módulos; Chromium real en raíz y prefijo /carcheck/; capacitación en cinco tamaños, sin JS y táctil; guard de Pages aprobado en CI. La demo PDF fue rasterizada e inspeccionada.
- Pendiente del titular: comprar el dominio. Configurarlo en [Settings → Pages](https://github.com/adriangmrraa/carcheck/settings/pages) y adaptar DNS únicamente tras su elección; verificar HTTPS y redirecciones. Mantener Vercel funcional para resolver códigos/QR previos y revisar almacenamiento privado antes de emitir certificados reales.
