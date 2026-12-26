// Pop up de promociones del inicio. El contenido sale de DATOS.promo: se edita en el panel.
// Se muestra una vez y vuelve recién a los 7 días, o antes si cambia la promo.
{
  const CLAVE_PROMO = 'atodomate-promo-vista';
  const forzada = location.hash === '#ver-promo'; // la abre siempre, aunque ya la hayan visto
  const enPanel = location.hash === '#vista-panel'; // adentro del celular de admin.html
  let ventana = null;

  function armarCuerpo(lista) {
    const { titulo, texto, hasta } = DATOS.promo;
    const vence = hasta ? ` Hasta el ${hasta.split('-').reverse().slice(0, 2).join('/')}.` : '';
    const cuerpo = crear(`
      <div class="promo-cuerpo">
        <h2>${esc(titulo)}</h2>
        <p>${esc(texto)}${vence}</p>
        <div class="promo-mates"></div>
        <div class="promo-botones"><a class="boton" href="#promo">Ver la promo</a><button type="button" class="boton linea">Ahora no</button></div>
      </div>`);
    cuerpo.querySelector('.promo-mates').append(...lista.slice(0, 4).map((p) => {
      const b = crear(`<button type="button"><strong>${esc(p.nombre)}</strong><span>${precio(p)}</span></button>`);
      b.prepend(crearFoto({ src: fotoDe(p).src, alt: '' }));
      b.addEventListener('click', () => { ventana.close(); abrirDetalle(p); });
      return b;
    }));
    const [ver, cerrar] = cuerpo.querySelectorAll('.promo-botones > *');
    cerrar.addEventListener('click', () => ventana.close());
    // Baja recién cuando la ventana ya se cerró: mientras está abierta la página no se mueve.
    ver.addEventListener('click', (e) => {
      e.preventDefault();
      ventana.close();
      document.getElementById('promo').scrollIntoView();
    });
    return cuerpo;
  }

  // Abre el pop up o, si ya está abierto, le cambia el contenido. Sin productos en promo, lo cierra.
  function mostrar(productos) {
    const lista = productos.filter((p) => !p.oculto && enPromo(p));
    if (!lista.length) { ventana?.close(); return; }
    if (ventana) {
      ventana.querySelector('.promo-cuerpo').replaceWith(armarCuerpo(lista));
      return;
    }
    if (document.querySelector('dialog[open]')) return;
    const el = crearVentana('promo', DATOS.promo.titulo);
    ventana = el;
    el.append(armarCuerpo(lista));
    el.addEventListener('close', () => { el.remove(); if (ventana === el) ventana = null; });
    el.showModal();
  }

  if (enPanel) {
    // El panel manda lo que se está escribiendo, aunque no esté guardado.
    addEventListener('message', (e) => {
      const conocido = location.protocol === 'file:' || e.origin === self.origin;
      if (e.source !== parent || !conocido || !e.data?.promo) return;
      DATOS.promo = e.data.promo;
      mostrar(e.data.productos);
    });
    // Los datos llegan después de que carga la página: avisa que ya puede recibir.
    parent.postMessage('vista-lista', '*');
  } else {
    let vista = null;
    try { vista = JSON.parse(localStorage.getItem(CLAVE_PROMO)); } catch (e) { /* sin guardado */ }
    const { titulo } = DATOS.promo;
    const yaLaVio = vista && vista.titulo === titulo && Date.now() - vista.dia < 7 * 24 * 60 * 60 * 1000;
    if (forzada || (!yaLaVio && !location.hash)) {
      setTimeout(() => {
        mostrar(PRODUCTOS);
        if (!ventana) return;
        try { localStorage.setItem(CLAVE_PROMO, JSON.stringify({ titulo, dia: Date.now() })); } catch (e) { /* sin guardado */ }
      }, forzada ? 0 : 1200);
    }
  }
}
