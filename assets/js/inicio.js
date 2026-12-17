// Inicio: la temporada que se muestra cambia sola con la fecha, y las temporadas del ano
// la fecha de cada celebracion y cuantos dias antes se muestra estan en data/categorias.json

// Declaraciones iniciales
const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const UN_DIA = 86400000;
const TAMANOS_TIRA = '(min-width: 768px) 240px, 62vw';
const TAMANOS_TEMPORADA = '(max-width: 575.98px) 112px, (min-width: 992px) 300px, 46vw';


// ---------- fechas ----------
// 'MM-DD' (por ejemplo '12-25') o 'MM-dia-N' (por ejemplo '11-jueves-4' = cuarto jueves de noviembre)
function fechaCelebracion(regla, anio){
  let m = /^(\d{2})-(\d{2})$/.exec(regla || '');
  if(m) return new Date(anio, Number(m[1]) - 1, Number(m[2]));
  m = /^(\d{2})-([a-z]+)-(\d)$/.exec(regla || '');
  if(m && DIAS.includes(m[2])){
    const d = new Date(anio, Number(m[1]) - 1, 1);
    d.setDate(1 + (DIAS.indexOf(m[2]) - d.getDay() + 7) % 7 + (Number(m[3]) - 1) * 7);
    return d;
  }
  return null;
}

// dias que faltan para la siguiente vez que llega la celebracion (0 = hoy)
function diasPara(regla, hoy){
  let f = fechaCelebracion(regla, hoy.getFullYear());
  if(!f) return null;
  if(f < hoy) f = fechaCelebracion(regla, hoy.getFullYear() + 1);
  return Math.round((f - hoy) / UN_DIA);
}

// hoy sin hora; index.html?fecha=2027-01-20 sirve para ver como se vera la pagina otro dia
function fechaHoy(){
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(new URLSearchParams(location.search).get('fecha') || '');
  if(m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const h = new Date();
  return new Date(h.getFullYear(), h.getMonth(), h.getDate());
}

// la celebracion mas cercana que ya entro en sus dias de anticipacion
function temporadaActual(categorias, hoy){
  return categorias
    .map(c => ({c: c, dias: c.fecha ? diasPara(c.fecha, hoy) : null}))
    .filter(x => x.dias !== null && x.dias <= (x.c.anticipacion || 0))
    .sort((a, b) => a.dias - b.dias)[0] || null;
}


// ---------- temporada actual ----------
function renderTemporada(datos){
  const tira = document.getElementById('temporada_tira');
  if(!tira) return;
  const t = temporadaActual(datos.categorias, fechaHoy());
  let lista, titulo, texto, enlace, enlaceTexto;
  if(t){
    lista = piezasDe(datos, t.c.id);
    titulo = 'Temporada de ' + t.c.nombre;
    texto = t.dias === 0
      ? `Hoy es ${t.c.evento}. Pregunta por WhatsApp qué piezas hay disponibles.`
      : `${t.dias === 1 ? 'Falta 1 día' : 'Faltan ' + t.dias + ' días'} para ${t.c.evento}. Pide con tiempo: cada pieza se hace a mano.`;
    enlace = 'catalogo.html?temporada=' + encodeURIComponent(t.c.id);
    enlaceTexto = `Ver las ${lista.length} piezas de ${t.c.nombre}`;
  }else{
    lista = datos.productos.filter(p => p.destacado);
    titulo = 'Piezas destacadas';
    texto = 'Una muestra de lo que hace Rox Bazart para cada temporada.';
    enlace = 'catalogo.html';
    enlaceTexto = 'Ver todo el catálogo';
  }
  document.getElementById('temporada_titulo').textContent = titulo;
  document.getElementById('temporada_texto').textContent = texto;
  const a = document.getElementById('temporada_enlace');
  a.href = enlace;
  a.textContent = enlaceTexto;
  tira.innerHTML = lista.slice(0, 12).map(p => tarjetaPieza(datos, p, TAMANOS_TIRA)).join('');
  tira.setAttribute('aria-busy', 'false');
}


// ---------- temporadas del ano ----------
function tarjetaTemporada(datos, c){
  const n = piezasDe(datos, c.id).length;
  return `<li>
      <a class="temporada-tarjeta" href="catalogo.html?temporada=${encodeURIComponent(c.id)}">
        <span class="temporada-foto">${imagenPieza(c.portada, '', datos.fotos, TAMANOS_TEMPORADA)}</span>
        ${c.fecha ? `<span class="temporada-cuando">${esc(c.cuando)}</span>` : ''}
        <span class="temporada-nombre">${esc(c.nombre)}</span>
        <span class="temporada-descripcion">${esc(c.descripcion)}</span>
        <span class="temporada-cuenta">${piezas(n)}</span>
      </a>
    </li>`;
}

// las de fecha van en el orden en que llegan a partir de hoy; las de todo el ano, en el orden del json
function renderTemporadas(datos){
  const hoy = fechaHoy();
  const conFecha = datos.categorias.filter(c => c.fecha)
    .map(c => ({c: c, dias: diasPara(c.fecha, hoy)}))
    .sort((a, b) => a.dias - b.dias)
    .map(x => x.c);
  const todoElAnio = datos.categorias.filter(c => !c.fecha && c.inicio !== false); //"inicio": false la deja solo en el catalogo
  document.getElementById('temporadas_fecha').innerHTML = conFecha.map(c => tarjetaTemporada(datos, c)).join('');
  document.getElementById('temporadas_anio').innerHTML = todoElAnio.map(c => tarjetaTemporada(datos, c)).join('');
}


// ---------- arranque ----------
datosTienda().then(datos => {
  renderTemporada(datos);
  renderTemporadas(datos);
  actualizarIndicadores();
}).catch(error => {
  const tira = document.getElementById('temporada_tira');
  if(tira) mostrarErrorCarga(tira, error);
});
