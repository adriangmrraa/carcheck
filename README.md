# CAR CHECK | Web de talleres

Sitio estático HTML/CSS/JS. Vista previa para Vercel; GitHub Pages como destino posterior de carcheck.dev. Se publica la carpeta public/ y no necesita servidor, dependencias ni variables privadas.

## Ejecutar en local
Desde la raíz: `python3 -m http.server 8080 --directory public`. Abrir http://localhost:8080.

## Contacto
En public/site.js, businessWhatsApp queda vacío hasta que CAR CHECK confirme el número comercial autorizado para publicación. El formulario prepara y copia el texto localmente; nunca simula enviar. Con el número comercial confirmado, ingresar sólo dígitos de teléfono internacional y probar el destino antes de publicar.

## Vercel
Proyecto web estático, sin framework. Configurar Output Directory = public. Deploy desde la raíz con autorización del workspace de Vercel. No asociar carcheck.dev a Vercel si el destino definitivo es GitHub Pages.

## GitHub Pages
Usuario: adriangmrraa. Nombre propuesto si no hay repo vigente: carcheck. Configurar Settings → Pages → Build and deployment → GitHub Actions; el workflow incluido publica public/. Confirmar primero el despliegue predeterminado que muestra Pages. Con GitHub Free el repositorio que hospeda Pages tiene que ser público; mantener cualquier material privado fuera del repositorio. No se incluye CNAME anticipado: configurá el dominio en Pages tras verificar titularidad.

## Créditos
Dirección visual inspirada en la web de Mecánica Avellaneda de Adrián. Implementación nueva; no contiene código, logos, fotos, datos comerciales ni testimonios de Mecánica Avellaneda. Logo oficial CAR CHECK. Fotografía ilustrativa creada para este sitio. Fontes Barlow Condensed e Inter con licencias SIL OFL en public/assets.
