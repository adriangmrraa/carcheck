# Decisión de producto · certificados y publicación

Se adoptó como referencia visual el diploma recibido por correo el 25/12/2026: formato A4 apaisado, marco dorado, cintas diagonales, nombre destacado, curso y carga horaria, área para temario y bloque inferior de emisión/verificación. El diseño nuevo es propio de CAR CHECK, con su logo, sin copiar identidad, acreditación, firmas, sellos ni información personal del ejemplo. La plantilla no incluye DNI; se conserva la política de minimización de datos.

- Los textos de formación provienen del catálogo aprobado. Opcionalmente puede tener `modules` (1–4 módulos confirmados). No se inventan temarios ni duración.
- Firma/sello solo desde activos privados y autorizados; no se atribuye acreditación internacional o garantía.
- La demo no acredita formación y conserva su código/QR Vercel. Las emisiones existentes no son reescritas ni se reemplazan códigos.
- Las rutas de navegación, catálogo y verificación admiten la raíz de Vercel, el prefijo de GitHub Pages y un futuro dominio propio. La publicación GitHub Pages solo contiene el sitio, catálogo y demo ficticia: no es un sistema privado de emisión.
- GitHub Pages se habilita en Settings → Pages → GitHub Actions. El flujo comprueba que el artefacto no incluya certificados reales. El dominio se configura posteriormente en Settings → Pages y DNS, después de verificar titularidad; no se anticipa un CNAME.
- Los QR ya emitidos siguen apuntando al host de emisión original. Para migrar futuras emisiones al dominio propio, actualizar explícitamente el origen tras verificar la publicación segura y conservar la resolución del host anterior. Pages no ofrece las cabeceras no-cache/noindex de Vercel; no usarlo para emitir/publicar datos de alumnos sin una arquitectura de publicación privada revisada.
- Validación local: QR por lector independiente, PDF rasterizado, emisión/repetición/revocación, restricciones de catálogo, recorrido del navegador en ambos montajes y comprobación del artefacto público.
