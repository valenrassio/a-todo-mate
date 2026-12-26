// Funciones que usan todas las páginas. Trae los datos y después carga los scripts de la página:
// <script src="js/comun.js" data-siguen="contenido tienda aparecer"></script>

// Sin Supabase (js/config.js vacío), el panel es una muestra: lo que se cambia queda en este navegador.
const CLAVE_ADMIN = 'atodomate-admin';
const CONECTADO = Boolean(SUPABASE.url && SUPABASE.clave);
// desde: 'supabase', 'navegador' (muestra del panel) o 'archivo' (datos.js, también si Supabase no contestó).
const SITIO = { desde: 'archivo', actualizado: null };

const plata = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function crear(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

function promoActiva({ activa, hasta } = DATOS.promo) {
  const h = new Date();
  const hoy = [h.getFullYear(), h.getMonth() + 1, h.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  return activa && (!hasta || hoy <= hasta);
}
const enPromo = (p) => promoActiva() && DATOS.promo.productos.includes(p.id);
const valor = (p) => (enPromo(p) && p.precioPromo != null ? p.precioPromo : p.precio);
const precio = (p) => (valor(p) == null ? 'Consultar precio' : plata.format(valor(p)));
const fotoDe = (p) => p.fotos[0] || { src: 'img/logo.png', alt: '' };

function linkWhatsapp(mensaje) {
  const base = 'https://wa.me/' + DATOS.whatsapp;
  return mensaje ? base + '?text=' + encodeURIComponent(mensaje) : base;
}
// Saca el código de un link de YouTube (watch, youtu.be, shorts o embed). Si no es de YouTube, null.
function idYoutube(link) {
  const m = String(link || '').match(/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}
const linkMapa =(l) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(l.direccion + ', Merlo, San Luis');

async function cargarDatos() {
  if (!CONECTADO) {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE_ADMIN));
      if (guardado) { Object.assign(DATOS, guardado); SITIO.desde = 'navegador'; }
    } catch (e) { /* sin cambios guardados */ }
    return;
  }
  try {
    const r = await fetch(`${SUPABASE.url}/rest/v1/sitio?id=eq.principal&select=datos,actualizado`, {
      headers: { apikey: SUPABASE.clave },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) throw new Error(r.status);
    const [fila] = await r.json();
    if (fila) {
      Object.assign(DATOS, fila.datos);
      SITIO.desde = 'supabase';
      SITIO.actualizado = fila.actualizado;
    } else {
      SITIO.desde = 'vacio'; // conectado, pero todavía no se guardó nada: el panel lo crea
    }
  } catch (e) { /* queda datos.js */ }
}

// Menú: Inicio, las categorías, Grabados, Cómo curar, Ver todo y Sucursales.
// En el celular se ven la primera categoría y Grabados; el resto va en "Más".
function armarMenu() {
  const menu = document.querySelector('.menu');
  if (!menu) return;
  const actual = menu.querySelector('[aria-current]')?.getAttribute('href');
  const link = (href, texto, extra) => {
    const a = crear(`<a href="${esc(href)}">${esc(texto)}</a>`);
    if (extra) a.className = 'extra';
    if (href === actual) a.setAttribute('aria-current', 'page');
    return a;
  };
  menu.replaceChildren(
    link('index.html', 'Inicio', true),
    ...DATOS.categorias.map((c, i) => link('productos.html#' + c.id, c.nombre, i > 0)),
    link('grabados.html', 'Grabados'),
    link('curado.html', 'Cómo curar', true),
    link('productos.html', 'Ver todo', true),
    link('index.html#locales', 'Sucursales', true)
  );

  const mas = crear('<button type="button" class="mas" aria-expanded="false" aria-controls="menu-mas">Más</button>');
  const lista = crear('<div class="menu-mas" id="menu-mas" hidden></div>');
  menu.querySelectorAll('.extra').forEach((a) => {
    const copia = a.cloneNode(true);
    copia.removeAttribute('class');
    lista.append(copia);
  });
  menu.append(mas, lista);
  const abrir = (si) => { mas.setAttribute('aria-expanded', si); lista.hidden = !si; };
  mas.addEventListener('click', () => abrir(lista.hidden));
  lista.addEventListener('click', (e) => { if (e.target.closest('a')) abrir(false); });
  document.addEventListener('click', (e) => { if (!menu.contains(e.target)) abrir(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !lista.hidden) { abrir(false); mas.focus(); } });
}

function aplicarDatos() {
  // Cualquier <a data-whatsapp> abre el chat del local, con el mensaje que tenga puesto.
  document.querySelectorAll('a[data-whatsapp]').forEach((a) => { a.href = linkWhatsapp(a.dataset.whatsapp); });
  document.querySelectorAll('[data-aviso]').forEach((el) => { el.textContent = DATOS.aviso; });
  document.querySelectorAll('[data-numero]').forEach((el) => { el.textContent = DATOS.whatsapp.replace(/^549(\d{4})(\d{6})$/, '$1 $2'); });
  document.querySelectorAll('[data-sucursales]').forEach((el) => {
    el.querySelectorAll('a').forEach((a) => a.remove());
    el.querySelector('h2').after(...DATOS.locales.map((l) => {
      const a = crear(`<a>${esc(l.direccion)}</a>`);
      a.href = linkMapa(l);
      return a;
    }));
  });
  armarMenu();
}

// Los scripts de la página van recién con los datos, en el orden de data-siguen.
{
  const siguen = document.currentScript.dataset.siguen?.split(' ') || [];
  cargarDatos().then(() => {
    aplicarDatos();
    siguen.forEach((nombre) => {
      const s = document.createElement('script');
      s.src = `js/${nombre}.js`;
      s.async = false;
      document.body.append(s);
    });
  });
}
