// Funciones que usan todas las paginas: datos de contacto, barra, pie de pagina, tema,
// lectura de los archivos de data/, "Mi lista" (se guarda en el navegador) y mensajes de WhatsApp

// Declaraciones iniciales
// datos de la tienda: si cambia el numero o una red social solo se edita aqui
const CONFIG = {
  nombre: 'Rox Bazart',
  whatsapp: '5215548904459',              //solo digitos: 52 (Mexico) + 1 + 10 digitos, sin + ni espacios
  whatsapp_texto: '+52 1 55 4890 4459',   //como se muestra en la pagina
  instagram: 'https://www.instagram.com/roxizg7/',
  instagram_usuario: '@roxizg7',
  pinterest: 'https://mx.pinterest.com/roxvani/mi-rox/',
  pinterest_texto: 'Tablero Mi Rox',
  correo: '' //si se escribe un correo aparece el boton "Enviar por correo" en Mi lista
};

// paginas del menu, en orden; para agregar una pagina nueva solo se agrega aqui
const PAGINAS = [
  {id: 'inicio', texto: 'Inicio', url: 'index.html'},
  {id: 'catalogo', texto: 'Catálogo', url: 'catalogo.html'},
  {id: 'galeria', texto: 'Galería', url: 'galeria.html'},
  {id: 'contacto', texto: 'Contacto', url: 'contacto.html'}
];
const CARPETA_FOTOS = 'assets/img/productos/';
const ICONOS = 'assets/img/iconos.svg';
const CLAVE_LISTA = 'roxbazart_lista'; //llaves de localStorage con prefijo para no chocar con otras paginas
const CLAVE_NOTA = 'roxbazart_nota';
const CLAVE_TEMA = 'roxbazart_tema';
const COLOR_BARRA = {light: '#FDDEEB', dark: '#2E1520'};
const SALUDO = '¡Hola! Vi la página de Rox Bazart y quiero hacer una consulta.';
const pagina = document.body.dataset.pagina || ''; //pagina actual, viene del atributo data-pagina del <body>
let promesaDatos = null; //los json se leen una sola vez por pagina


// ---------- utilidades ----------
// escapa un texto antes de meterlo en el html (evita XSS con los textos de los json)
function esc(texto){
  return String(texto ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
}

// solo deja pasar enlaces http(s) o rutas del propio sitio
function urlSegura(url){
  const u = String(url || '').trim();
  if(/^https?:\/\//i.test(u)) return u;
  if(/^[\w-]+\.html([?#][\w=&%.-]*)?$/.test(u)) return u;
  return '';
}

// minusculas y sin acentos, para buscar ("munequita" encuentra "muñequita")
function normalizar(texto){
  return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function plural(n, uno, varios){
  return n === 1 ? uno : varios;
}

function piezas(n){
  return n + ' ' + plural(n, 'pieza', 'piezas');
}

const formatoPrecio = new Intl.NumberFormat('es-MX', {style: 'currency', currency: 'MXN', maximumFractionDigits: 0});
function precioTexto(precio){
  return typeof precio === 'number' && precio > 0 ? formatoPrecio.format(precio) + ' MXN' : 'Precio a consultar';
}

function icono(nombre, clase = ''){
  return `<svg class="icono ${clase}" aria-hidden="true" focusable="false"><use href="${ICONOS}#${nombre}"></use></svg>`;
}


// ---------- fotos ----------
// cada foto del json es "carpeta/nombre": la grande es nombre.webp y la miniatura nombre-mini.webp
function fotoGrande(ruta){ return CARPETA_FOTOS + ruta + '.webp'; }
function fotoMini(ruta){ return CARPETA_FOTOS + ruta + '-mini.webp'; }

// <img> con miniatura y foto grande; el navegador escoge segun el tamano en pantalla
// medidas viene de data/fotos.json y evita que la pagina brinque mientras cargan las fotos
function imagenPieza(ruta, alt, medidas, tamanos, cargarYa = false){
  const [w, h] = (medidas && medidas[ruta]) || [1000, 1000];
  const anchoMini = Math.round(w * Math.min(1, 520 / w, 780 / h)); //la miniatura mide maximo 520 x 780
  return `<img src="${esc(fotoMini(ruta))}" srcset="${esc(fotoMini(ruta))} ${anchoMini}w, ${esc(fotoGrande(ruta))} ${w}w"
    sizes="${tamanos}" width="${w}" height="${h}" alt="${esc(alt)}" ${cargarYa ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}


// tarjeta de una pieza (inicio y catalogo): foto, nombre y boton para agregarla a Mi lista
// la foto y el nombre llevan al detalle; la foto no recibe el foco para no repetir el mismo enlace
function tarjetaPieza(datos, p, tamanos){
  const agotada = p.disponible === false;
  const url = 'catalogo.html#' + encodeURIComponent(p.id);
  const boton = agotada
    ? '<span class="pieza-agotada">Agotada por ahora</span>'
    : `<button type="button" class="pieza-agregar" data-agregar="${esc(p.id)}" data-nombre="${esc(p.nombre)}" aria-pressed="false">${icono('mas')}<span class="visually-hidden">Agregar a mi lista: ${esc(p.nombre)}</span></button>`;
  return `<li class="pieza${agotada ? ' es-agotada' : ''}">
      <a class="pieza-foto" href="${url}" data-pieza="${esc(p.id)}" tabindex="-1" aria-hidden="true">${imagenPieza(p.fotos[0], '', datos.fotos, tamanos)}${p.fotos.length > 1 ? `<span class="pieza-fotos">${p.fotos.length} fotos</span>` : ''}</a>
      ${boton}
      <h3 class="pieza-nombre"><a href="${url}" data-pieza="${esc(p.id)}">${esc(p.nombre)}</a></h3>
      <p class="pieza-categoria">${p.personalizado ? 'Para cualquier temporada' : esc(nombreCategoria(datos, p.categorias[0]))}</p>
      ${typeof p.precio === 'number' && p.precio > 0 ? `<p class="pieza-precio">${esc(formatoPrecio.format(p.precio))}</p>` : ''}
    </li>`;
}


// ---------- lectura de los json de data/ ----------
function cargarJSON(nombre){
  return fetch('data/' + nombre + '.json').then(resp => {
    if(!resp.ok) throw new Error(nombre + '.json (' + resp.status + ')');
    return resp.json();
  });
}

// productos, categorias y medidas de las fotos, con indices para buscar rapido
function datosTienda(){
  if(!promesaDatos){
    promesaDatos = Promise.all([cargarJSON('productos'), cargarJSON('categorias'), cargarJSON('fotos').catch(() => ({}))])
      .then(([productos, categorias, fotos]) => {
        const lista = Array.isArray(productos) ? productos.filter(p => p && p.id && p.nombre && Array.isArray(p.fotos) && p.fotos.length) : [];
        const cats = Array.isArray(categorias) ? categorias : [];
        const porId = new Map(lista.map(p => [p.id, p]));
        const categoria = new Map(cats.map(c => [c.id, c]));
        Lista.limpiar(porId); //quita de la lista las piezas que ya no existen en el catalogo
        return {productos: lista, categorias: cats, fotos: fotos || {}, porId: porId, categoria: categoria};
      });
  }
  return promesaDatos;
}

// en celular los filtros se deslizan de lado: el que esta elegido se lleva a la vista sin mover la pagina
function centrarFiltro(caja){
  const b = caja && caja.querySelector('[aria-pressed="true"]');
  if(!b || caja.scrollWidth <= caja.clientWidth) return;
  const dx = b.getBoundingClientRect().left - caja.getBoundingClientRect().left;
  caja.scrollLeft += dx - (caja.clientWidth - b.offsetWidth) / 2;
}

function nombreCategoria(datos, id){
  const c = datos.categoria.get(id);
  return c ? c.nombre : id;
}

function piezasDe(datos, idCategoria){
  return datos.productos.filter(p => (p.categorias || []).includes(idCategoria));
}

// aviso cuando no se pueden leer los json (por ejemplo, al abrir el html con doble clic)
function mostrarErrorCarga(contenedor, error){
  console.warn('No se pudieron leer los datos:', error);
  const local = location.protocol === 'file:';
  contenedor.setAttribute('aria-busy', 'false');
  contenedor.innerHTML = `<div class="aviso-error" role="alert">
      <h3>No se pudo cargar el catálogo</h3>
      <p>${local
        ? 'Abriste la página con doble clic y el navegador no deja leer archivos de tu computadora. Ábrela con un servidor local (<code>python -m http.server</code> o Live Server de VS Code) o desde GitHub Pages.'
        : 'Revisa que los archivos de <code>data/</code> existan y que el JSON no tenga errores de formato (comas, comillas o corchetes).'}</p>
    </div>`;
}


// ---------- whatsapp ----------
function enlaceWhatsApp(texto){
  return `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(texto)}`;
}

// direccion de una pieza para que Rox Bazart vea exactamente cual es
function enlacePieza(id){
  return new URL('catalogo.html#' + encodeURIComponent(id), location.href).href;
}

function lineaPieza(datos, p, cantidad){
  if(p.personalizado) return `• ${cantidad} × ${p.nombre} (te cuento los detalles abajo)`;
  const precio = typeof p.precio === 'number' && p.precio > 0 ? ' - ' + formatoPrecio.format(p.precio) + ' c/u' : '';
  return `• ${cantidad} × ${p.nombre} (${nombreCategoria(datos, p.categorias[0])})${precio}\n  ${enlacePieza(p.id)}`;
}

function mensajePieza(datos, p){
  if(p.personalizado) return '¡Hola! Vi la página de Rox Bazart y quiero hacer un pedido personalizado. Mi idea es: ';
  return `¡Hola! Vi esta pieza en la página de Rox Bazart y quiero saber si está disponible:\n\n${lineaPieza(datos, p, 1)}\n\n¿Me compartes el precio y el tiempo de entrega?`;
}

function mensajeLista(datos, items, nota){
  const lineas = ['¡Hola! Armé esta lista en la página de Rox Bazart y quiero saber si están disponibles:', ''];
  items.forEach(({p, cantidad}) => lineas.push(lineaPieza(datos, p, cantidad)));
  if(nota) lineas.push('', 'Detalles: ' + nota);
  lineas.push('', '¿Me compartes los precios y el tiempo de entrega?');
  return lineas.join('\n');
}


// ---------- Mi lista (se guarda solo en este navegador) ----------
const Lista = {
  leer(){
    try{
      const l = JSON.parse(localStorage.getItem(CLAVE_LISTA) || '[]');
      if(!Array.isArray(l)) return [];
      return l.filter(x => x && typeof x.id === 'string' && Number.isInteger(x.cantidad) && x.cantidad > 0)
              .map(x => ({id: x.id, cantidad: Math.min(x.cantidad, 99)}));
    }catch(e){ return []; }
  },
  guardar(lista){
    try{ localStorage.setItem(CLAVE_LISTA, JSON.stringify(lista)); }
    catch(e){ console.warn('No se pudo guardar la lista en el navegador', e); }
    document.dispatchEvent(new CustomEvent('lista:cambio'));
  },
  cantidad(id){
    const x = this.leer().find(i => i.id === id);
    return x ? x.cantidad : 0;
  },
  poner(id, cantidad){
    const lista = this.leer().filter(i => i.id !== id);
    const n = Math.max(0, Math.min(99, cantidad));
    if(n > 0){
      const antes = this.leer().findIndex(i => i.id === id);
      if(antes >= 0) lista.splice(antes, 0, {id: id, cantidad: n}); //conserva su lugar en la lista
      else lista.push({id: id, cantidad: n});
    }
    this.guardar(lista);
  },
  quitar(id){ this.poner(id, 0); },
  vaciar(){ this.guardar([]); },
  total(){ return this.leer().reduce((s, i) => s + i.cantidad, 0); },
  limpiar(porId){
    const lista = this.leer();
    const validas = lista.filter(i => porId.has(i.id));
    if(validas.length !== lista.length) this.guardar(validas);
  }
};

function leerNota(){
  try{ return localStorage.getItem(CLAVE_NOTA) || ''; }catch(e){ return ''; }
}

function guardarNota(texto){
  try{
    if(texto) localStorage.setItem(CLAVE_NOTA, texto.slice(0, 600));
    else localStorage.removeItem(CLAVE_NOTA);
  }catch(e){ /* sin localStorage la nota solo dura mientras la pagina esta abierta */ }
}


// ---------- barra de navegacion ----------
function renderNavbar(){
  const encabezado = document.getElementById('encabezado');
  if(!encabezado) return;
  const enlaces = PAGINAS.map(p => {
    const actual = p.id === pagina;
    return `<li class="nav-item"><a class="nav-link${actual ? ' active' : ''}" href="${p.url}"${actual ? ' aria-current="page"' : ''}>${p.texto}</a></li>`;
  }).join('');

  encabezado.innerHTML = `
    <nav id="navbar" class="navbar navbar-expand-lg barra" aria-label="Principal">
      <div class="contenedor barra-contenedor">
        <a class="barra-marca" href="index.html">
          <img src="assets/img/marca/rox-logo-96.webp" srcset="assets/img/marca/rox-logo-96.webp 1x, assets/img/marca/rox-logo-192.webp 2x" width="48" height="48" alt="">
          <span>Rox Bazart</span>
        </a>
        <div class="barra-herramientas">
          <button type="button" class="boton-lista" data-abrir-lista aria-controls="mi_lista">
            ${icono('canasta')}<span class="boton-lista-texto">Mi lista</span>
            <span class="lista-cuenta" aria-hidden="true">0</span>
            <span class="visually-hidden" data-lista-lector>, 0 piezas</span>
          </button>
          <button type="button" id="btn_tema" class="boton-tema" aria-pressed="false" title="Cambiar entre modo claro y oscuro">
            ${icono('luna', 'icono-luna')}${icono('sol', 'icono-sol')}
            <span class="visually-hidden">Modo oscuro</span>
          </button>
          <button type="button" class="boton-menu" data-bs-toggle="collapse" data-bs-target="#menu_principal"
                  aria-controls="menu_principal" aria-expanded="false" aria-label="Abrir menú">
            <span aria-hidden="true"></span><span aria-hidden="true"></span>
          </button>
        </div>
        <div class="collapse navbar-collapse" id="menu_principal">
          <ul class="navbar-nav">${enlaces}</ul>
        </div>
      </div>
    </nav>`;
}

// menu de celular: texto del boton y tecla Escape
function bindMenu(){
  const menu = document.getElementById('menu_principal');
  const boton = document.querySelector('.boton-menu');
  if(!menu || !boton) return;
  menu.addEventListener('show.bs.collapse', () => boton.setAttribute('aria-label', 'Cerrar menú'));
  menu.addEventListener('hidden.bs.collapse', () => boton.setAttribute('aria-label', 'Abrir menú'));
  document.addEventListener('keydown', e => {
    if(e.key === 'Escape' && menu.classList.contains('show') && window.bootstrap){
      bootstrap.Collapse.getOrCreateInstance(menu, {toggle: false}).hide();
      boton.focus();
    }
  });
}

// la barra marca su borde cuando la pagina ya bajo un poco
function bindScroll(){
  const navbar = document.getElementById('navbar');
  if(!navbar) return;
  let pendiente = false;
  const revisar = () => { navbar.classList.toggle('con-scroll', window.scrollY > 8); pendiente = false; };
  window.addEventListener('scroll', () => {
    if(pendiente) return;
    pendiente = true;
    requestAnimationFrame(revisar);
  }, {passive: true});
  revisar();
}


// ---------- pie de pagina ----------
function renderPie(){
  const pie = document.getElementById('pie');
  if(!pie) return;
  const nav = PAGINAS.map(p => `<a href="${p.url}"${p.id === pagina ? ' aria-current="page"' : ''}>${p.texto}</a>`).join('');
  pie.innerHTML = `
    <div class="contenedor pie-grid">
      <div class="pie-marca">
        <img src="assets/img/marca/rox-sello.webp" width="96" height="96" alt="Logotipo de Rox Bazart, Crafts & Souvenirs" loading="lazy" decoding="async">
        <p>Manualidades hechas a mano para cada fiesta del año.</p>
      </div>
      <nav class="pie-columna" aria-labelledby="pie_paginas">
        <h2 class="pie-titulo" id="pie_paginas">Páginas</h2>
        ${nav}
      </nav>
      <div class="pie-columna">
        <h2 class="pie-titulo">Contacto</h2>
        <a href="${esc(enlaceWhatsApp(SALUDO))}" target="_blank" rel="noopener noreferrer">${icono('whatsapp')} ${esc(CONFIG.whatsapp_texto)}<span class="visually-hidden"> (WhatsApp, se abre en una pestaña nueva)</span></a>
        <a href="${esc(CONFIG.instagram)}" target="_blank" rel="noopener noreferrer">${icono('instagram')} ${esc(CONFIG.instagram_usuario)}<span class="visually-hidden"> (Instagram, se abre en una pestaña nueva)</span></a>
        <a href="${esc(CONFIG.pinterest)}" target="_blank" rel="noopener noreferrer">${icono('pinterest')} ${esc(CONFIG.pinterest_texto)}<span class="visually-hidden"> (Pinterest, se abre en una pestaña nueva)</span></a>
      </div>
    </div>
    <div class="contenedor pie-final">
      <span>© ${new Date().getFullYear()} ${esc(CONFIG.nombre)}. Fotos y diseños de Rox Bazart, todos los derechos reservados.</span>
      <a href="#contenido">Volver arriba</a>
    </div>`;
}

// enlaces del html con data-enlace toman su direccion de CONFIG (asi solo se edita arriba)
function aplicarEnlaces(){
  const direcciones = {
    whatsapp: enlaceWhatsApp(SALUDO),
    instagram: CONFIG.instagram,
    pinterest: CONFIG.pinterest,
    correo: CONFIG.correo ? 'mailto:' + CONFIG.correo : ''
  };
  document.querySelectorAll('[data-enlace]').forEach(a => {
    const url = direcciones[a.dataset.enlace];
    if(url) a.href = url;
    else if(a.dataset.enlace === 'correo') a.closest('[data-solo-con-correo]')?.remove();
  });
  document.querySelectorAll('[data-texto]').forEach(el => {
    const valor = {whatsapp: CONFIG.whatsapp_texto, instagram: CONFIG.instagram_usuario, pinterest: CONFIG.pinterest_texto, correo: CONFIG.correo}[el.dataset.texto];
    if(valor) el.textContent = valor;
  });
  document.querySelectorAll('[data-copiar-config]').forEach(b => {
    b.dataset.copiar = {whatsapp: CONFIG.whatsapp_texto, correo: CONFIG.correo}[b.dataset.copiarConfig] || '';
  });
}


// ---------- tema claro / oscuro ----------
function aplicarTema(tema){
  document.documentElement.setAttribute('data-bs-theme', tema);
  const meta = document.querySelector('meta[name="theme-color"]');
  if(meta) meta.setAttribute('content', COLOR_BARRA[tema]);
  const boton = document.getElementById('btn_tema');
  if(boton) boton.setAttribute('aria-pressed', String(tema === 'dark')); //presionado = modo oscuro
}

function bindTema(){
  const boton = document.getElementById('btn_tema');
  if(!boton) return;
  aplicarTema(document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'light');
  boton.addEventListener('click', () => {
    const nuevo = document.documentElement.getAttribute('data-bs-theme') === 'dark' ? 'light' : 'dark';
    try{ localStorage.setItem(CLAVE_TEMA, nuevo); }
    catch(e){ /* sin localStorage el cambio solo dura en esta pagina */ }
    aplicarTema(nuevo);
  });
}


// ---------- avisos (toast de bootstrap) ----------
function aviso(texto, conBotonLista = false){
  const zona = document.getElementById('avisos');
  if(!zona || !window.bootstrap) return;
  const t = document.createElement('div');
  t.className = 'toast aviso';
  t.setAttribute('role', 'status');
  t.setAttribute('aria-live', 'polite');
  t.setAttribute('aria-atomic', 'true');
  t.innerHTML = `<div class="aviso-cuerpo">
      <span class="aviso-texto"></span>
      ${conBotonLista ? '<button type="button" class="aviso-accion" data-abrir-lista>Ver mi lista</button>' : ''}
      <button type="button" class="btn-close" data-bs-dismiss="toast" aria-label="Cerrar aviso"></button>
    </div>`;
  t.querySelector('.aviso-texto').textContent = texto;
  const anteriores = zona.querySelectorAll('.toast.show'); //maximo dos avisos a la vez
  if(anteriores.length >= 2) bootstrap.Toast.getOrCreateInstance(anteriores[0]).hide();
  zona.appendChild(t);
  t.addEventListener('hidden.bs.toast', () => t.remove());
  new bootstrap.Toast(t, {delay: 3200}).show();
}


// ---------- copiar al portapapeles ----------
// respaldo para navegadores o paginas sin la API del portapapeles
function copiarRespaldo(texto){
  const area = document.createElement('textarea');
  area.value = texto;
  area.setAttribute('readonly', '');
  area.className = 'copiar-oculto';
  document.body.appendChild(area);
  area.select();
  let copiado = false;
  try{ copiado = document.execCommand('copy'); }
  catch(e){ copiado = false; }
  area.remove();
  return copiado;
}

function copiarTexto(texto){
  if(navigator.clipboard && window.isSecureContext){
    return navigator.clipboard.writeText(texto).then(() => true).catch(() => copiarRespaldo(texto));
  }
  return Promise.resolve(copiarRespaldo(texto));
}

function bindCopiar(){
  document.addEventListener('click', e => {
    const boton = e.target.closest('[data-copiar]');
    if(!boton || !boton.dataset.copiar) return;
    const etiqueta = boton.querySelector('.texto');
    copiarTexto(boton.dataset.copiar).then(ok => {
      if(etiqueta){
        etiqueta.textContent = ok ? 'Copiado' : 'Cópialo a mano';
        setTimeout(() => { etiqueta.textContent = 'Copiar'; }, 2200);
      }
    });
  });
}


// ---------- Mi lista: panel lateral ----------
function renderPanelLista(){
  if(document.getElementById('mi_lista')) return;
  document.body.insertAdjacentHTML('beforeend', `
    <div class="offcanvas offcanvas-end panel-lista" tabindex="-1" id="mi_lista" aria-labelledby="mi_lista_titulo">
      <div class="offcanvas-header">
        <h2 class="offcanvas-title" id="mi_lista_titulo">Mi lista</h2>
        <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Cerrar Mi lista"></button>
      </div>
      <div class="offcanvas-body" id="lista_contenido" aria-live="polite"></div>
    </div>
    <div class="toast-container position-fixed bottom-0 end-0 p-3" id="avisos"></div>`);
}

// vuelve a pintar un bloque sin perder el foco del teclado: los botones se crean de nuevo,
// asi que el foco regresa al boton equivalente (o a uno de los respaldos si ese ya no existe)
function repintar(caja, html, respaldos = []){
  const activo = document.activeElement;
  const habia = activo && activo !== document.body && caja.contains(activo);
  const cambiar = habia && activo.dataset ? activo.dataset.cambiar : null;
  const candidatos = [];
  if(cambiar){
    candidatos.push(`[data-cambiar="${CSS.escape(cambiar)}"][data-paso="${activo.dataset.paso}"]`);
    candidatos.push(`[data-cambiar="${CSS.escape(cambiar)}"]:not(:disabled)`);
  }else if(habia && activo.id){
    candidatos.push('#' + CSS.escape(activo.id));
  }
  caja.innerHTML = html;
  if(!habia) return;
  for(const sel of candidatos.concat(respaldos)){
    const el = document.querySelector(sel);
    if(el && !el.disabled){ el.focus(); return; }
  }
}

function itemsLista(datos){
  return Lista.leer().map(i => ({p: datos.porId.get(i.id), cantidad: i.cantidad})).filter(x => x.p);
}

// forzar: la primera vez que se abre el panel; en paginas sin catalogo los json se leen hasta entonces
function pintarLista(forzar = false){
  const caja = document.getElementById('lista_contenido');
  if(!caja || (!forzar && !promesaDatos)) return;
  datosTienda().then(datos => {
    const items = itemsLista(datos);
    const respaldos = ['#lista_contenido [data-quitar]', '#lista_contenido .boton-principal', '#mi_lista .btn-close'];
    if(!items.length){
      repintar(caja, `<div class="lista-vacia">
          <p><strong>Tu lista está vacía.</strong></p>
          <p>Toca ${icono('mas')} en las piezas del catálogo para agregarlas. Después envías la lista por WhatsApp para preguntar disponibilidad y precio.</p>
          <a class="boton boton-principal" href="catalogo.html">Ir al catálogo</a>
        </div>`, respaldos);
      return;
    }
    const conPrecio = items.filter(x => typeof x.p.precio === 'number' && x.p.precio > 0);
    const total = conPrecio.reduce((s, x) => s + x.p.precio * x.cantidad, 0);
    const nota = leerNota();
    repintar(caja, `
      <ul class="lista-items">${items.map(({p, cantidad}) => `
        <li class="lista-item">
          <a class="lista-foto" href="catalogo.html#${encodeURIComponent(p.id)}" data-pieza="${esc(p.id)}" tabindex="-1" aria-hidden="true">${imagenPieza(p.fotos[0], '', datos.fotos, '72px')}</a>
          <div class="lista-datos">
            <a class="lista-nombre" href="catalogo.html#${encodeURIComponent(p.id)}" data-pieza="${esc(p.id)}">${esc(p.nombre)}</a>
            <span class="lista-precio">${esc(precioTexto(p.precio))}</span>
            <div class="lista-controles">
              <div class="contador" role="group" aria-label="Cantidad de ${esc(p.nombre)}">
                <button type="button" data-cambiar="${esc(p.id)}" data-paso="-1" aria-label="Una menos"${cantidad <= 1 ? ' disabled' : ''}>${icono('menos')}</button>
                <span class="contador-valor">${cantidad}</span>
                <button type="button" data-cambiar="${esc(p.id)}" data-paso="1" aria-label="Una más"${cantidad >= 99 ? ' disabled' : ''}>${icono('mas')}</button>
              </div>
              <button type="button" class="lista-quitar" data-quitar="${esc(p.id)}">${icono('basura')} Quitar<span class="visually-hidden"> ${esc(p.nombre)}</span></button>
            </div>
          </div>
        </li>`).join('')}
      </ul>
      <label class="lista-nota-etiqueta" for="lista_nota">Detalles para tu pedido <span>(opcional)</span></label>
      <textarea id="lista_nota" class="lista-nota" rows="3" maxlength="600" placeholder="Para qué fecha lo necesitas, colores, nombres para personalizar...">${esc(nota)}</textarea>
      <div class="lista-resumen">
        <span>${piezas(items.reduce((s, x) => s + x.cantidad, 0))}</span>
        ${total ? `<span>Total estimado: <strong>${esc(formatoPrecio.format(total))} MXN</strong>${conPrecio.length < items.length ? ' (sin las piezas con precio a consultar)' : ''}</span>` : '<span>Rox Bazart te confirma los precios.</span>'}
      </div>
      <div class="lista-acciones">
        <a class="boton boton-whats" id="lista_enviar" target="_blank" rel="noopener noreferrer">${icono('whatsapp')} Enviar por WhatsApp</a>
        ${CONFIG.correo ? `<a class="boton boton-secundario" id="lista_correo">Enviar por correo</a>` : ''}
        <button type="button" class="boton boton-secundario" id="lista_copiar">${icono('copiar')} <span class="texto">Copiar mensaje</span></button>
        <button type="button" class="boton-texto" id="lista_vaciar">Vaciar lista</button>
      </div>
      <p class="lista-aviso">Tu lista se guarda solo en este dispositivo. Nada se envía hasta que tú mandes el mensaje.</p>`, respaldos);
    actualizarEnlacesLista(datos);
  });
}

// el mensaje se arma con lo que hay en la lista y la nota
function actualizarEnlacesLista(datos){
  const items = itemsLista(datos);
  const texto = mensajeLista(datos, items, (document.getElementById('lista_nota')?.value || '').trim());
  const whats = document.getElementById('lista_enviar');
  if(whats) whats.href = enlaceWhatsApp(texto);
  const correo = document.getElementById('lista_correo');
  if(correo) correo.href = `mailto:${CONFIG.correo}?subject=${encodeURIComponent('Consulta de disponibilidad - Rox Bazart')}&body=${encodeURIComponent(texto)}`;
  return texto;
}

// si hay una ventana de detalle abierta, primero se cierra (bootstrap no encima un panel sobre otro)
function abrirLista(){
  const panel = document.getElementById('mi_lista');
  if(!panel || !window.bootstrap) return;
  const modalAbierto = document.querySelector('.modal.show');
  if(modalAbierto){
    modalAbierto.addEventListener('hidden.bs.modal', () => bootstrap.Offcanvas.getOrCreateInstance(panel).show(), {once: true});
    bootstrap.Modal.getOrCreateInstance(modalAbierto).hide();
    return;
  }
  bootstrap.Offcanvas.getOrCreateInstance(panel).show();
}

// al abrir el panel se pinta la lista y se quitan los avisos para que no tapen los botones
function bindPanel(){
  const panel = document.getElementById('mi_lista');
  if(!panel) return;
  panel.addEventListener('show.bs.offcanvas', () => {
    pintarLista(true);
    document.querySelectorAll('#avisos .toast.show').forEach(t => bootstrap.Toast.getOrCreateInstance(t).hide());
  });
}

// contador de la barra y botones "+" de las tarjetas
function actualizarIndicadores(){
  const total = Lista.total();
  document.querySelectorAll('.lista-cuenta').forEach(el => {
    el.textContent = total;
    el.classList.toggle('vacia', total === 0);
  });
  document.querySelectorAll('[data-lista-lector]').forEach(el => { el.textContent = ', ' + piezas(total); });
  const enLista = new Set(Lista.leer().map(i => i.id));
  document.querySelectorAll('[data-agregar]').forEach(b => {
    const esta = enLista.has(b.dataset.agregar);
    b.setAttribute('aria-pressed', String(esta));
    if(b.classList.contains('pieza-agregar')){ //el boton redondo de las tarjetas solo tiene icono
      b.innerHTML = icono(esta ? 'listo' : 'mas') + `<span class="visually-hidden">${esta ? 'Quitar de' : 'Agregar a'} mi lista: ${esc(b.dataset.nombre || '')}</span>`;
    }
  });
}

function bindLista(){
  document.addEventListener('click', e => {
    const abrir = e.target.closest('[data-abrir-lista]');
    if(abrir){ e.preventDefault(); abrirLista(); return; }

    const agregar = e.target.closest('[data-agregar]');
    if(agregar){
      const id = agregar.dataset.agregar;
      const nombre = agregar.dataset.nombre || 'La pieza';
      if(Lista.cantidad(id)){ Lista.quitar(id); aviso(`Quitaste ${nombre} de tu lista.`); }
      else{ Lista.poner(id, 1); aviso(`Agregaste ${nombre} a tu lista.`, true); }
      return;
    }

    const cambiar = e.target.closest('[data-cambiar]');
    if(cambiar){
      const id = cambiar.dataset.cambiar;
      Lista.poner(id, Lista.cantidad(id) + Number(cambiar.dataset.paso));
      return;
    }

    const quitar = e.target.closest('[data-quitar]');
    if(quitar){ Lista.quitar(quitar.dataset.quitar); return; }

    if(e.target.closest('#lista_copiar')){
      datosTienda().then(datos => {
        const etiqueta = document.querySelector('#lista_copiar .texto');
        copiarTexto(actualizarEnlacesLista(datos)).then(ok => {
          if(etiqueta) etiqueta.textContent = ok ? 'Mensaje copiado' : 'No se pudo copiar';
          setTimeout(() => { if(etiqueta) etiqueta.textContent = 'Copiar mensaje'; }, 2200);
        });
      });
      return;
    }

    // vaciar pide un segundo toque para no borrar la lista por accidente
    const vaciar = e.target.closest('#lista_vaciar');
    if(vaciar){
      if(vaciar.dataset.confirmar === 'si'){ Lista.vaciar(); guardarNota(''); return; }
      vaciar.dataset.confirmar = 'si';
      vaciar.textContent = 'Toca otra vez para vaciar';
      setTimeout(() => { if(document.body.contains(vaciar)){ vaciar.dataset.confirmar = ''; vaciar.textContent = 'Vaciar lista'; } }, 3500);
    }
  });

  // la nota se guarda mientras se escribe y actualiza el mensaje
  document.addEventListener('input', e => {
    if(e.target.id !== 'lista_nota') return;
    guardarNota(e.target.value);
    datosTienda().then(actualizarEnlacesLista);
  });

  document.addEventListener('lista:cambio', () => {
    actualizarIndicadores();
    pintarLista();
    document.querySelectorAll('.lista-cuenta').forEach(el => {
      el.classList.remove('salto');
      void el.offsetWidth; //reinicia la animacion
      el.classList.add('salto');
    });
  });

  // si la lista cambia en otra pestana, esta se actualiza
  window.addEventListener('storage', e => {
    if(e.key === CLAVE_LISTA){ actualizarIndicadores(); pintarLista(); }
  });
}


// ---------- arranque ----------
// el script va al final del <body>, asi que el html de arriba ya existe
function iniciarSitio(){
  renderNavbar();
  renderPie();
  renderPanelLista();
  aplicarEnlaces();
  bindTema();
  bindMenu();
  bindScroll();
  bindCopiar();
  bindLista();
  bindPanel();
  actualizarIndicadores();
}

iniciarSitio();
