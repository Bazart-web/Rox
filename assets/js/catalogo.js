// Catalogo: filtros por temporada, buscador, piezas de 24 en 24 y detalle de cada pieza (modal de bootstrap)
// los datos estan en data/productos.json; para agregar una pieza solo se edita ese archivo (ver README)

// Declaraciones iniciales
const PASO = 24; //piezas que se agregan con "Ver mas"
const TAMANOS_REJILLA = '(min-width: 1240px) 280px, (min-width: 992px) 23vw, (min-width: 576px) 31vw, 47vw';
const TAMANOS_DETALLE = '(min-width: 1200px) 640px, (min-width: 768px) 55vw, 100vw';
const rejilla = document.getElementById('rejilla_piezas');
const modalPieza = document.getElementById('modal_pieza');
let DATOS = null;
let filtro = {temporada: 'todo', texto: ''};
let mostrar = PASO;
let piezaAbierta = null; //id de la pieza en el detalle
let ultimoFoco = null; //el foco regresa ahi al cerrar el detalle


// ---------- direccion de la pagina: catalogo.html?temporada=navidad&buscar=osito#corona-osito-santa ----------
function leerURL(){
  const q = new URLSearchParams(location.search);
  const t = q.get('temporada');
  filtro.temporada = t && DATOS.categoria.has(t) ? t : 'todo';
  filtro.texto = (q.get('buscar') || '').slice(0, 60);
}

function escribirURL(){
  const q = new URLSearchParams();
  if(filtro.temporada !== 'todo') q.set('temporada', filtro.temporada);
  if(filtro.texto) q.set('buscar', filtro.texto);
  const s = q.toString();
  history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash);
}


// ---------- filtros ----------
function visibles(){
  const palabras = normalizar(filtro.texto).split(/\s+/).filter(Boolean);
  const lista = DATOS.productos.filter(p => {
    if(filtro.temporada !== 'todo' && !p.categorias.includes(filtro.temporada)) return false;
    if(!palabras.length) return true;
    const texto = normalizar([p.nombre, p.descripcion, ...p.categorias.map(c => nombreCategoria(DATOS, c))].join(' '));
    return palabras.every(w => texto.includes(w));
  });
  // "primero" en categorias.json: piezas que van al principio de esa temporada (por ejemplo, Pedido personalizado en Otros)
  const cat = DATOS.categoria.get(filtro.temporada);
  const primero = cat && Array.isArray(cat.primero) ? cat.primero : [];
  if(primero.length){
    const lugar = id => (primero.includes(id) ? primero.indexOf(id) : primero.length);
    lista.sort((a, b) => lugar(a.id) - lugar(b.id)); //sort conserva el orden del json entre las demas
  }
  return lista;
}

function renderFiltros(){
  const caja = document.getElementById('filtros_temporada');
  const botones = [['todo', 'Todo', DATOS.productos.length]]
    .concat(DATOS.categorias.map(c => [c.id, c.nombre, piezasDe(DATOS, c.id).length]));
  caja.innerHTML = botones.map(([id, texto, n]) =>
    `<button type="button" class="filtro" data-temporada="${esc(id)}" aria-pressed="${id === filtro.temporada}">${esc(texto)}
       <span class="filtro-cuenta" aria-hidden="true">${n}</span><span class="visually-hidden"> (${piezas(n)})</span></button>`).join('');
  centrarFiltro(caja);
}

function marcarFiltros(){
  document.querySelectorAll('#filtros_temporada .filtro').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.temporada === filtro.temporada)));
  centrarFiltro(document.getElementById('filtros_temporada'));
}

function textoConteo(n){
  const cat = filtro.temporada === 'todo' ? '' : ' en ' + nombreCategoria(DATOS, filtro.temporada);
  if(filtro.texto) return `${piezas(n)} con «${filtro.texto}»${cat}`;
  return piezas(n) + cat;
}

function bindFiltros(){
  document.getElementById('filtros_temporada').addEventListener('click', e => {
    const b = e.target.closest('.filtro');
    if(!b) return;
    filtro.temporada = b.dataset.temporada;
    marcarFiltros();
    escribirURL();
    renderRejilla();
  });
  const buscador = document.getElementById('buscar_piezas');
  buscador.value = filtro.texto;
  let espera = null;
  buscador.addEventListener('input', () => {
    clearTimeout(espera);
    espera = setTimeout(() => {
      filtro.texto = buscador.value.trim().slice(0, 60);
      escribirURL();
      renderRejilla();
    }, 180);
  });
  document.getElementById('buscador').addEventListener('submit', e => e.preventDefault()); //enter no recarga la pagina
}


// ---------- rejilla de piezas ----------
function renderRejilla(){
  const lista = visibles();
  mostrar = PASO;
  document.getElementById('conteo_piezas').textContent = textoConteo(lista.length);
  rejilla.setAttribute('aria-busy', 'false');
  if(!lista.length){
    rejilla.innerHTML = `<li class="sin-resultados">
        <p>No hay piezas ${filtro.texto ? `con «${esc(filtro.texto)}»` : ''}${filtro.temporada !== 'todo' ? ' en ' + esc(nombreCategoria(DATOS, filtro.temporada)) : ''}.</p>
        <p>Prueba con otra palabra o revisa todo el catálogo. Si buscas algo especial, pregúntalo por WhatsApp.</p>
        <button type="button" class="boton boton-secundario" data-limpiar>Ver todo el catálogo</button>
      </li>`;
  }else{
    rejilla.innerHTML = lista.slice(0, mostrar).map(p => tarjetaPieza(DATOS, p, TAMANOS_REJILLA)).join('');
  }
  renderVerMas(lista.length);
  actualizarIndicadores();
}

function renderVerMas(total){
  const boton = document.getElementById('ver_mas');
  const faltan = total - mostrar;
  boton.hidden = faltan <= 0;
  boton.textContent = `Ver ${Math.min(PASO, faltan)} ${plural(Math.min(PASO, faltan), 'pieza más', 'piezas más')}`;
}

function bindRejilla(){
  document.getElementById('ver_mas').addEventListener('click', () => {
    const lista = visibles();
    const desde = mostrar;
    mostrar += PASO;
    rejilla.insertAdjacentHTML('beforeend', lista.slice(desde, mostrar).map(p => tarjetaPieza(DATOS, p, TAMANOS_REJILLA)).join(''));
    renderVerMas(lista.length);
    actualizarIndicadores();
    const primera = rejilla.children[desde]?.querySelector('.pieza-nombre a');
    if(primera) primera.focus(); //el teclado sigue donde empiezan las piezas nuevas
  });
  document.addEventListener('click', e => {
    if(e.target.closest('[data-limpiar]')){
      filtro = {temporada: 'todo', texto: ''};
      document.getElementById('buscar_piezas').value = '';
      marcarFiltros();
      escribirURL();
      renderRejilla();
      return;
    }
    const enlace = e.target.closest('[data-pieza]');
    if(enlace){
      e.preventDefault();
      abrirDesdeEnlace(enlace.dataset.pieza, enlace);
    }
  });
}


// ---------- detalle de la pieza ----------
// si el enlace esta dentro de Mi lista, primero se cierra el panel
function abrirDesdeEnlace(id, desde){
  const panel = document.querySelector('.offcanvas.show');
  if(panel){
    panel.addEventListener('hidden.bs.offcanvas', () => abrirPieza(id, desde), {once: true});
    bootstrap.Offcanvas.getOrCreateInstance(panel).hide();
    return;
  }
  abrirPieza(id, desde);
}

function detalleHTML(p){
  const varias = p.fotos.length > 1;
  return `<div class="detalle">
      <div class="detalle-galeria">
        <figure class="detalle-foto" id="detalle_foto">${imagenPieza(p.fotos[0], p.nombre, DATOS.fotos, TAMANOS_DETALLE, true)}</figure>
        ${varias ? `<ul class="detalle-miniaturas" aria-label="Fotos de la pieza">${p.fotos.map((f, i) => `
          <li><button type="button" data-ver-foto="${i}" aria-pressed="${i === 0}">
            ${imagenPieza(f, '', DATOS.fotos, '84px')}<span class="visually-hidden">Ver foto ${i + 1} de ${p.fotos.length}</span>
          </button></li>`).join('')}</ul>` : ''}
      </div>
      <div class="detalle-datos">
        <ul class="detalle-categorias" aria-label="Temporadas">${p.categorias.map(c =>
          `<li><a href="catalogo.html?temporada=${encodeURIComponent(c)}">${esc(nombreCategoria(DATOS, c))}</a></li>`).join('')}</ul>
        <p class="detalle-descripcion">${esc(p.descripcion)}</p>
        <p class="detalle-precio">${esc(precioTexto(p.precio))}</p>
        <p class="detalle-nota">Pregunta por colores, tamaños y personalización.</p>
        <div class="detalle-acciones" id="detalle_acciones"></div>
      </div>
    </div>`;
}

// botones del detalle segun si la pieza ya esta en Mi lista
function pintarAccionesDetalle(){
  const caja = document.getElementById('detalle_acciones');
  const p = DATOS.porId.get(piezaAbierta);
  if(!caja || !p) return;
  const n = Lista.cantidad(p.id);
  let lista;
  if(p.disponible === false){
    lista = '<p class="detalle-agotada">Agotada por ahora. Pregunta si se puede hacer otra.</p>';
  }else if(n === 0){
    lista = `<button type="button" class="boton boton-principal" data-agregar-detalle="${esc(p.id)}">${icono('mas')} Agregar a mi lista</button>`;
  }else{
    lista = `<div class="detalle-en-lista">
        <span>En tu lista</span>
        <div class="contador" role="group" aria-label="Cantidad en tu lista">
          <button type="button" data-cambiar="${esc(p.id)}" data-paso="-1" aria-label="${n === 1 ? 'Quitar de mi lista' : 'Una menos'}">${icono(n === 1 ? 'basura' : 'menos')}</button>
          <span class="contador-valor">${n}</span>
          <button type="button" data-cambiar="${esc(p.id)}" data-paso="1" aria-label="Una más"${n >= 99 ? ' disabled' : ''}>${icono('mas')}</button>
        </div>
        <button type="button" class="boton-texto" data-abrir-lista>Ver mi lista</button>
      </div>`;
  }
  repintar(caja, lista + `<a class="boton boton-whats" href="${esc(enlaceWhatsApp(mensajePieza(DATOS, p)))}" target="_blank" rel="noopener noreferrer">${icono('whatsapp')} Preguntar por WhatsApp<span class="visually-hidden"> (se abre en una pestaña nueva)</span></a>`,
    ['#detalle_acciones [data-agregar-detalle]', '#detalle_acciones [data-cambiar][data-paso="1"]', '#detalle_acciones .boton-whats']);
}

function abrirPieza(id, desde){
  const p = DATOS.porId.get(id);
  if(!p || !modalPieza || !window.bootstrap) return;
  piezaAbierta = id;
  ultimoFoco = desde || document.activeElement;
  document.getElementById('modal_pieza_titulo').textContent = p.nombre;
  document.getElementById('modal_pieza_cuerpo').innerHTML = detalleHTML(p);
  try{ pintarAccionesDetalle(); }
  catch(e){ console.error('No se pudieron pintar los botones del detalle:', e); } //el detalle se abre aunque falle un boton
  history.replaceState(null, '', location.pathname + location.search + '#' + encodeURIComponent(id)); //la direccion queda lista para compartir
  bootstrap.Modal.getOrCreateInstance(modalPieza).show();
}

function verFoto(i){
  const p = DATOS.porId.get(piezaAbierta);
  if(!p || !p.fotos[i]) return;
  document.getElementById('detalle_foto').innerHTML = imagenPieza(p.fotos[i], `${p.nombre}, foto ${i + 1} de ${p.fotos.length}`, DATOS.fotos, TAMANOS_DETALLE, true);
  document.querySelectorAll('[data-ver-foto]').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.verFoto) === i)));
}

// catalogo.html#corona-osito-santa abre esa pieza directo
function abrirDesdeHash(){
  const id = decodeURIComponent(location.hash.slice(1));
  if(id && DATOS.porId.has(id) && id !== piezaAbierta) abrirDesdeEnlace(id, null);
}

function bindDetalle(){
  modalPieza.addEventListener('click', e => {
    const foto = e.target.closest('[data-ver-foto]');
    if(foto){ verFoto(Number(foto.dataset.verFoto)); return; }
    const agregar = e.target.closest('[data-agregar-detalle]');
    if(agregar){
      const p = DATOS.porId.get(agregar.dataset.agregarDetalle);
      Lista.poner(p.id, 1); //repintar deja el foco en el + del contador
      aviso(`Agregaste ${p.nombre} a tu lista.`, true);
    }
  });
  modalPieza.addEventListener('hidden.bs.modal', () => {
    piezaAbierta = null;
    history.replaceState(null, '', location.pathname + location.search); //quita el #id de la direccion
    if(ultimoFoco && document.body.contains(ultimoFoco)) ultimoFoco.focus();
  });
  document.addEventListener('lista:cambio', () => { if(piezaAbierta) pintarAccionesDetalle(); });
  window.addEventListener('hashchange', abrirDesdeHash);
}


// ---------- arranque ----------
datosTienda().then(datos => {
  DATOS = datos;
  leerURL();
  renderFiltros();
  bindFiltros();
  bindRejilla();
  bindDetalle();
  renderRejilla();
  abrirDesdeHash();
}).catch(error => mostrarErrorCarga(rejilla, error));
