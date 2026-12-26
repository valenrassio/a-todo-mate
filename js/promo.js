// Pop up de promociones del inicio. Sale de DATOS.promos y DATOS.popup: se edita en el panel.
// Aparece a los DATOS.popup.segundos de entrar. Se muestra una vez y vuelve recién a los 7 días,
// o antes si cambian las promociones.
{
  const CLAVE_PROMO = 'atodomate-promo-vista';
  const forzada = location.hash === '#ver-promo'; // la abre siempre y enseguida, aunque ya la hayan visto
  const enPanel = location.hash === '#vista-panel'; // adentro del celular de admin.html
  let ventana = null;

  const fecha = (hasta) => hasta.split('-').reverse().slice(0, 2).join('/');

  // Las promos activas con sus productos a la vista. Cada producto va en la de su precio más bajo.
  function armarLista(promos, productos) {
    return promosActivas(promos)
      .map((promo) => ({ promo, lista: productos.filter((p) => !p.oculto && promoDe(p, promos)?.promo === promo) }))
      .filter((x) => x.lista.length);
  }

  function armarCuerpo(grupos, promos) {
    const cuerpo = crear('<div class="promo-cuerpo"></div>');
    grupos.forEach(({ promo, lista }, i) => {
      const parte = crear(`
        <div class="promo-parte">
          ${i === 0 ? `<h2>${esc(promo.titulo)}</h2>` : `<h3>${esc(promo.titulo)}</h3>`}
          <p>${esc(promo.texto)}${promo.hasta ? ` Hasta el ${fecha(promo.hasta)}.` : ''}</p>
          <div class="promo-mates"></div>
        </div>`);
      parte.querySelector('.promo-mates').append(...lista.slice(0, 4).map((p) => {
        // Con los precios de esta vista (en el panel pueden no estar guardados todavía).
        const ahora = promoDe(p, promos).precio ?? p.precio;
        const antes = p.precio != null && ahora != null && p.precio > ahora ? `<s class="antes">${plata.format(p.precio)}</s> ` : '';
        const b = crear(`<button type="button"><strong>${esc(p.nombre)}</strong><span>${antes}${ahora == null ? 'Consultar precio' : plata.format(ahora)}</span></button>`);
        b.prepend(crearFoto({ src: fotoDe(p).src, alt: '' }));
        b.addEventListener('click', () => { ventana.close(); abrirDetalle(p); });
        return b;
      }));
      cuerpo.append(parte);
    });
    cuerpo.append(crear(`<div class="promo-botones"><a class="boton" href="#promo">${grupos.length > 1 ? 'Ver las promos' : 'Ver la promo'}</a><button type="button" class="boton linea">Ahora no</button></div>`));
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

  // Abre el pop up o, si ya está abierto, le cambia el contenido. Sin promos para mostrar, lo cierra.
  function mostrar(promos, productos) {
    const grupos = armarLista(promos, productos);
    if (!grupos.length) { ventana?.close(); return; }
    if (ventana) {
      ventana.querySelector('.promo-cuerpo').replaceWith(armarCuerpo(grupos, promos));
      return;
    }
    if (document.querySelector('dialog[open]')) return;
    const el = crearVentana('promo', 'Promociones');
    ventana = el;
    el.append(armarCuerpo(grupos, promos));
    el.addEventListener('close', () => { el.remove(); if (ventana === el) ventana = null; });
    el.showModal();
  }

  if (enPanel) {
    // El panel manda lo que se está escribiendo, aunque no esté guardado.
    addEventListener('message', (e) => {
      const conocido = location.protocol === 'file:' || e.origin === self.origin;
      if (e.source !== parent || !conocido || !e.data?.promos) return;
      mostrar(e.data.promos, e.data.productos || PRODUCTOS);
    });
    // Los datos llegan después de que carga la página: avisa que ya puede recibir.
    parent.postMessage('vista-lista', '*');
  } else {
    let vista = null;
    try { vista = JSON.parse(localStorage.getItem(CLAVE_PROMO)); } catch (e) { /* sin guardado */ }
    const titulo = armarLista(DATOS.promos, PRODUCTOS).map((g) => g.promo.titulo).join(' · ');
    const yaLaVio = vista && vista.titulo === titulo && Date.now() - vista.dia < 7 * 24 * 60 * 60 * 1000;
    const { activo = true, segundos = 3 } = DATOS.popup || {};
    if (titulo && (forzada || (activo && !yaLaVio && !location.hash))) {
      setTimeout(() => {
        mostrar(DATOS.promos, PRODUCTOS);
        if (!ventana) return;
        try { localStorage.setItem(CLAVE_PROMO, JSON.stringify({ titulo, dia: Date.now() })); } catch (e) { /* sin guardado */ }
      }, forzada ? 0 : Math.max(0, Number(segundos) || 0) * 1000);
    }
  }
}
