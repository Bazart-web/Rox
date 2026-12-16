"""Optimiza las fotos del catalogo para la pagina.

Uso (desde la carpeta del sitio):
    python herramientas/optimizar_fotos.py              # procesa solo las fotos nuevas o cambiadas
    python herramientas/optimizar_fotos.py --todo       # vuelve a procesar todas
    python herramientas/optimizar_fotos.py --revisar    # avisa de fotos que faltan o que nadie usa
    python herramientas/optimizar_fotos.py --origen ../fotos-originales

Toma cada foto de originales/<temporada>/ (jpg, png o webp) y crea en assets/img/productos/<temporada>/:
    nombre.webp        foto grande (maximo 1100 px por lado) para el detalle y la galeria
    nombre-mini.webp   miniatura (maximo 520 x 780 px) para las tarjetas del catalogo
Gira la foto si el celular la guardo de lado y le quita los metadatos (fecha, modelo y ubicacion GPS).
Al final actualiza data/fotos.json con las medidas de cada foto.

Las carpetas que empiezan con "_" (por ejemplo _no-publicadas) no se procesan.
Necesita Pillow:  pip install Pillow
"""
import argparse
import json
import os
import re
import sys
import unicodedata

try:
    from PIL import Image, ImageOps
except ImportError:
    sys.exit('Falta Pillow. Instalalo con:  pip install Pillow')

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DESTINO = os.path.join(RAIZ, 'assets', 'img', 'productos')
MEDIDAS = os.path.join(RAIZ, 'data', 'fotos.json')
PRODUCTOS = os.path.join(RAIZ, 'data', 'productos.json')
CATEGORIAS = os.path.join(RAIZ, 'data', 'categorias.json')
EXTENSIONES = ('.jpg', '.jpeg', '.png', '.webp')
GRANDE = 1100           # lado mayor de la foto grande
MINI = (520, 780)       # ancho y alto maximos de la miniatura


def nombre_web(texto):
    """'Corona Osito 1.JPG' -> 'corona-osito-1' (minusculas, sin acentos ni espacios)."""
    base = os.path.splitext(texto)[0]
    base = unicodedata.normalize('NFD', base).encode('ascii', 'ignore').decode('ascii')
    base = re.sub(r'[^a-z0-9]+', '-', base.lower()).strip('-')
    return base or 'foto'


def abrir(ruta):
    im = Image.open(ruta)
    im = ImageOps.exif_transpose(im)  # endereza las fotos del celular
    if im.mode in ('RGBA', 'LA', 'P'):
        fondo = Image.new('RGB', im.size, (255, 255, 255))
        im = im.convert('RGBA')
        fondo.paste(im, mask=im.split()[-1])
        return fondo
    return im.convert('RGB')


def procesar(origen, todo):
    if not os.path.isdir(origen):
        sys.exit(f'No existe la carpeta de originales: {origen}')
    nuevas = []
    for carpeta in sorted(os.listdir(origen)):
        ruta_carpeta = os.path.join(origen, carpeta)
        if carpeta.startswith(('_', '.')) or not os.path.isdir(ruta_carpeta):
            continue
        salida = os.path.join(DESTINO, nombre_web(carpeta))
        os.makedirs(salida, exist_ok=True)
        for archivo in sorted(os.listdir(ruta_carpeta)):
            if not archivo.lower().endswith(EXTENSIONES):
                continue
            entrada = os.path.join(ruta_carpeta, archivo)
            nombre = nombre_web(archivo)
            grande = os.path.join(salida, nombre + '.webp')
            mini = os.path.join(salida, nombre + '-mini.webp')
            if not todo and os.path.exists(grande) and os.path.exists(mini) and os.path.getmtime(grande) >= os.path.getmtime(entrada):
                continue
            im = abrir(entrada)
            g = im.copy()
            g.thumbnail((GRANDE, GRANDE), Image.LANCZOS)
            g.save(grande, 'WEBP', quality=80, method=6)   # sin exif: no se guardan metadatos
            m = im.copy()
            m.thumbnail(MINI, Image.LANCZOS)
            m.save(mini, 'WEBP', quality=72, method=6)
            nuevas.append(f'{nombre_web(carpeta)}/{nombre}')
            print(f'  listo  {nombre_web(carpeta)}/{nombre}   ({os.path.getsize(grande) // 1024} KB y {os.path.getsize(mini) // 1024} KB)')
    return nuevas


def actualizar_medidas():
    medidas = {}
    for carpeta in sorted(os.listdir(DESTINO)):
        ruta = os.path.join(DESTINO, carpeta)
        if not os.path.isdir(ruta):
            continue
        for archivo in sorted(os.listdir(ruta)):
            if archivo.endswith('.webp') and not archivo.endswith('-mini.webp'):
                with Image.open(os.path.join(ruta, archivo)) as im:
                    medidas[f'{carpeta}/{archivo[:-5]}'] = [im.width, im.height]
    with open(MEDIDAS, 'w', encoding='utf-8') as fh:
        fh.write('{\n' + ',\n'.join(f'  {json.dumps(k)}: {json.dumps(v)}' for k, v in medidas.items()) + '\n}\n')
    return medidas


def revisar(medidas):
    with open(PRODUCTOS, encoding='utf-8') as fh:
        productos = json.load(fh)
    with open(CATEGORIAS, encoding='utf-8') as fh:
        categorias = {c['id'] for c in json.load(fh)}
    usadas, problemas, ids = set(), 0, set()
    for p in productos:
        if p.get('id') in ids:
            print(f'  id repetido: {p.get("id")}'); problemas += 1
        ids.add(p.get('id'))
        for c in p.get('categorias', []):
            if c not in categorias:
                print(f'  {p["id"]}: la temporada "{c}" no esta en categorias.json'); problemas += 1
        for f in p.get('fotos', []):
            usadas.add(f)
            if f not in medidas:
                print(f'  {p["id"]}: falta la foto {f} (revisa el nombre o corre este script)'); problemas += 1
    sin_usar = sorted(set(medidas) - usadas)
    if sin_usar:
        print('  fotos que ninguna pieza usa (agregalas a productos.json o borralas):')
        for f in sin_usar:
            print('    ' + f)
    print('  todo en orden' if not problemas and not sin_usar else f'  {problemas} problema(s)')


def main():
    parser = argparse.ArgumentParser(description='Optimiza las fotos del catalogo de Rox Bazart.')
    parser.add_argument('--origen', default=os.path.join(RAIZ, 'originales'), help='carpeta con las fotos originales')
    parser.add_argument('--todo', action='store_true', help='vuelve a procesar todas las fotos')
    parser.add_argument('--revisar', action='store_true', help='solo revisa productos.json contra las fotos')
    args = parser.parse_args()
    if not args.revisar:
        print('Procesando fotos de', args.origen)
        nuevas = procesar(args.origen, args.todo)
        print(f'{len(nuevas)} foto(s) nueva(s).' if nuevas else 'No hay fotos nuevas.')
        if nuevas:
            print('Escribe estas rutas en "fotos" de data/productos.json:')
            for f in nuevas:
                print(f'  "{f}"')
    medidas = actualizar_medidas()
    print('Revisando data/productos.json...')
    revisar(medidas)


if __name__ == '__main__':
    main()
