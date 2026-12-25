# Certificados Car Check: operación de emisión y revocación

La web verifica códigos de solo lectura. El repositorio no contiene alumnos reales, PDFs emitidos, nombres, datos de contacto ni registros de autorización. El código aleatorio de 96 bits evita que sea razonable adivinar un enlace, pero **cualquiera con el enlace puede ver el nombre y descargar el PDF**. No es autenticación. Nunca publicar DNI, correo, teléfono, notas internas, ni listados de certificados. No hay firma ni sello digital ni un canal de envío automatizado.

## Operación conversacional

1. A partir del nombre y el curso indicados en la solicitud autorizada, localizar un único curso en `public/certificaciones/courses.json`. Usar el nombre del curso, la carga horaria y la modalidad de ese catálogo, sin completarlos por intuición. No emitir si el curso no es certificable o tiene datos incompletos. Confirmar que el emisor aprobó la emisión y que existe autorización para el nombre público antes de consignarlos como verdaderos.
2. Conservar un identificador aleatorio privado y estable por solicitud. Enviar JSON por stdin desde un canal local privado que no deje texto del alumno en el historial de shell ni en logs. Los campos son `issuanceId`, `holderName`, `courseId`, `issuerApproved`, `publicNameAuthorized` y el opcional `issuedDate` ISO (por defecto fecha local de Argentina). No incluir datos de contacto. Conservar el directorio de recibos privado con permiso 0700, fuera del repo y de las salidas estáticas; respaldarlo. Reutilizar el mismo ID al reintentar: no se crea un segundo código.
3. En Linux con las dependencias de `scripts/certificates-requirements.txt`, alimentar el JSON por stdin:
   `python scripts/carcheck_certificates.py issue --intake - --publish --ledger-dir /ruta/privada/recibos --public-dir /ruta/privada/artefacto/public/certificaciones`. El generador imprime la URL canónica y produce un `index.html`, un `record.json` mínimo y un `certificado.pdf` en el mismo directorio por código. El QR y el enlace clickeable del PDF apuntan a la misma URL.
4. **No agregar los datos de alumnos a Git, incluso en un repo privado**: quedan en historial y posibles builds/artefactos. Mezclar las carpetas por código solo en el artefacto privado que alimenta el hosting y confirmar que contiene las emisiones vigentes y los registros revocados correspondientes. Verificar en el entorno de publicación que ese enlace abre la ficha exacta y el PDF, que no se listan los códigos, y que los recursos personales y la ruta llevan noindex/no-cache y referrer-policy restrictiva. Sin esa infraestructura, el comando solo crea una salida local, no un certificado visible en producción.
5. Una vez verificado, devolver a quien lo pidió el enlace y el PDF para que decida si compartirlos. No se envía nada automáticamente.

## Revocación

Usar el mismo directorio de recibos:
`python scripts/carcheck_certificates.py revoke --code CC-… --ledger-dir /ruta/privada/recibos --public-dir /ruta/privada/artefacto/public/certificaciones`.
Se conserva solo `version/status/code`, se elimina el PDF y se impide reactivar con el mismo identificador privado. Republicar con el registro revocado, invalidar cachés y controlar que el PDF ya responda 404/410. Revisar si previews/deploys históricos públicos todavía exponen el archivo y retirarles acceso. La revocación no puede retirar copias previamente descargadas o reenviadas.

## QA sin alumnos

`python -m unittest discover -s tests -p test_carcheck_certificates.py -v`; requiere Pillow, Poppler (`pdftoppm` / `pdftotext`) y libzbar local. La prueba usa una persona ficticia, decodifica con un lector independiente el QR del PDF ya renderizado y verifica por HTTP un sitio temporal local.

### Imagen de firma y sello (cuando el titular y la entidad los autoricen)

Los certificados pueden incluir PNG aprobados sin subir los originales al repositorio. En un directorio privado (0700), guardar `firma.png` y/o `sello.png` y un `branding.json` con los campos `signerApproved`, `signerName`, `sealApproved` y `sealLabel`. Usar `--branding-dir /ruta/privada/marca` sólo tras confirmar los archivos y la autorización correspondiente. Los activos aprobados quedan visibles dentro del PDF público; no se publica el PNG fuente por separado. No usar un sello de otra entidad si esa entidad no autorizó su uso. Sin PNG y aprobación confirmados no se presenta una firma ni un sello inventados.

### Demostración pública

`CC-DE0000000000000000000001` es el único ejemplo incluido. Su ficha y su PDF indican **DEMO · Sin validez oficial**. Las horas y demás datos del ejemplo no acreditan haber cursado y no habilitan la emisión de ninguno de los cursos del catálogo.

### Plantilla dorada aprobada y compatibilidad de hosting

El diseño A4 de CAR CHECK utiliza la referencia aprobada de diploma dorado, sin copiar el original ni sus datos. El catálogo puede incluir `modules` con una lista de uno a cuatro módulos confirmados. Se imprimen solo si existen; no se copia el temario de otro centro. La emisión real sigue siendo offline, fuera del repositorio, y el QR mantiene la URL canónica Vercel. La demo pública muestra temario de ejemplo y la marca DEMO. Ver [decisión de producto](2026-12-25-certificados-pages.md).

### Revisión roja de la plantilla; dos firmantes y homologación acotada

La plantilla A4 utiliza el rojo, rosa y grafito de la portada, logo arriba a la izquierda, nombre del curso destacado como título variable, titular, carga horaria, módulos, fecha, sello de marca original CAR CHECK al centro y QR verificable abajo a la derecha. Los espacios de firmas nunca se rellenan con firmas inventadas. DEMO sigue sin firmas reales.

Para una homologación privada, confirmar el curso y la autoridad actual de ambos firmantes. El catálogo de emisión autorizado puede incluir `endorsedBy` (entidad exacta), y el directorio de marca privado deberá contener `firma.png`, `firma-secundaria.png`, `branding.json` con ambos nombres y aprobaciones (`signerName`, `signerApproved`, `coSignerName`, `coSignerApproved`), roles precisos (`signerRole`, `coSignerRole`), autorización de homologación (`endorsementApproved: true`, `endorsementEntity` igual a `endorsedBy`, `endorsementCourseId` igual al ID del curso). Esto **no** habilita todos los cursos: los dos orígenes deben coincidir y ambas firmas reales estar presentes. El registro público indica exclusivamente el aval, nombres y roles realmente aprobados. La muestra privada solo se puede generar fuera de Git y de salidas públicas, en directorio 0700, con estado DEMO y la advertencia MUESTRA PRIVADA.

La referencia aportada corresponde a CRAPTICA / PRACTIS SAC ([identidad institucional](https://craptica.com/about-us), [Practis](https://practissac.com/), [curso Escáner Automotriz](https://craptica.com/courses/5jxwip0c1a4r)). Estas páginas no prueban por sí solas la homologación de cada curso ofrecido por CAR CHECK ni una acreditación pública. Por eso se exige la aprobación por curso y no se configura ninguna homologación global ni se versionan los activos firmantes. No se debe publicar un diploma que solo sea una muestra. No usar GitHub Pages para las emisiones reales.

### Insignia derecha del modelo aportado

Mantener el emblema original del margen superior derecho («GARANTÍA CERTIFICADA») en las homologaciones específicamente autorizadas, sin modificar su texto. Se distingue del sello rojo central CAR CHECK. Su recurso `insignia.png` pertenece exclusivamente al mismo directorio privado que las firmas: `endorsementBadgeApproved: true` y `endorsementBadgeLabel` son requeridos junto con ambas firmas y la homologación por curso. Si falta la insignia o su autorización, la emisión homologada se rechaza. No incorporar los activos gráficos del tercero al repositorio ni a la demo pública. El demo público marca el espacio reservado; la muestra privada sin validez permite revisar el recurso exacto aportado.
