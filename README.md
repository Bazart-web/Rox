# Rox Bazart

Página de Rox Bazart, manualidades hechas a mano: catálogo por temporada, galería, contacto y **Mi lista**, que arma un mensaje de WhatsApp con las piezas elegidas.

Es un sitio estático (HTML, CSS y JavaScript) pensado para GitHub Pages: no hay servidor, base de datos ni pagos en línea. Se basa en la estructura de mi portafolio (barra y pie que dibuja `main.js`, datos en `data/*.json`, filtros y detalle en un modal de Bootstrap), en el sitio de ejemplo de restaurante (portada, menú con fotos y galería) y en el Recetario de Proyecto-Logica (lista guardada en el navegador, buscador sin acentos y "Ver más").

## Publicarla en GitHub Pages

1. En la cuenta **Bazart-web** crea un repositorio **público** llamado exactamente `Bazart-web.github.io`.
2. Sube el contenido de esta carpeta. Son unos 430 archivos y la página de GitHub solo acepta 100 por subida, así que es más fácil con GitHub Desktop o con git:

   ```bash
   git init
   git add .
   git commit -m "Primera versión de la página"
   git branch -M main
   git remote add origin https://github.com/Bazart-web/Bazart-web.github.io.git
   git push -u origin main
   ```

3. En el repositorio: **Settings > Pages > Build and deployment**, elige **Deploy from a branch**, rama `main` y carpeta `/ (root)`.
4. En unos minutos queda en **https://bazart-web.github.io/**

Si el repositorio se llama de otra forma (por ejemplo `bazar`), la dirección será `https://bazart-web.github.io/bazar/`. En ese caso cambia `<base href="/">` por `<base href="/bazar/">` en `404.html`, y las direcciones de `og:url` y `og:image` de los cuatro html.

> El `.gitignore` solo funciona con git o GitHub Desktop. Si subes archivos arrastrándolos a la página de GitHub, no arrastres la carpeta `originales`.

## Probarla en tu computadora

Abrir los html con doble clic no funciona, porque el navegador no deja leer `data/*.json` desde archivos. Desde esta carpeta:

```bash
python -m http.server
```

y abre http://localhost:8000. También sirve Live Server de VS Code.

## Datos de contacto

Están en `assets/js/main.js`, en `CONFIG`. Solo se cambian ahí y se actualizan en todas las páginas:

| Campo | Para qué es |
| --- | --- |
| `whatsapp` | Número solo con dígitos: 52 (México), 1 y los 10 dígitos. Es el que usan todos los botones de WhatsApp. |
| `whatsapp_texto` | Cómo se ve el número en la página. |
| `instagram`, `pinterest` | Direcciones de las redes. |
| `correo` | Vacío por ahora. Si se escribe uno, aparece en Contacto y en Mi lista sale "Enviar por correo". |

Después de publicar, prueba el botón de WhatsApp desde un celular. Si no abre el chat, quita el `1` del número (`525548904459`).

## Agregar o cambiar una pieza

1. Guarda la foto en `originales/<temporada>/`, por ejemplo `originales/navidad/corona-navidena-1.jpg`. Las temporadas son `navidad`, `thanksgiving`, `memory`, `san-valentin`, `tejidos`, `halloween-muertos` y `otros`.
2. Corre el script de fotos (necesita Python y `pip install Pillow`):

   ```bash
   python herramientas/optimizar_fotos.py
   ```

   Crea en `assets/img/productos/<temporada>/` la foto grande (`.webp`) y la miniatura (`-mini.webp`), endereza las fotos del celular, les quita los metadatos (fecha, modelo y ubicación GPS) y actualiza `data/fotos.json`. Al final te dice qué ruta escribir en el json.
3. Agrega la pieza en `data/productos.json`. El orden del archivo es el orden del catálogo:

   ```json
   {
     "id": "corona-navidena",
     "nombre": "Corona navideña",
     "descripcion": "Corona de pino con moño rojo y esferas doradas.",
     "categorias": ["navidad"],
     "fotos": ["navidad/corona-navidena-1"],
     "precio": null,
     "disponible": true,
     "destacado": false
   }
   ```

   | Campo | Para qué es |
   | --- | --- |
   | `id` | Único, en minúsculas, sin acentos ni espacios. Es la dirección de la pieza: `catalogo.html#corona-navidena`. |
   | `categorias` | Una o varias temporadas. La primera es la principal (y la carpeta de sus fotos). |
   | `fotos` | Rutas sin `.webp`. La primera es la portada; si hay varias se ven en el detalle. |
   | `precio` | Número en pesos (`250`) o `null`, que muestra "Precio a consultar". |
   | `disponible` | `false` muestra "Agotada por ahora" y no deja agregarla a la lista. |
   | `destacado` | `true` la muestra en el inicio cuando no hay una temporada cerca. |

4. Revisa que todo cuadre:

   ```bash
   python herramientas/optimizar_fotos.py --revisar
   ```

   Avisa de fotos que faltan, ids repetidos, temporadas que no existen y fotos que ninguna pieza usa.

## Temporadas

Están en `data/categorias.json`, en el orden de los filtros. Cada una tiene `fecha` (`"12-25"`, o `"11-jueves-4"` para el cuarto jueves de noviembre) y `anticipacion` (cuántos días antes aparece en el inicio). El inicio muestra sola la celebración más cercana: en diciembre Navidad, después de Navidad San Valentín, y así. Las que no tienen fecha (Memory, Tejidos y Otros) son de todo el año.

Para ver cómo se verá el inicio otro día: `index.html?fecha=2027-01-20`.

## Mi lista

- Se guarda en el navegador del visitante (`localStorage`, llaves `roxbazart_lista`, `roxbazart_nota` y `roxbazart_tema`). Solo existe en ese dispositivo.
- "Enviar por WhatsApp" abre el chat con el mensaje ya escrito: cada pieza con su cantidad, su temporada y su enlace, más los detalles que escriba el cliente. Nada se envía hasta que la persona toca enviar.
- "Copiar mensaje" sirve si WhatsApp no abre.

## Peso de las fotos

- Las 199 fotos están en WebP en dos tamaños: miniatura (unos 30 KB) para las tarjetas y grande (unos 65 KB) para el detalle y la galería.
- Cada página carga solo lo que se ve: el catálogo muestra 24 piezas y la galería 30 fotos a la vez ("Ver más"), y las fotos de abajo cargan hasta que llegas a ellas (`loading="lazy"`).
- `data/fotos.json` guarda las medidas de cada foto para que la página no brinque mientras cargan.
- El sitio pesa unos 20 MB; GitHub Pages permite hasta 1 GB.

## Estructura

```
index.html  catalogo.html  galeria.html  contacto.html  404.html
data/
  productos.json        piezas del catálogo
  categorias.json       temporadas (filtros, fechas y portadas)
  fotos.json            medidas de las fotos (lo genera el script)
assets/
  css/styles.css
  js/tema.js            modo claro u oscuro antes de pintar la página
  js/main.js            CONFIG, barra, pie, Mi lista, WhatsApp
  js/inicio.js          temporada actual y temporadas del año
  js/catalogo.js        filtros, buscador, "Ver más" y detalle
  js/galeria.js         muro de fotos y visor
  fonts/                Corben y Figtree (licencia OFL)
  img/marca/            logos, favicon e imagen para compartir
  img/productos/<temporada>/   fotos de las piezas
  img/iconos.svg        iconos de Font Awesome Free
herramientas/optimizar_fotos.py
```

## Créditos y licencias

Fotos, diseños y textos: © Rox Bazart, todos los derechos reservados (ver `LICENSE`). Fuentes Corben y Figtree con licencia SIL Open Font License; iconos de Font Awesome Free (CC BY 4.0); Bootstrap 5.3.8 (MIT).
