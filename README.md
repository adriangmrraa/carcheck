# CAR CHECK | Web de talleres

Sitio estático HTML/CSS/JS. Producción actual en Vercel; GitHub Pages listo para activar y asociar el dominio cuando el titular lo compre. Se publica la carpeta public/ y no necesita servidor, dependencias ni variables privadas.

## Ejecutar en local
Desde la raíz: `python3 -m http.server 8080 --directory public`. Abrir http://localhost:8080.

## Contacto
En public/site.js, businessWhatsApp queda vacío hasta que CAR CHECK confirme el número comercial autorizado para publicación. El formulario prepara y copia el texto localmente; nunca simula enviar. Con el número comercial confirmado, ingresar sólo dígitos de teléfono internacional y probar el destino antes de publicar.

## Vercel
Proyecto web estático, sin framework. Configurar Output Directory = public. Deploy desde la raíz con autorización del workspace de Vercel. No asociar carcheck.dev a Vercel si el destino definitivo es GitHub Pages.

## GitHub Pages
Repositorio: adriangmrraa/carcheck. URL prevista: https://adriangmrraa.github.io/carcheck/. Configurar Settings → Pages → Build and deployment → GitHub Actions; el workflow incluido publica public/. Confirmar primero el despliegue predeterminado que muestra Pages. Con GitHub Free el repositorio que hospeda Pages tiene que ser público; mantener cualquier material privado fuera del repositorio. No se incluye CNAME anticipado: configurá el dominio en Pages tras verificar titularidad. El flujo publica solo la carpeta public/ y falla si contiene certificados reales. Las rutas funcionan tanto en /carcheck/ como en un dominio raíz. Consultá docs/2026-12-25-certificados-pages.md para la decisión y los controles de emisión.

## Créditos
Dirección visual inspirada en la web de Mecánica Avellaneda de Adrián. Implementación nueva; no contiene código, logos, fotos, datos comerciales ni testimonios de Mecánica Avellaneda. Logo oficial CAR CHECK. Fotografía ilustrativa creada para este sitio. Fontes Barlow Condensed e Inter con licencias SIL OFL en public/assets.

### Landings CAR CHECK
La raíz es la principal. También existen /uno/ (degradé), /dos/ (hub), /tres/ (glass), /cuatro/ (industrial técnico), /cinco/ (editorial) y /seis/ (visita al taller). Comparten el contenido comercial, contacto, mapa, formulario y scripts. Las variantes cambian la apertura y el tratamiento visual, y no se indexan como páginas duplicadas.

Para cambiar una oferta, dato o CTA, editar public/index.html y ejecutar python3 scripts/generate_variants.py. Para cambiar únicamente un ángulo de apertura, editar VARIANTS en el generador y regenerar. python3 scripts/generate_variants.py --check valida que las rutas no hayan quedado desactualizadas. No es necesario ejecutar un build en el hosting: las salidas estáticas están versionadas.
