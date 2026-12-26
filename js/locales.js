// Sucursales del inicio: la lista sale de DATOS.locales y el mapa es MapLibre con OpenFreeMap (sin clave).
// Mientras el mapa no carga, o si no puede, se ve img/mapa.jpg con los mismos marcadores.
{
  const MAPLIBRE = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.2/dist/maplibre-gl';
  const caja = document.querySelector('.mapa');
  const comoLlegar = (l) => `https://www.google.com/maps/dir/?api=1&destination=${l.ubicacion[1]},${l.ubicacion[0]}`;
  const consulta = (l) => linkWhatsapp(`Hola, ¿qué horario tienen en el local de ${l.direccion}?`);

  const botones = DATOS.locales.map((l) => {
    const li = crear(`
      <li>
        <h3>${esc(l.direccion)}</h3>
        <p>${l.horario ? esc(l.horario) : `<a href="${consulta(l)}">Preguntar el horario</a>`}</p>
        <a class="boton" href="${comoLlegar(l)}">Cómo llegar</a>
        <button type="button" class="boton linea" hidden>Ver en el mapa</button>
      </li>`);
    document.getElementById('sucursales').append(li);
    return li.querySelector('button');
  });

  // Con #locales en la dirección, el navegador baja antes de que estén las grillas: se acomoda al final.
  if (location.hash === '#locales') {
    const bajar = () => document.getElementById('locales').scrollIntoView({ behavior: 'instant' });
    if (document.readyState === 'complete') requestAnimationFrame(bajar);
    else addEventListener('load', bajar);
  }

  const script = (src) => new Promise((bien, mal) => {
    const s = document.createElement('script');
    Object.assign(s, { src, onload: bien, onerror: mal });
    document.head.append(s);
  });

  async function armarMapa() {
    document.head.append(crear(`<link rel="stylesheet" href="${MAPLIBRE}.css">`));
    await script(MAPLIBRE + '.js');
    await script('js/mapa-estilo.js');

    // El nombre del pueblo cae justo debajo del local de Becerra y lo tapa el marcador: se saca (la sección ya dice Merlo).
    const sinMerlo = ['!', ['in', 'Merlo', ['coalesce', ['get', 'name:latin'], ['get', 'name'], '']]];
    ESTILO_MAPA.layers.filter((l) => /^label_(city|town|village|other)/.test(l.id)).forEach((l) => { l.filter = l.filter ? ['all', l.filter, sinMerlo] : sinMerlo; });

    const limites = new maplibregl.LngLatBounds();
    DATOS.locales.forEach((l) => limites.extend(l.ubicacion));
    const mapa = new maplibregl.Map({
      container: caja.querySelector('.mapa-vivo'),
      style: ESTILO_MAPA,
      bounds: limites,
      fitBoundsOptions: { padding: { top: 120, bottom: 70, left: 70, right: 70 }, maxZoom: 15.2 },
      minZoom: 11,
      maxBounds: ESTILO_MAPA.metadata?.limites, // solo en la muestra, que trae nada más que las calles de Merlo
      maxZoom: 18,
      cooperativeGestures: true, // la página sigue bajando con la rueda o con un dedo
      attributionControl: false,
      locale: {
        'CooperativeGesturesHandler.WindowsHelpText': 'Usá Ctrl + la rueda para acercar el mapa',
        'CooperativeGesturesHandler.MacHelpText': 'Usá ⌘ + la rueda para acercar el mapa',
        'CooperativeGesturesHandler.MobileHelpText': 'Usá dos dedos para mover el mapa',
        'NavigationControl.ZoomIn': 'Acercar',
        'NavigationControl.ZoomOut': 'Alejar',
        'Popup.Close': 'Cerrar',
        'Map.Title': 'Mapa de los locales'
      }
    });
    mapa.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    mapa.addControl(new maplibregl.AttributionControl({ compact: false }), 'bottom-left');

    const marcas = DATOS.locales.map((l) => {
      const pin = crear(`<button type="button" class="pin"><span><img src="img/logo.png" alt=""></span></button>`);
      const tarjeta = new maplibregl.Popup({ offset: 76, maxWidth: '280px', focusAfterOpen: false }).setDOMContent(crear(`
        <div class="tarjeta-mapa"><strong>${esc(l.direccion)}</strong><span>Merlo, San Luis</span>
        <a href="${comoLlegar(l)}">Cómo llegar</a></div>`));
      const marca = new maplibregl.Marker({ element: pin, anchor: 'bottom' }).setLngLat(l.ubicacion).setPopup(tarjeta).addTo(mapa);
      pin.setAttribute('aria-label', 'Local de ' + l.direccion);
      return marca;
    });

    mapa.once('load', () => {
      // También avisa "load" si no pudo traer las calles: ahí se saca y queda la imagen.
      if (!mapa.queryRenderedFeatures().length) { mapa.remove(); return; }
      caja.classList.add('listo');
      botones.forEach((b, i) => {
        b.hidden = false;
        b.addEventListener('click', () => {
          marcas.forEach((m, j) => { if (m.getPopup().isOpen() !== (i === j)) m.togglePopup(); });
          mapa.easeTo({ center: DATOS.locales[i].ubicacion, zoom: 16.5, offset: [0, 70], duration: 900 });
          caja.scrollIntoView({ block: 'center' });
        });
      });
    });
  }

  // Se carga recién cuando la sección está por aparecer.
  const vigia = new IntersectionObserver((e) => {
    if (!e.some((x) => x.isIntersecting)) return;
    vigia.disconnect();
    armarMapa().catch(() => { /* queda la imagen */ });
  }, { rootMargin: '500px' });
  vigia.observe(caja);
}
