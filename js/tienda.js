// Tarjetas de producto, detalle y pedido. Lo usan las tres páginas.
// Los productos y los precios se editan en el panel (o en datos.js sin Supabase).
const CLAVE = 'atodomate-pedido';
const CLAVE_NOTA = 'atodomate-nota';
let pedido = {};
try { pedido = JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch (e) { /* sin guardado */ }

const PRODUCTOS = DATOS.productos.filter((p) => !p.oculto);
const buscar = (id) => PRODUCTOS.find((p) => p.id === id);
const elegidos = () => PRODUCTOS.filter((p) => pedido[p.id] > 0);

function crearFoto({ src, alt }) {
  const img = new Image();
  img.loading = 'lazy';
  img.alt = alt;
  img.src = src;
  return img;
}

// Botón de cada producto: al pedido, o a WhatsApp si es de los que se consultan.
function crearBoton(p, alAgregar) {
  if (p.consulta) {
    const a = crear('<a class="boton">Consultar</a>');
    a.href = linkWhatsapp(p.consulta);
    a.setAttribute('aria-label', 'Consultar por ' + p.nombre);
    return a;
  }
  const b = crear('<button type="button" class="boton">Agregar al pedido</button>');
  b.setAttribute('aria-label', `Agregar ${p.nombre} al pedido`);
  b.addEventListener('click', () => {
    alAgregar?.();
    cambiar(p.id, 1);
    abrirPedido();
  });
  return b;
}

// Tarjetas: <div class="grilla" data-productos="torpedo yuyero"></div>, "todos" o "promo".
function crearTarjeta(p) {
  const el = crear(`
    <article class="producto" data-categoria="${p.categoria}">
      <button type="button" class="abrir" aria-haspopup="dialog" aria-label="Ver ${esc(p.nombre)} en detalle">${enPromo(p) ? '<span class="etiqueta">Promo</span>' : ''}</button>
      <h3>${esc(p.nombre)}</h3>
      <p class="precio">${precioHTML(p)}</p>
      <p class="detalle">${esc(p.detalle)}</p>
    </article>`);
  const abrir = el.querySelector('.abrir');
  abrir.prepend(crearFoto({ src: fotoDe(p).src, alt: '' }));
  abrir.addEventListener('click', () => abrirDetalle(p));
  el.append(crearBoton(p));
  return el;
}

document.querySelectorAll('[data-productos]').forEach((grilla) => {
  const ids = grilla.dataset.productos;
  const lista = ids === 'todos' ? PRODUCTOS : ids === 'promo' ? PRODUCTOS.filter(enPromo) : ids.split(' ').map(buscar).filter(Boolean);
  grilla.append(...lista.map(crearTarjeta));
});

// Promociones del inicio: una parte por cada promo activa con productos a la vista.
// Un producto que está en varias va en la de su precio más bajo.
const seccionPromo = document.getElementById('promo');
if (seccionPromo) {
  const bloques = promosActivas().map((promo) => {
    const lista = PRODUCTOS.filter((p) => promoDe(p)?.promo === promo);
    if (!lista.length) return null;
    const bloque = crear(`<div class="promo-bloque" id="promo-${esc(promo.id)}"><h2>${esc(promo.titulo)}</h2><p class="bajada">${esc(promo.texto)}</p><div class="grilla"></div></div>`);
    bloque.querySelector('.grilla').append(...lista.map(crearTarjeta));
    return bloque;
  }).filter(Boolean);
  seccionPromo.replaceChildren(...bloques);
  seccionPromo.hidden = !bloques.length;
}

// Ventanas: se cierran con la cruz, con Escape o tocando afuera.
function crearVentana(clase, titulo) {
  const el = crear(`<dialog class="${clase}" aria-label="${esc(titulo)}"><button type="button" class="cerrar" aria-label="Cerrar">&times;</button></dialog>`);
  el.querySelector('.cerrar').addEventListener('click', () => el.close());
  // Se mira dónde empezó el toque, para no cerrar al seleccionar texto.
  let afuera = false;
  el.addEventListener('pointerdown', (e) => { afuera = e.target === el; });
  el.addEventListener('click', (e) => { if (afuera && e.target === el) el.close(); });
  document.body.append(el);
  return el;
}

function abrirDetalle(p) {
  const el = crearVentana('ventana', p.nombre);
  const cuerpo = crear(`
    <div class="ventana-cuerpo">
      <div class="ventana-fotos"><div class="ventana-foto"></div></div>
      <div class="ventana-datos">
        <h2>${esc(p.nombre)}</h2>
        <p class="precio">${precioHTML(p)}</p>
        ${enPromo(p) ? `<p class="aviso">${esc(promoDe(p).promo.titulo)}. ${esc(promoDe(p).promo.texto)}</p>` : ''}
        <p>${esc(p.detalle)}</p>
        ${p.categoria === 'mates' ? '<p>Lo grabamos con lo que quieras: nos lo contás en el pedido.</p>' : ''}
      </div>
    </div>`);
  const marco = cuerpo.querySelector('.ventana-foto');
  marco.append(crearFoto(fotoDe(p)));
  if (p.fotos.length > 1) {
    const tira = crear('<div class="miniaturas"></div>');
    p.fotos.forEach((f, i) => {
      const b = crear(`<button type="button" aria-pressed="${i === 0}" aria-label="Foto ${i + 1}: ${esc(f.alt)}"></button>`);
      b.append(crearFoto({ src: f.src, alt: '' }));
      b.addEventListener('click', () => {
        marco.replaceChildren(crearFoto(f));
        [...tira.children].forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      });
      tira.append(b);
    });
    marco.after(tira);
  }
  const datos = cuerpo.querySelector('.ventana-datos');
  datos.append(crearBoton(p, () => el.close()));
  if (!p.consulta) {
    const a = crear('<a>Preguntar por WhatsApp</a>');
    a.href = linkWhatsapp('Hola, quiero consultar por: ' + p.nombre);
    datos.append(a);
  }
  el.append(cuerpo);
  el.addEventListener('close', () => el.remove());
  el.showModal();
}

// Mi pedido: la lista que se manda por WhatsApp. En la página no se cobra nada.
const panel = crearVentana('panel', 'Mi pedido');
panel.append(crear(`
  <div class="panel-cuerpo">
    <h2>Mi pedido</h2>
    <div class="vacio"><p>Todavía está vacío.</p><a class="boton" href="productos.html">Ver productos</a></div>
    <div class="lleno">
      <ul class="lineas"></ul>
      <p class="total" aria-live="polite"></p>
      <label for="nota">¿Qué grabamos y a qué ciudad va?</label>
      <textarea id="nota" rows="3" placeholder="Un nombre, una frase, un logo. Tu ciudad."></textarea>
      <a class="boton" id="enviar">Pedir por WhatsApp</a>
      <p class="chico">Se abre WhatsApp con el pedido ya escrito. Ahí te confirmamos el total y arreglamos el pago y el envío. En la página no se cobra nada.</p>
      <button type="button" class="enlace" id="copiar">Copiar el pedido</button>
    </div>
  </div>`));
const lineas = panel.querySelector('.lineas');
const nota = panel.querySelector('#nota');
const enviar = panel.querySelector('#enviar');
const copiar = panel.querySelector('#copiar');
panel.querySelector('.vacio a').addEventListener('click', () => panel.close());

function abrirPedido() {
  if (!panel.open) panel.showModal();
}
document.querySelectorAll('[data-pedido]').forEach((b) => b.addEventListener('click', abrirPedido));

function crearLinea(p) {
  const el = crear(`
    <li data-id="${p.id}">
      <div><strong>${esc(p.nombre)}</strong><span>${precioHTML(p)}</span>
        <div class="cantidad" role="group" aria-label="Cantidad de ${esc(p.nombre)}">
          <button type="button" aria-label="Sacar uno">&minus;</button><output></output><button type="button" aria-label="Sumar uno">+</button>
        </div>
      </div>
    </li>`);
  el.prepend(crearFoto({ src: fotoDe(p).src, alt: '' }));
  const [menos, mas] = el.querySelectorAll('button');
  menos.addEventListener('click', () => cambiar(p.id, -1));
  mas.addEventListener('click', () => cambiar(p.id, 1));
  return el;
}

function cambiar(id, d) {
  pedido[id] = Math.max(0, (pedido[id] || 0) + d);
  actualizar();
}

function armarMensaje() {
  let t = 'Hola, quiero pedir:\n' + elegidos().map((p) => `${p.nombre}: ${pedido[p.id]}`).join('\n');
  if (nota.value.trim()) t += '\n\n' + nota.value.trim();
  return t;
}

function actualizar() {
  const lista = elegidos();
  // Se reusan las líneas que ya están, así no se pierde el foco al tocar + o -.
  const previas = Object.fromEntries([...lineas.children].map((li) => [li.dataset.id, li]));
  const conFoco = lineas.contains(document.activeElement);
  const nuevas = lista.map((p) => previas[p.id] || crearLinea(p));
  [...lineas.children].forEach((li) => { if (!nuevas.includes(li)) li.remove(); });
  nuevas.forEach((li, i) => { if (lineas.children[i] !== li) lineas.insertBefore(li, lineas.children[i] || null); });
  nuevas.forEach((li) => { li.querySelector('output').textContent = pedido[li.dataset.id]; });
  if (conFoco && !lineas.contains(document.activeElement)) panel.querySelector('.cerrar').focus();

  panel.querySelector('.vacio').hidden = lista.length > 0;
  panel.querySelector('.lleno').hidden = !lista.length;
  const suma = lista.reduce((t, p) => t + (valor(p) || 0) * pedido[p.id], 0);
  const faltan = lista.some((p) => valor(p) == null);
  panel.querySelector('.total').textContent = !suma ? 'El precio te lo pasamos por WhatsApp.'
    : `Total: ${plata.format(suma)}${faltan ? ', más lo que es a consultar' : ''}. El envío va aparte.`;
  enviar.href = linkWhatsapp(armarMensaje());

  const cantidad = lista.reduce((t, p) => t + pedido[p.id], 0);
  document.querySelectorAll('[data-cantidad]').forEach((el) => { el.textContent = cantidad; });
  try { localStorage.setItem(CLAVE, JSON.stringify(pedido)); } catch (e) { /* sin guardado */ }
}
try { nota.value = localStorage.getItem(CLAVE_NOTA) || ''; } catch (e) { /* sin guardado */ }
nota.addEventListener('input', () => {
  actualizar();
  try { localStorage.setItem(CLAVE_NOTA, nota.value); } catch (e) { /* sin guardado */ }
});

let espera;
copiar.addEventListener('click', async () => {
  let aviso = 'Copiado, pegalo en el chat';
  try { await navigator.clipboard.writeText(armarMensaje()); } catch (e) { aviso = 'No se pudo copiar'; }
  copiar.textContent = aviso;
  clearTimeout(espera);
  espera = setTimeout(() => { copiar.textContent = 'Copiar el pedido'; }, 3000);
});
actualizar();

// Tienda: productos.html#termos filtra y productos.html#torpedo abre ese producto.
const filtros = document.getElementById('filtros');
if (filtros) {
  const links = [...filtros.querySelectorAll('a')];
  const filtrar = () => {
    const pedidoEnLink = location.hash.slice(1);
    const p = buscar(pedidoEnLink);
    const esFiltro = links.some((a) => a.hash === '#' + pedidoEnLink);
    const categoria = esFiltro ? pedidoEnLink : 'todos';
    links.forEach((a) => {
      if (a.hash === '#' + categoria) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
    document.querySelectorAll('.producto').forEach((el) => { el.hidden = categoria !== 'todos' && el.dataset.categoria !== categoria; });
    if (p && !esFiltro) abrirDetalle(p);
  };
  addEventListener('hashchange', filtrar);
  filtrar();
}
