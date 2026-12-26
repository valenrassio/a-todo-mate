// Panel de administrador. Con Supabase (js/config.js) se entra con mail y clave, y lo que se guarda
// lo ve todo el mundo. Sin Supabase es una muestra: guarda solo en este navegador.
// Toda la página es un solo objeto (DATOS), guardado en la fila "principal" de la tabla sitio.
const $ = (id) => document.getElementById(id);
const aNumero = (t) => { const n = String(t).replace(/\D/g, ''); return n ? Number(n) : null; };
const miles = (n) => (n == null ? '' : n.toLocaleString('es-AR'));
const copia = (x) => JSON.parse(JSON.stringify(x));

let ocultar;
function avisar(texto) {
  $('mensaje').textContent = texto;
  clearTimeout(ocultar);
  ocultar = setTimeout(() => { $('mensaje').textContent = ''; }, 4000);
}

/* ---------- Supabase: sesión, datos y archivos, sin librerías ---------- */

const CLAVE_SESION = 'atodomate-sesion';
let sesion = null;
try { sesion = JSON.parse(localStorage.getItem(CLAVE_SESION)); } catch (e) { /* sin sesión */ }

function guardarSesion(s) {
  sesion = s && { access_token: s.access_token, refresh_token: s.refresh_token, vence: Date.now() + Number(s.expires_in || 3600) * 1000 };
  try {
    if (sesion) localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
    else localStorage.removeItem(CLAVE_SESION);
  } catch (e) { /* sin guardado */ }
}

async function pedir(ruta, { conSesion = true, ...opciones } = {}) {
  const headers = { apikey: SUPABASE.clave, ...opciones.headers };
  if (conSesion) headers.Authorization = 'Bearer ' + await token();
  const r = await fetch(SUPABASE.url + ruta, { ...opciones, headers });
  const cuerpo = (r.headers.get('content-type') || '').includes('json') ? await r.json() : null;
  if (!r.ok) {
    const e = new Error(cuerpo?.msg || cuerpo?.message || cuerpo?.error_description || 'Error ' + r.status);
    e.status = r.status;
    e.codigo = cuerpo?.error_code || cuerpo?.code || cuerpo?.error;
    throw e;
  }
  return cuerpo;
}
const json = (metodo, datos, extra = {}) => ({ method: metodo, headers: { 'Content-Type': 'application/json', ...extra }, body: JSON.stringify(datos) });

// La sesión dura una hora: se renueva sola un minuto antes. Una sola renovación a la vez.
let renovando = null;
async function token() {
  if (!sesion) throw new Error('Sin sesión');
  if (Date.now() > sesion.vence - 60000) {
    renovando ||= pedir('/auth/v1/token?grant_type=refresh_token', { conSesion: false, ...json('POST', { refresh_token: sesion.refresh_token }) })
      .then(guardarSesion)
      .catch((e) => { guardarSesion(null); entrar('Se cerró la sesión. Entrá de nuevo.'); throw e; })
      .finally(() => { renovando = null; });
    await renovando;
  }
  return sesion.access_token;
}

// Guarda la página entera. Si alguien guardó desde otro lado mientras tanto, no pisa sus cambios.
async function guardarEnSupabase(datos) {
  const filas = SITIO.actualizado
    ? await pedir(`/rest/v1/sitio?id=eq.principal&actualizado=eq.${encodeURIComponent(SITIO.actualizado)}`, json('PATCH', { datos }, { Prefer: 'return=representation' }))
    : await pedir('/rest/v1/sitio', json('POST', { id: 'principal', datos }, { Prefer: 'return=representation' })).catch((e) => { if (e.status === 409) return []; throw e; });
  if (!filas.length) { const e = new Error('Cambió desde otro lado'); e.conflicto = true; throw e; }
  SITIO.actualizado = filas[0].actualizado;
}

// Achica la foto antes de subirla, para que la página cargue rápido.
async function achicar(archivo, lado) {
  const img = await createImageBitmap(archivo);
  const escala = Math.min(1, lado / Math.max(img.width, img.height));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(img.width * escala);
  lienzo.height = Math.round(img.height * escala);
  lienzo.getContext('2d').drawImage(img, 0, 0, lienzo.width, lienzo.height);
  return lienzo;
}
const nombreArchivo = (carpeta, ext) => `${carpeta}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

async function subirFoto(archivo, carpeta) {
  if (!CONECTADO) return (await achicar(archivo, 1000)).toDataURL('image/jpeg', 0.8);
  const lienzo = await achicar(archivo, 1600);
  const blob = await new Promise((listo) => lienzo.toBlob(listo, 'image/jpeg', 0.82));
  const ruta = nombreArchivo(carpeta, 'jpg');
  await pedir('/storage/v1/object/fotos/' + ruta, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
  return `${SUPABASE.url}/storage/v1/object/public/fotos/${ruta}`;
}

const MAX_VIDEO = 50; // MB, el tope de Supabase gratis por archivo
async function subirVideo(archivo) {
  if (!CONECTADO) throw new Error('En la muestra no se pueden subir videos. Pegá un link de YouTube.');
  if (archivo.size > MAX_VIDEO * 1024 * 1024) throw new Error(`El video pesa ${Math.round(archivo.size / 1048576)} MB y el máximo es ${MAX_VIDEO} MB. Subilo a YouTube y pegá el link, o mandá uno más corto.`);
  const ext = (archivo.name.split('.').pop() || 'mp4').toLowerCase();
  const ruta = nombreArchivo('videos', ext);
  await pedir('/storage/v1/object/fotos/' + ruta, { method: 'POST', headers: { 'Content-Type': archivo.type || 'video/mp4' }, body: archivo });
  return `${SUPABASE.url}/storage/v1/object/public/fotos/${ruta}`;
}

/* ---------- Guardar ---------- */

// Aplica un cambio y lo guarda. Si no se puede, lo deshace. Los guardados van de a uno.
let cola = Promise.resolve();
function guardar(cambio, texto = 'Guardado') {
  const tarea = cola.then(async () => {
    const antes = JSON.stringify(DATOS);
    cambio();
    try {
      if (CONECTADO) await guardarEnSupabase(copia(DATOS));
      else localStorage.setItem(CLAVE_ADMIN, JSON.stringify(DATOS));
    } catch (e) {
      Object.assign(DATOS, JSON.parse(antes));
      dibujar();
      avisar(e.conflicto ? 'Alguien guardó cambios desde otro lado. Recargá el panel para ver lo último y volvé a hacer el cambio.'
        : !CONECTADO ? 'No se guardó: las fotos ocupan demasiado para esta muestra'
          : e.status === 401 || e.status === 403 ? 'No se guardó: entrá de nuevo al panel.'
            : 'No se guardó. Revisá la conexión y probá de nuevo.');
      return false;
    }
    dibujar();
    avisar(texto);
    return true;
  });
  cola = tarea.catch(() => false);
  return tarea;
}

/* ---------- Entrar ---------- */

function mostrar(id) {
  $('cargando').hidden = true;
  document.querySelectorAll('main > section').forEach((s) => { s.hidden = s.id !== id; });
}

function entrar(aviso = '') {
  $('secciones').hidden = true;
  $('salir').hidden = true;
  mostrar('s-entrar');
  $('entrar-aviso').textContent = aviso;
  ['form-entrar', 'form-recuperar', 'form-clave'].forEach((f) => { $(f).hidden = f !== 'form-entrar'; });
}

async function abrirPanel() {
  if (CONECTADO) {
    if (SITIO.desde === 'archivo') {
      entrar('No se pudieron leer los datos de la página. Revisá la conexión y recargá.');
      $('form-entrar').hidden = true;
      return;
    }
    try {
      const yo = await pedir('/rest/v1/admins?select=user_id');
      if (!yo.length) { guardarSesion(null); entrar('Esta cuenta no tiene permiso para el panel.'); return; }
    } catch (e) {
      if (e.status === 401 || e.status === 403 || e.message === 'Sin sesión') { guardarSesion(null); entrar(); }
      else entrar('No hay conexión con el panel. Revisá internet y recargá.');
      return;
    }
    $('salir').hidden = false;
  }
  $('secciones').hidden = false;
  dibujar();
  mostrarSeccion();
}

$('form-entrar').addEventListener('submit', async (e) => {
  e.preventDefault();
  const boton = e.submitter;
  boton.disabled = true;
  try {
    guardarSesion(await pedir('/auth/v1/token?grant_type=password', { conSesion: false, ...json('POST', { email: $('e-mail').value.trim(), password: $('e-clave').value }) }));
    $('e-clave').value = '';
    await abrirPanel();
  } catch (err) {
    $('entrar-aviso').textContent = err.status === 400 ? 'El mail o la clave no son correctos.' : 'No hay conexión. Probá de nuevo.';
  }
  boton.disabled = false;
});

$('olvide').addEventListener('click', () => {
  $('form-entrar').hidden = true;
  $('form-recuperar').hidden = false;
  $('r-mail').value = $('e-mail').value;
  $('entrar-aviso').textContent = '';
  $('r-mail').focus();
});
$('volver-entrar').addEventListener('click', () => entrar());

$('form-recuperar').addEventListener('submit', async (e) => {
  e.preventDefault();
  const volver = location.href.split('#')[0];
  try {
    await pedir('/auth/v1/recover?redirect_to=' + encodeURIComponent(volver), { conSesion: false, ...json('POST', { email: $('r-mail').value.trim() }) });
    $('entrar-aviso').textContent = 'Listo. Si ese mail tiene cuenta, te llega un link en unos minutos. Mirá también en spam.';
  } catch (err) {
    $('entrar-aviso').textContent = err.status === 429 ? 'Ya pediste varios mails. Esperá un rato y probá de nuevo.' : 'No se pudo mandar el mail. Probá de nuevo.';
  }
});

$('form-clave').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await pedir('/auth/v1/user', json('PUT', { password: $('c-nueva').value }));
    $('c-nueva').value = '';
    avisar('Clave guardada');
    await abrirPanel();
  } catch (err) {
    $('entrar-aviso').textContent = err.codigo === 'weak_password' ? 'Esa clave es muy fácil. Probá con una más larga.'
      : err.codigo === 'same_password' ? 'Es la misma clave que tenías. Elegí otra.' : 'No se pudo guardar la clave. Pedí otro link.';
  }
});

$('salir').addEventListener('click', async () => {
  try { await pedir('/auth/v1/logout', { method: 'POST' }); } catch (e) { /* igual se borra */ }
  guardarSesion(null);
  entrar();
});

// Los links de los mails (invitación y clave nueva) vuelven con la sesión en la dirección.
function leerLinkDelMail() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (!h.has('access_token') && !h.has('error_description')) return null;
  history.replaceState(null, '', location.pathname);
  if (h.has('error_description')) return { error: 'El link ya venció o ya se usó. Pedí uno nuevo con "Me olvidé la clave".' };
  guardarSesion({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_in: h.get('expires_in') });
  return { tipo: h.get('type') };
}

/* ---------- Secciones ---------- */

const links = [...$('secciones').children];
function mostrarSeccion() {
  if ($('secciones').hidden) return;
  const actual = links.find((a) => a.hash === location.hash) || links[0];
  if (actual.hash === '#promocion' && !$('celular').src) $('celular').src = 'index.html#vista-panel';
  mostrar('s-' + actual.hash.slice(1));
  links.forEach((a) => {
    if (a === actual) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}
addEventListener('hashchange', () => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); mostrarSeccion(); });

// Botones que borran: el primer toque pregunta, el segundo lo hace.
function conConfirmacion(boton, pregunta, accion) {
  const texto = boton.textContent;
  const volver = () => { boton.textContent = texto; delete boton.dataset.seguro; };
  boton.addEventListener('click', () => {
    if (!boton.dataset.seguro) { boton.dataset.seguro = 1; boton.textContent = pregunta; return; }
    volver();
    accion();
  });
  boton.addEventListener('blur', volver);
}

const mover = (lista, i, d) => { const j = i + d; if (j < 0 || j >= lista.length) return; [lista[i], lista[j]] = [lista[j], lista[i]]; };

// Fila de las listas: foto, nombre, flechas de orden y Editar.
function crearFila({ img, titulo, sub = '', apagado = false, lista, i, alEditar, extra }) {
  const li = crear(`
    <li class="${apagado ? 'oculto' : ''}">
      ${img ? `<img src="${esc(img)}" alt="">` : '<span class="sin-foto" aria-hidden="true">Aa</span>'}
      <div class="que"><strong>${esc(titulo)}</strong><span>${esc(sub)}</span></div>
      <div class="orden">
        <button type="button" aria-label="Subir ${esc(titulo)}" ${i === 0 ? 'disabled' : ''}>&uarr;</button>
        <button type="button" aria-label="Bajar ${esc(titulo)}" ${i === lista.length - 1 ? 'disabled' : ''}>&darr;</button>
      </div>
      <button type="button" class="boton linea editar" aria-label="Editar ${esc(titulo)}">Editar</button>
    </li>`);
  const [subir, bajar] = li.querySelectorAll('.orden button');
  subir.addEventListener('click', () => guardar(() => mover(lista, i, -1), 'Orden guardado'));
  bajar.addEventListener('click', () => guardar(() => mover(lista, i, 1), 'Orden guardado'));
  li.querySelector('.editar').addEventListener('click', alEditar);
  if (extra) li.querySelector('.orden').before(...extra);
  return li;
}

function dibujar() {
  dibujarProductos();
  dibujarCategorias();
  dibujarPromo();
  dibujarGrabados();
  dibujarCurado();
  dibujarDatos();
}

/* ---------- Productos ---------- */

const nombreCategoria = (id) => DATOS.categorias.find((c) => c.id === id)?.nombre || 'Sin categoría';

function dibujarProductos() {
  $('lista').replaceChildren(...DATOS.productos.map((p, i) => {
    const nombre = esc(p.nombre);
    const precioCampo = crear(`<label class="precio"><span>Precio</span><input inputmode="numeric" value="${miles(p.precio)}" placeholder="Consultar" aria-label="Precio de ${nombre}"></label>`);
    const visible = crear(`<label class="tilde"><input type="checkbox" ${p.oculto ? '' : 'checked'} aria-label="Mostrar ${nombre} en la página"> Se ve</label>`);
    const campo = precioCampo.querySelector('input');
    const tilde = visible.querySelector('input');
    campo.addEventListener('change', () => guardar(() => { p.precio = aNumero(campo.value); }, `Precio de ${p.nombre} guardado`));
    tilde.addEventListener('change', () => guardar(() => { p.oculto = !tilde.checked; }, tilde.checked ? `${p.nombre} se ve en la página` : `${p.nombre} ya no se ve en la página`));
    return crearFila({
      img: p.fotos[0]?.src || 'img/logo.png', titulo: p.nombre,
      sub: nombreCategoria(p.categoria) + (enPromo(p) ? `. En promo a ${precio(p)}` : ''),
      apagado: p.oculto, lista: DATOS.productos, i, alEditar: () => editar(p), extra: [precioCampo, visible]
    });
  }));
  $('p-categoria').replaceChildren(...DATOS.categorias.map((c) => crear(`<option value="${esc(c.id)}">${esc(c.nombre)}</option>`)));
}

let actual = null; // null: es uno nuevo
let fotos = [];
let subiendo = 0;

function editar(p) {
  actual = p;
  fotos = p ? [...p.fotos] : [];
  $('editor-titulo').textContent = p ? 'Editar producto' : 'Agregar producto';
  $('p-nombre').value = p?.nombre || '';
  $('p-detalle').value = p?.detalle || '';
  $('p-categoria').value = p?.categoria || DATOS.categorias[0]?.id;
  $('p-precio').value = miles(p?.precio);
  $('p-error').textContent = '';
  $('borrar').hidden = !p;
  dibujarFotos();
  $('editor').showModal();
}

function dibujarFotos() {
  $('p-fotos').replaceChildren(...fotos.map((f, i) => {
    const li = crear(`<li><img src="${esc(f.src)}" alt="${esc(f.alt)}">${i ? '<button type="button">Poner primera</button>' : '<span>Principal</span>'}<button type="button">Quitar</button></li>`);
    const botones = li.querySelectorAll('button');
    if (i) botones[0].addEventListener('click', () => { fotos.unshift(...fotos.splice(i, 1)); dibujarFotos(); });
    botones[botones.length - 1].addEventListener('click', () => { fotos.splice(i, 1); dibujarFotos(); });
    return li;
  }));
  if (subiendo) $('p-fotos').append(crear(`<li class="subiendo">Subiendo ${subiendo} ${subiendo === 1 ? 'foto' : 'fotos'}…</li>`));
}

$('p-archivo').addEventListener('change', async (e) => {
  const archivos = [...e.target.files];
  e.target.value = '';
  $('p-error').textContent = '';
  subiendo += archivos.length;
  dibujarFotos();
  await Promise.all(archivos.map(async (a) => {
    try { fotos.push({ src: await subirFoto(a, 'productos'), alt: '' }); } catch (err) { $('p-error').textContent = `No se pudo subir ${a.name}. Probá con una foto JPG o PNG.`; }
    subiendo -= 1;
    dibujarFotos();
  }));
});

$('form-producto').addEventListener('submit', async (e) => {
  e.preventDefault();
  const nombre = $('p-nombre').value.trim();
  if (subiendo) { $('p-error').textContent = 'Esperá a que terminen de subir las fotos.'; return; }
  if (!nombre) { $('p-error').textContent = 'Falta el nombre.'; return; }
  if (!fotos.length) { $('p-error').textContent = 'Subí al menos una foto.'; return; }
  const cambios = {
    nombre,
    detalle: $('p-detalle').value.trim(),
    categoria: $('p-categoria').value,
    precio: aNumero($('p-precio').value),
    fotos: fotos.map((f) => ({ src: f.src, alt: f.alt || nombre }))
  };
  const p = actual;
  const listo = await guardar(() => {
    if (p) Object.assign(DATOS.productos.find((x) => x.id === p.id) || p, cambios);
    else DATOS.productos.push({ id: 'p' + Date.now(), ...cambios });
  }, `${nombre} guardado`);
  if (listo) $('editor').close();
  else $('p-error').textContent = 'No se guardó. Probá de nuevo.';
});
$('nuevo').addEventListener('click', () => editar(null));
conConfirmacion($('borrar'), 'Tocá de nuevo para borrarlo', () => {
  const { id, nombre } = actual;
  guardar(() => {
    DATOS.productos = DATOS.productos.filter((p) => p.id !== id);
    DATOS.promos.forEach((pr) => { pr.productos = pr.productos.filter((x) => x.id !== id); });
  }, `${nombre} borrado`);
  $('editor').close();
});
document.querySelectorAll('[data-cerrar]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));

/* ---------- Editor de categorías, grabados y bloques ---------- */

// campos: [{ clave, etiqueta, valor, largo (textarea), requerido, max }]
// tipoMedio: 'foto' o 'video' (opcional); valorMedio: { src } o { src, youtube }.
let item = null;
function editarItem(opciones) {
  item = { ...opciones, medio: opciones.tipoMedio ? { ...opciones.valorMedio } : null };
  $('item-titulo').textContent = opciones.titulo;
  $('item-error').textContent = '';
  $('item-campos').replaceChildren(...opciones.campos.flatMap((c, i) => {
    const id = 'item-' + i;
    const campo = c.largo ? crear(`<textarea id="${id}" rows="${c.largo}"></textarea>`) : crear(`<input id="${id}">`);
    campo.value = c.valor || '';
    if (c.max) campo.maxLength = c.max;
    campo.required = Boolean(c.requerido);
    const nodos = [crear(`<label for="${id}">${esc(c.etiqueta)}</label>`), campo];
    if (c.ayuda) nodos.push(crear(`<p class="ayuda">${esc(c.ayuda)}</p>`));
    return nodos;
  }));
  dibujarMedio();
  $('item-borrar').hidden = !opciones.alBorrar;
  $('editor-item').showModal();
}

function dibujarMedio() {
  const caja = $('item-medio');
  if (!item.tipoMedio) { caja.replaceChildren(); return; }
  const m = item.medio;
  const vista = item.subiendo ? '<p class="subiendo">Subiendo…</p>'
    : item.tipoMedio === 'foto' ? (m.src ? `<img class="vista-medio" src="${esc(m.src)}" alt="">` : '<p class="ayuda">Todavía sin foto.</p>')
      : m.src ? `<video class="vista-medio" src="${esc(m.src)}" controls playsinline preload="metadata"></video>` : '';
  if (item.tipoMedio === 'foto') {
    caja.replaceChildren(crear('<span class="rotulo">Foto</span>'), crear(`<div>${vista}</div>`),
      crear(`<label class="boton linea subir">${m.src ? 'Cambiar foto' : 'Elegir foto'}<input type="file" accept="image/*"></label>`));
  } else {
    caja.replaceChildren(crear('<span class="rotulo">Video</span>'), crear(`<div>${vista}</div>`),
      crear(`<label class="boton linea subir">${m.src ? 'Cambiar video' : 'Subir video'}<input type="file" accept="video/*"></label>`),
      crear(`<p class="ayuda">Hasta ${MAX_VIDEO} MB, que es más o menos un minuto filmado con el celular. Si es más largo, subilo a YouTube y pegá el link acá abajo.</p>`),
      crear('<label for="item-youtube">Link de YouTube</label>'),
      crear('<input id="item-youtube" inputmode="url" placeholder="https://youtu.be/...">'));
    $('item-youtube').value = m.youtube || '';
    if (m.src) {
      const quitar = crear('<button type="button" class="enlace">Quitar el video subido</button>');
      quitar.addEventListener('click', () => { item.medio.src = ''; dibujarMedio(); });
      caja.querySelector('.subir').after(quitar);
    }
  }
  caja.querySelector('input[type="file"]').addEventListener('change', async (e) => {
    const [archivo] = e.target.files;
    if (!archivo) return;
    const youtube = $('item-youtube')?.value;
    item.subiendo = true;
    $('item-error').textContent = '';
    dibujarMedio();
    try {
      item.medio.src = item.tipoMedio === 'foto' ? await subirFoto(archivo, item.carpeta) : await subirVideo(archivo);
    } catch (err) {
      $('item-error').textContent = err.message.startsWith('El video') || err.message.startsWith('En la muestra') ? err.message : 'No se pudo subir. Probá de nuevo.';
    }
    item.subiendo = false;
    dibujarMedio();
    if (youtube != null && $('item-youtube')) $('item-youtube').value = youtube;
  });
}

$('form-item').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (item.subiendo) { $('item-error').textContent = 'Esperá a que termine de subir.'; return; }
  const valores = Object.fromEntries(item.campos.map((c, i) => [c.clave, $('item-' + i).value.trim()]));
  if (item.tipoMedio === 'video') {
    const link = $('item-youtube').value.trim();
    if (link && !idYoutube(link)) { $('item-error').textContent = 'Ese link no es de un video de YouTube.'; return; }
    item.medio.youtube = link;
    if (!link && !item.medio.src) { $('item-error').textContent = 'Subí un video o pegá un link de YouTube.'; return; }
  }
  if (item.tipoMedio === 'foto' && !item.medio.src) { $('item-error').textContent = 'Elegí una foto.'; return; }
  const error = item.validar?.(valores);
  if (error) { $('item-error').textContent = error; return; }
  if (await guardar(() => item.alGuardar(valores, item.medio), item.listo || 'Guardado')) $('editor-item').close();
});
conConfirmacion($('item-borrar'), 'Tocá de nuevo para borrar', () => {
  guardar(item.alBorrar, 'Borrado');
  $('editor-item').close();
});

/* ---------- Categorías ---------- */

const aId = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'categoria';

function editarCategoria(c) {
  editarItem({
    titulo: c ? 'Editar categoría' : 'Agregar categoría',
    campos: [
      { clave: 'nombre', etiqueta: 'Nombre', valor: c?.nombre, requerido: true, max: 24 },
      { clave: 'texto', etiqueta: 'Texto corto de la foto del inicio', valor: c?.texto, max: 50 }
    ],
    tipoMedio: 'foto', carpeta: 'categorias', valorMedio: { src: c?.foto || '' },
    listo: 'Categoría guardada',
    alGuardar: ({ nombre, texto }, medio) => {
      if (c) { Object.assign(DATOS.categorias.find((x) => x.id === c.id), { nombre, texto, foto: medio.src }); return; }
      let id = aId(nombre);
      while (DATOS.categorias.some((x) => x.id === id) || DATOS.productos.some((p) => p.id === id)) id += '-2';
      DATOS.categorias.push({ id, nombre, texto, foto: medio.src });
    },
    alBorrar: c && (() => { DATOS.categorias = DATOS.categorias.filter((x) => x.id !== c.id); })
  });
  // No se borra una categoría con productos: quedarían sin filtro.
  const cuantos = c ? DATOS.productos.filter((p) => p.categoria === c.id).length : 0;
  if (cuantos) {
    $('item-borrar').hidden = true;
    $('item-campos').append(crear(`<p class="ayuda">Para borrarla, primero pasá a otra categoría ${cuantos === 1 ? 'el producto que tiene' : `los ${cuantos} productos que tiene`}.</p>`));
  }
}

function dibujarCategorias() {
  $('lista-categorias').replaceChildren(...DATOS.categorias.map((c, i) => {
    const cuantos = DATOS.productos.filter((p) => p.categoria === c.id).length;
    return crearFila({ img: c.foto, titulo: c.nombre, sub: `${cuantos} ${cuantos === 1 ? 'producto' : 'productos'}. ${c.texto || ''}`, lista: DATOS.categorias, i, alEditar: () => editarCategoria(c) });
  }));
}
$('nueva-categoria').addEventListener('click', () => editarCategoria(null));

/* ---------- Grabados ---------- */

function editarGrabado(g) {
  editarItem({
    titulo: g ? 'Editar foto' : 'Agregar foto',
    campos: [{ clave: 'texto', etiqueta: 'Frase de abajo de la foto', valor: g?.texto, requerido: true, max: 60 }],
    tipoMedio: 'foto', carpeta: 'grabados', valorMedio: { src: g?.src || '' },
    listo: 'Foto guardada',
    alGuardar: ({ texto }, medio) => {
      const nuevo = { src: medio.src, alt: texto, texto };
      const i = DATOS.grabados.indexOf(g);
      if (!g) DATOS.grabados.push(nuevo);
      else if (i >= 0) DATOS.grabados[i] = { ...g, ...nuevo, alt: medio.src === g.src ? g.alt : texto };
    },
    alBorrar: g && (() => { DATOS.grabados = DATOS.grabados.filter((x) => x !== g); })
  });
}

function dibujarGrabados() {
  $('lista-grabados').replaceChildren(...DATOS.grabados.map((g, i) => crearFila({ img: g.src, titulo: g.texto, lista: DATOS.grabados, i, alEditar: () => editarGrabado(g) })));
}
$('nuevo-grabado').addEventListener('click', () => editarGrabado(null));

/* ---------- Cómo curar ---------- */

const NOMBRE_BLOQUE = { texto: 'texto', foto: 'foto', video: 'video' };
function editarBloque(b, tipo = b.tipo) {
  const lista = () => DATOS.curado.bloques;
  const campos = tipo === 'texto'
    ? [{ clave: 'titulo', etiqueta: 'Título (opcional)', valor: b?.titulo, max: 60 }, { clave: 'texto', etiqueta: 'Texto', valor: b?.texto, largo: 7, requerido: true, ayuda: 'Para empezar otro párrafo, dejá un renglón vacío.' }]
    : [{ clave: 'texto', etiqueta: tipo === 'foto' ? 'Frase de abajo de la foto (opcional)' : 'Frase de abajo del video (opcional)', valor: b?.texto, max: 120 }];
  editarItem({
    titulo: (b ? 'Editar ' : 'Agregar ') + NOMBRE_BLOQUE[tipo],
    campos,
    tipoMedio: tipo === 'texto' ? null : tipo, carpeta: 'curado',
    valorMedio: { src: b?.src || '', youtube: b?.youtube || '' },
    listo: 'Guardado',
    alGuardar: (valores, medio) => {
      const nuevo = { tipo, ...valores };
      if (tipo === 'foto') Object.assign(nuevo, { src: medio.src, alt: valores.texto || 'Foto de cómo curar el mate' });
      if (tipo === 'video') Object.assign(nuevo, { src: medio.src || '', youtube: medio.youtube || '' });
      const i = lista().indexOf(b);
      if (!b) lista().push(nuevo);
      else if (i >= 0) lista()[i] = nuevo;
    },
    alBorrar: b && (() => { DATOS.curado.bloques = lista().filter((x) => x !== b); })
  });
}

function dibujarCurado() {
  $('curado-titulo').value = DATOS.curado.titulo;
  $('curado-bajada').value = DATOS.curado.bajada;
  const { bloques } = DATOS.curado;
  $('lista-bloques').replaceChildren(...bloques.map((b, i) => {
    const yt = idYoutube(b.youtube);
    const img = b.tipo === 'foto' ? b.src : yt ? `https://i.ytimg.com/vi/${yt}/mqdefault.jpg` : null;
    const titulo = b.tipo === 'texto' ? (b.titulo || b.texto.slice(0, 60)) : (b.texto || (b.tipo === 'foto' ? 'Foto' : 'Video'));
    const sub = b.tipo === 'texto' ? 'Texto' : b.tipo === 'foto' ? 'Foto' : yt ? 'Video de YouTube' : 'Video subido';
    return crearFila({ img, titulo, sub, lista: bloques, i, alEditar: () => editarBloque(b) });
  }));
  if (!bloques.length) $('lista-bloques').append(crear('<li class="vacia">Todavía no hay nada. La página muestra solo el título.</li>'));
}
document.querySelectorAll('[data-bloque]').forEach((b) => b.addEventListener('click', () => editarBloque(null, b.dataset.bloque)));
$('form-curado').addEventListener('submit', (e) => {
  e.preventDefault();
  guardar(() => { DATOS.curado.titulo = $('curado-titulo').value.trim(); DATOS.curado.bajada = $('curado-bajada').value.trim(); }, 'Título guardado');
});

/* ---------- Promociones ---------- */

let promoActual = null; // la que se está editando; null: una nueva
const editandoPromo = () => !$('editor-promo').hidden;

function estadoDe(promo) {
  if (promoActiva(promo)) return 'Activa';
  return promo.activa ? 'Vencida' : 'Apagada';
}
const fecha = (iso) => iso.split('-').reverse().join('/');

function dibujarPromo() {
  const popup = DATOS.popup || { activo: true, segundos: 3 };
  $('popup-activo').checked = popup.activo !== false;
  $('popup-segundos').value = popup.segundos ?? 3;

  $('lista-promos').replaceChildren(...DATOS.promos.map((promo, i) => {
    const primero = DATOS.productos.find((p) => p.id === promo.productos[0]?.id);
    const n = promo.productos.length;
    return crearFila({
      img: primero?.fotos[0]?.src || 'img/logo.png', titulo: promo.titulo || 'Sin título',
      sub: `${estadoDe(promo)}${promo.hasta ? `, hasta el ${fecha(promo.hasta)}` : ''}. ${n} ${n === 1 ? 'producto' : 'productos'}`,
      apagado: !promoActiva(promo), lista: DATOS.promos, i, alEditar: () => editarPromo(promo)
    });
  }));
  if (!DATOS.promos.length) $('lista-promos').append(crear('<li class="vacia">Todavía no hay promociones. Tocá "Agregar promoción".</li>'));

  const activas = promosActivas().filter((pr) => pr.productos.some((x) => DATOS.productos.find((p) => p.id === x.id && !p.oculto)));
  $('estado-promo').textContent = !activas.length ? 'Ahora no hay promociones a la vista: no aparecen el pop up ni los precios de promo.'
    : `Ahora se ${activas.length === 1 ? 've 1 promoción' : `ven ${activas.length} promociones`} en la página. `
      + (popup.activo === false ? 'El pop up está apagado.' : `El pop up aparece a los ${popup.segundos ?? 3} segundos.`);

  // Si se estaba editando una que ya no existe (la borraron desde otro lado), se cierra.
  if (editandoPromo() && promoActual && !DATOS.promos.some((x) => x.id === promoActual.id)) cerrarPromo();
  else if (editandoPromo() && promoActual) promoActual = DATOS.promos.find((x) => x.id === promoActual.id);
  verEnCelular();
}

function editarPromo(promo) {
  promoActual = promo;
  $('promo-editando').textContent = promo ? `Editar: ${promo.titulo}` : 'Promoción nueva';
  $('promo-activa').checked = promo ? promo.activa : true;
  $('promo-titulo').value = promo?.titulo || '';
  $('promo-texto').value = promo?.texto || '';
  $('promo-hasta').value = promo?.hasta || '';
  $('promo-error').textContent = '';
  $('borrar-promo').hidden = !promo;
  $('promo-productos').replaceChildren(...DATOS.productos.filter((p) => !p.consulta).map((p) => {
    const en = promo?.productos.find((x) => x.id === p.id);
    const normal = p.precio == null ? 'Sin precio normal: no se ve tachado' : `Precio normal: ${plata.format(p.precio)}`;
    return crear(`
    <div class="fila-promo" data-id="${esc(p.id)}">
      <div><label class="tilde"><input type="checkbox" ${en ? 'checked' : ''}> ${esc(p.nombre)}${p.oculto ? ' (no se ve en la página)' : ''}</label><span class="ayuda">${normal}</span></div>
      <input inputmode="numeric" value="${miles(en?.precio)}" placeholder="Precio de promo" aria-label="Precio de promo de ${esc(p.nombre)}">
    </div>`);
  }));
  $('editor-promo').hidden = false;
  verEnCelular();
  $('editor-promo').scrollIntoView();
  $('promo-titulo').focus({ preventScroll: true });
}

function cerrarPromo() {
  $('editor-promo').hidden = true;
  promoActual = null;
}

// Lo que dice el formulario, esté guardado o no.
function leerPromo() {
  const productos = [...$('promo-productos').children].map((f) => {
    const [tilde, campo] = f.querySelectorAll('input');
    return { id: f.dataset.id, va: tilde.checked, precio: aNumero(campo.value) };
  }).filter((f) => f.va).map(({ id, precio }) => ({ id, precio }));
  return {
    id: promoActual?.id || 'promo-' + Date.now(),
    activa: $('promo-activa').checked,
    titulo: $('promo-titulo').value.trim(),
    texto: $('promo-texto').value.trim(),
    hasta: $('promo-hasta').value || null,
    productos
  };
}

// Las promos como quedarían si se guarda el formulario.
function promosConFormulario() {
  if (!editandoPromo()) return DATOS.promos;
  const promo = leerPromo();
  const i = DATOS.promos.findIndex((x) => x.id === promo.id);
  return i < 0 ? [...DATOS.promos, promo] : DATOS.promos.map((x, j) => (j === i ? promo : x));
}

// El celular es la página real en chico: recibe el formulario cada vez que cambia algo.
function verEnCelular() {
  const promos = promosConFormulario();
  $('celular').contentWindow?.postMessage({ promos, productos: DATOS.productos }, '*');
  if (!editandoPromo()) return;
  const promo = leerPromo();
  const sinPrecio = promo.productos.filter((x) => x.precio == null).length;
  const guardada = promoActual && JSON.stringify(promo) === JSON.stringify(promoActual);
  const seVe = promoActiva(promo) && promo.productos.some((x) => x.precio != null && DATOS.productos.some((p) => p.id === x.id && !p.oculto));
  $('estado-celular').textContent = (seVe ? '' : 'Así, esta promoción no aparece. ')
    + (sinPrecio ? `${sinPrecio} ${sinPrecio === 1 ? 'producto elegido no tiene' : 'productos elegidos no tienen'} precio de promo. ` : '')
    + (guardada ? 'Es lo que está guardado.' : 'Todavía no la guardaste.');
}
// La página del celular avisa cuando ya cargó sus datos y puede recibir el formulario.
addEventListener('message', (e) => { if (e.source === $('celular').contentWindow && e.data === 'vista-lista') verEnCelular(); });
$('ir-celular').addEventListener('click', () => document.querySelector('.vista').scrollIntoView());
$('form-promo').addEventListener('input', verEnCelular);
$('nueva-promo').addEventListener('click', () => editarPromo(null));
$('cerrar-promo').addEventListener('click', () => { cerrarPromo(); verEnCelular(); });

$('form-promo').addEventListener('submit', async (e) => {
  e.preventDefault();
  const promo = leerPromo();
  if (!promo.titulo) { $('promo-error').textContent = 'Falta el título.'; return; }
  if (!promo.productos.length) { $('promo-error').textContent = 'Elegí al menos un producto.'; return; }
  const faltan = promo.productos.filter((x) => x.precio == null).map((x) => DATOS.productos.find((p) => p.id === x.id)?.nombre);
  if (faltan.length) { $('promo-error').textContent = `Falta el precio de promo de ${faltan.join(', ')}.`; return; }
  $('promo-error').textContent = '';
  const listo = await guardar(() => {
    const i = DATOS.promos.findIndex((x) => x.id === promo.id);
    if (i < 0) DATOS.promos.push(promo); else DATOS.promos[i] = promo;
  }, `${promo.titulo} guardada`);
  if (listo) { cerrarPromo(); verEnCelular(); $('lista-promos').scrollIntoView({ block: 'nearest' }); }
  else $('promo-error').textContent = 'No se guardó. Probá de nuevo.';
});

conConfirmacion($('borrar-promo'), 'Tocá de nuevo para borrarla', () => {
  const { id, titulo } = promoActual;
  cerrarPromo();
  guardar(() => { DATOS.promos = DATOS.promos.filter((x) => x.id !== id); }, `${titulo} borrada`);
});

$('form-popup').addEventListener('submit', (e) => {
  e.preventDefault();
  const segundos = Math.min(120, Math.max(0, Math.round(Number($('popup-segundos').value) || 0)));
  const activo = $('popup-activo').checked;
  guardar(() => { DATOS.popup = { activo, segundos }; }, activo ? `Pop up guardado: aparece a los ${segundos} segundos` : 'Pop up apagado');
});

/* ---------- Datos del local ---------- */

// Coordenadas de un link de Google Maps, o escritas "-32.34, -65.01". Devuelve [longitud, latitud].
function leerUbicacion(texto) {
  let t = String(texto || '');
  try { t = decodeURIComponent(t); } catch (e) { /* queda como está */ }
  const m = t.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || t.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || t.match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  if (!m) return null;
  const [lat, lng] = [Number(m[1]), Number(m[2])];
  return lat < -20 && lat > -56 && lng < -52 && lng > -75 ? [lng, lat] : null;
}
const verUbicacion = (u) => (u ? `${u[1]}, ${u[0]}` : '');

let numeroLocal = 0;
function filaLocal(l = { direccion: '', horario: null, ubicacion: null }) {
  const n = ++numeroLocal;
  const fila = crear(`
    <div class="fila-dato">
      <label for="l-dir-${n}">Dirección</label><input id="l-dir-${n}" data-c="direccion" required maxlength="60">
      <label for="l-hor-${n}">Horario (vacío: la página invita a preguntarlo)</label><input id="l-hor-${n}" data-c="horario" maxlength="80" placeholder="Por ejemplo: lunes a sábado de 9 a 13 y de 17 a 21">
      <label for="l-ubi-${n}">Ubicación en el mapa</label><input id="l-ubi-${n}" data-c="ubicacion" inputmode="url" placeholder="Link de Google Maps">
      <button type="button" class="borrar">Quitar esta sucursal</button>
    </div>`);
  fila.querySelector('[data-c="direccion"]').value = l.direccion;
  fila.querySelector('[data-c="horario"]').value = l.horario || '';
  fila.querySelector('[data-c="ubicacion"]').value = verUbicacion(l.ubicacion);
  fila.querySelector('.borrar').addEventListener('click', () => fila.remove());
  return fila;
}

let numeroPregunta = 0;
function filaPregunta(p = { pregunta: '', respuesta: '' }) {
  const n = ++numeroPregunta;
  const fila = crear(`
    <div class="fila-dato">
      <label for="q-${n}">Pregunta</label><input id="q-${n}" data-c="pregunta" required maxlength="80">
      <label for="a-${n}">Respuesta</label><textarea id="a-${n}" data-c="respuesta" rows="2" required></textarea>
      <button type="button" class="borrar">Quitar esta pregunta</button>
    </div>`);
  fila.querySelector('[data-c="pregunta"]').value = p.pregunta;
  fila.querySelector('[data-c="respuesta"]').value = p.respuesta;
  fila.querySelector('.borrar').addEventListener('click', () => fila.remove());
  return fila;
}

function dibujarDatos() {
  $('dato-whatsapp').value = DATOS.whatsapp.replace(/^549/, '');
  $('dato-aviso').value = DATOS.aviso;
  $('dato-locales').replaceChildren(...DATOS.locales.map(filaLocal));
  $('dato-beneficios').replaceChildren(...[0, 1, 2].map((i) => {
    const b = DATOS.beneficios[i] || { titulo: '', texto: '' };
    const fila = crear(`
      <div class="fila-dato">
        <label for="b-t-${i}">Frase ${i + 1}</label><input id="b-t-${i}" data-c="titulo" maxlength="40">
        <label for="b-x-${i}">Abajo, más chico</label><input id="b-x-${i}" data-c="texto" maxlength="60">
      </div>`);
    fila.querySelector('[data-c="titulo"]').value = b.titulo;
    fila.querySelector('[data-c="texto"]').value = b.texto;
    return fila;
  }));
  $('dato-preguntas').replaceChildren(...DATOS.preguntas.map(filaPregunta));
  $('datos-error').textContent = '';
}
$('agregar-local').addEventListener('click', () => { const f = filaLocal(); $('dato-locales').append(f); f.querySelector('input').focus(); });
$('agregar-pregunta').addEventListener('click', () => { const f = filaPregunta(); $('dato-preguntas').append(f); f.querySelector('input').focus(); });

const leerFilas = (caja) => [...caja.children].map((f) => Object.fromEntries([...f.querySelectorAll('[data-c]')].map((c) => [c.dataset.c, c.value.trim()])));

$('form-datos').addEventListener('submit', (e) => {
  e.preventDefault();
  const error = (t, campo) => { $('datos-error').textContent = t; campo?.focus(); };
  const numero = $('dato-whatsapp').value.replace(/\D/g, '').replace(/^54/, '').replace(/^9/, '');
  if (numero.length !== 10) return error('El WhatsApp tiene que tener 10 números, por ejemplo 2664 757558.', $('dato-whatsapp'));
  const filas = [...$('dato-locales').children];
  if (!filas.length) return error('Tiene que haber al menos una sucursal.');
  const locales = [];
  for (const f of filas) {
    const campo = f.querySelector('[data-c="ubicacion"]');
    const ubicacion = leerUbicacion(campo.value);
    const direccion = f.querySelector('[data-c="direccion"]').value.trim();
    if (!ubicacion) {
      return error(/goo\.gl|maps\.app/.test(campo.value)
        ? `El link de ${direccion || 'la sucursal'} es de los cortos y no trae la ubicación. Abrilo en la compu y copiá el link largo de la barra de arriba.`
        : `Falta la ubicación de ${direccion || 'la sucursal'}: pegá el link de Google Maps.`, campo);
    }
    locales.push({ direccion, horario: f.querySelector('[data-c="horario"]').value.trim() || null, ubicacion });
  }
  const beneficios = leerFilas($('dato-beneficios'));
  const preguntas = leerFilas($('dato-preguntas')).filter((p) => p.pregunta);
  $('datos-error').textContent = '';
  guardar(() => Object.assign(DATOS, { whatsapp: '549' + numero, aviso: $('dato-aviso').value.trim(), locales, beneficios, preguntas }), 'Datos guardados');
});

conConfirmacion($('restaurar'), 'Tocá de nuevo para confirmar', () => {
  try { localStorage.removeItem(CLAVE_ADMIN); } catch (e) { /* sin guardado */ }
  Object.assign(DATOS, copia(ORIGINAL));
  dibujar();
  avisar('Volvieron los datos originales');
});

/* ---------- Arranque ---------- */

$('demo').hidden = CONECTADO;
$('empezar').hidden = CONECTADO;
if (!CONECTADO) abrirPanel();
else {
  const link = leerLinkDelMail();
  if (link?.error) entrar(link.error);
  else if (link?.tipo === 'recovery' || link?.tipo === 'invite') {
    entrar();
    $('form-entrar').hidden = true;
    $('form-clave').hidden = false;
    $('c-nueva').focus();
  } else if (sesion) abrirPanel();
  else entrar();
}
