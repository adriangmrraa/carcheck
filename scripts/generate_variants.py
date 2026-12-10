"""Render the static route variants from the shared CAR CHECK landing."""
import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "public"
BASE_HEADLINE = "Pack de programas.<br><em>Tu escáner al día.</em>"
BASE_PAIN = "El auto ya entró al taller. El escáner no cubre la función y el diagrama no aparece."
VARIANTS = {
    "uno": ("gradient", "Actualizá tu escáner.<br><em>No pares el taller.</em>", "Llegó un auto que solés atender, pero la función que necesitás no aparece."),
    "dos": ("hub", "En tu taller.<br><em>Todo listo para diagnosticar.</em>", "De la tablet al manual y del manual al teléfono: el auto sigue esperando."),
    "tres": ("glass", "Encontrá el diagrama.<br><em>Seguí con el diagnóstico.</em>", "Con el auto levantado, buscar entre archivos sueltos te corta el trabajo."),
    "cuatro": ("tech", "Poné a punto<br><em>tu puesto de diagnóstico.</em>", "Una compu, una interfaz y un escáner que no se entienden no te resuelven el trabajo."),
    "cinco": ("editorial", "El escáner no trabaja solo.<br><em>Tu equipo, sí.</em>", "Cuando una sola persona sabe usar el equipo, el resto del taller depende de que esté."),
    "seis": ("visit", "Actualizá y aprendé.<br><em>En tu propio taller.</em>", "No siempre podés cerrar el taller para hacer un curso o llevarte el equipo."),
}

def exactly_once(value, old, new):
    if value.count(old) != 1:
        raise ValueError(f"Se esperaba exactamente una coincidencia de {old!r}")
    return value.replace(old, new, 1)

def render(base, route):
    theme, headline, pain = VARIANTS[route]
    html = exactly_once(base, 'class="theme-industrial"', f'class="theme-{theme}"')
    html = exactly_once(html, BASE_HEADLINE, headline)
    html = exactly_once(html, BASE_PAIN, pain)
    html = html.replace('href="./', 'href="../').replace('src="./', 'src="../')
    html = exactly_once(html, '<meta name="theme-color"', '<meta name="robots" content="noindex,follow">\n  <meta name="theme-color"')
    return html

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="Falla si una ruta difiere de la plantilla compartida.")
    args = parser.parse_args()
    base = (ROOT / "index.html").read_text(encoding="utf-8")
    for slug in VARIANTS:
        dest = ROOT / slug / "index.html"
        html = render(base, slug)
        if args.check:
            if not dest.exists() or dest.read_text(encoding="utf-8") != html:
                raise SystemExit(f"{slug}: variante desactualizada")
        else:
            dest.parent.mkdir(exist_ok=True)
            dest.write_text(html, encoding="utf-8")
