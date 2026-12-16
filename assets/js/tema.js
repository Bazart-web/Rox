// Tema claro u oscuro: corre en el <head> antes de pintar la pagina para que no parpadee
// orden: lo que eligio el visitante con el boton > claro (el rosa del logo es la imagen de la marca)
(function(){
  const raiz = document.documentElement;
  let tema = 'light';
  try{
    const guardado = localStorage.getItem('roxbazart_tema');
    if(guardado === 'light' || guardado === 'dark') tema = guardado;
  }catch(e){ /* sin localStorage (modo privado) se queda el claro */ }

  raiz.setAttribute('data-bs-theme', tema); //bootstrap 5.3 cambia sus colores con este atributo
  const meta = document.querySelector('meta[name="theme-color"]');
  if(meta) meta.setAttribute('content', tema === 'dark' ? '#2E1520' : '#FDDEEB'); //color de la barra del navegador en el celular
})();
