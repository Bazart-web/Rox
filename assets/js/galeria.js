// Galeria: todas las fotos completas (sin recortar), con filtros por temporada y visor con flechas
// usa los mismos datos del catalogo (data/productos.json)

// Declaraciones iniciales
const PASO_FOTOS = 30;
const TAMANOS_MURO = '(min-width: 1240px) 300px, (min-width: 768px) 31vw, 47vw';
const TAMANOS_VISOR = '(min-width: 992px) 70vw, 100vw';
const muro = document.getElementById('muro_fotos');
const modalFoto = document.getElementById('modal_foto');
let DATOS = null;
let temporada = 'todo';
let fotos = []; //[{p, ruta, n}] con el filtro actual
let mostrarFotos = PASO_FOTOS;
let fotoActual = -1;
let focoAntes = null;


function calcularFotos(){
  fotos = [];
  DATOS.productos.forEach(p => {
    if(p.personalizado) return; //"Pedido personalizado" no va en la galeria
    if(temporada !== 'todo' && !p.categorias.includes(temporada)) return;
    p.fotos.forEach((ruta, n) => fotos.push({p: p, ruta: ruta, n: n}));
  });
}

function textoFoto(f){
  return f.p.fotos.length > 1 ? `${f.p.nombre}, foto ${f.n + 1} de ${f.p.fotos.length}` : f.p.nombre;
}

function itemFoto(f, k){
  return `<li class="muro-item">
      <button type="button" class="muro-foto" data-foto="${k}">
        ${imagenPieza(f.ruta, textoFoto(f), DATOS.fotos, TAMANOS_MURO)}
      </button>
    </li>`;
}

function renderFiltrosGaleria(){
  const botones = [['todo', 'Todo', null]].concat(DATOS.categorias.map(c => [c.id, c.nombre, null]));
  document.getElementById('filtros_galeria').innerHTML = botones.map(([id, texto]) => {
    const obras = (id === 'todo' ? DATOS.productos : piezasDe(DATOS, id)).filter(p => !p.personalizado);
    const n = obras.reduce((s, p) => s + p.fotos.length, 0);
    if(!n) return ''; //una temporada sin fotos (como Personalizado) no lleva filtro en la galeria
    return `<button type="button" class="filtro" data-temporada="${esc(id)}" aria-pressed="${id === temporada}">${esc(texto)}
       <span class="filtro-cuenta" aria-hidden="true">${n}</span><span class="visually-hidden"> (${n} ${plural(n, 'foto', 'fotos')})</span></button>`;
  }).join('');
  centrarFiltro(document.getElementById('filtros_galeria'));
}

function renderMuro(){
  calcularFotos();
  mostrarFotos = PASO_FOTOS;
  document.getElementById('conteo_fotos').textContent = `${fotos.length} ${plural(fotos.length, 'foto', 'fotos')}` +
    (temporada === 'todo' ? '' : ' de ' + nombreCategoria(DATOS, temporada));
  muro.innerHTML = fotos.slice(0, mostrarFotos).map(itemFoto).join('');
  muro.setAttribute('aria-busy', 'false');
  renderMasFotos();
}

function renderMasFotos(){
  const boton = document.getElementById('mas_fotos');
  const faltan = fotos.length - mostrarFotos;
  boton.hidden = faltan <= 0;
  boton.textContent = `Ver ${Math.min(PASO_FOTOS, faltan)} ${plural(Math.min(PASO_FOTOS, faltan), 'foto más', 'fotos más')}`;
}


// ---------- visor ----------
function pintarVisor(){
  const f = fotos[fotoActual];
  if(!f) return;
  document.getElementById('visor_imagen').innerHTML = imagenPieza(f.ruta, textoFoto(f), DATOS.fotos, TAMANOS_VISOR, true);
  document.getElementById('modal_foto_titulo').textContent = f.p.nombre;
  document.getElementById('visor_posicion').textContent = `${fotoActual + 1} de ${fotos.length}`;
  const enLista = Lista.cantidad(f.p.id) > 0;
  document.getElementById('visor_acciones').innerHTML = `
    <a class="boton boton-secundario" href="catalogo.html#${encodeURIComponent(f.p.id)}">Ver en el catálogo</a>
    ${f.p.disponible === false ? '' : `<button type="button" class="boton boton-principal" data-agregar="${esc(f.p.id)}" data-nombre="${esc(f.p.nombre)}" aria-pressed="${enLista}">${icono(enLista ? 'listo' : 'mas')} ${enLista ? 'En tu lista' : 'Agregar a mi lista'}</button>`}`;
}

function abrirFoto(k, desde){
  fotoActual = k;
  focoAntes = desde || document.activeElement;
  pintarVisor();
  bootstrap.Modal.getOrCreateInstance(modalFoto).show();
}

function moverFoto(paso){
  if(!fotos.length) return;
  fotoActual = (fotoActual + paso + fotos.length) % fotos.length;
  pintarVisor();
}


// ---------- eventos ----------
function bindGaleria(){
  document.getElementById('filtros_galeria').addEventListener('click', e => {
    const b = e.target.closest('.filtro');
    if(!b) return;
    temporada = b.dataset.temporada;
    document.querySelectorAll('#filtros_galeria .filtro').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    const q = new URLSearchParams();
    if(temporada !== 'todo') q.set('temporada', temporada);
    history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : ''));
    renderMuro();
  });
  muro.addEventListener('click', e => {
    const b = e.target.closest('[data-foto]');
    if(b) abrirFoto(Number(b.dataset.foto), b);
  });
  document.getElementById('mas_fotos').addEventListener('click', () => {
    const desde = mostrarFotos;
    mostrarFotos += PASO_FOTOS;
    muro.insertAdjacentHTML('beforeend', fotos.slice(desde, mostrarFotos).map((f, i) => itemFoto(f, desde + i)).join(''));
    renderMasFotos();
    muro.children[desde]?.querySelector('button')?.focus();
  });
  document.getElementById('visor_anterior').addEventListener('click', () => moverFoto(-1));
  document.getElementById('visor_siguiente').addEventListener('click', () => moverFoto(1));
  modalFoto.addEventListener('keydown', e => {
    if(e.key === 'ArrowLeft'){ e.preventDefault(); moverFoto(-1); }
    if(e.key === 'ArrowRight'){ e.preventDefault(); moverFoto(1); }
  });
  modalFoto.addEventListener('hidden.bs.modal', () => {
    // al cerrar, el foco va a la foto que se estaba viendo si ya esta en el muro
    const enMuro = muro.querySelector(`[data-foto="${fotoActual}"]`);
    const destino = enMuro || focoAntes;
    if(destino && document.body.contains(destino)) destino.focus();
    fotoActual = -1;
  });
  document.addEventListener('lista:cambio', () => { if(fotoActual >= 0) pintarVisor(); });
}


// ---------- arranque ----------
datosTienda().then(datos => {
  DATOS = datos;
  const t = new URLSearchParams(location.search).get('temporada');
  if(t && DATOS.categoria.has(t)) temporada = t;
  renderFiltrosGaleria();
  bindGaleria();
  renderMuro();
}).catch(error => mostrarErrorCarga(muro, error));
