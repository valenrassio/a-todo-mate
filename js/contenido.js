// Partes de las páginas que se editan en el panel: categorías, beneficios, preguntas y grabados.
// El HTML trae una versión fija para quien no tiene JavaScript; acá se reemplaza con DATOS.
{
  const foto = (src, alt = '') => {
    const img = new Image();
    img.src = src;
    img.alt = alt;
    return img;
  };

  // Inicio: una tarjeta por categoría y, al final, la de grabados.
  const categorias = document.querySelector('.categorias');
  if (categorias) {
    const tarjeta = (href, src, nombre, texto) => {
      const a = crear(`<a href="${esc(href)}"><span><strong>${esc(nombre)}</strong>${esc(texto)}</span></a>`);
      a.prepend(foto(src));
      return a;
    };
    const muestra = DATOS.grabados[1] || DATOS.grabados[0];
    categorias.replaceChildren(
      ...DATOS.categorias.map((c) => tarjeta('productos.html#' + c.id, c.foto || 'img/logo.png', c.nombre, c.texto)),
      ...(muestra ? [tarjeta('grabados.html', muestra.src, 'Grabados', 'Nombres, logos, dibujos')] : [])
    );
  }

  const beneficios = document.querySelector('.beneficios');
  if (beneficios) {
    beneficios.replaceChildren(...DATOS.beneficios.filter((b) => b.titulo).map((b) => crear(`<li><strong>${esc(b.titulo)}</strong>${esc(b.texto)}</li>`)));
  }

  const preguntas = document.querySelector('.preguntas');
  if (preguntas) {
    preguntas.querySelectorAll('details').forEach((d) => d.remove());
    preguntas.append(...DATOS.preguntas.map((p) => crear(`<details><summary>${esc(p.pregunta)}</summary><p>${esc(p.respuesta)}</p></details>`)));
    preguntas.hidden = !DATOS.preguntas.length;
  }

  // Inicio, "100% personalizado": la primera foto de grabados.
  const personalizado = document.querySelector('[data-grabado]');
  if (personalizado && DATOS.grabados[0]) {
    personalizado.src = DATOS.grabados[0].src;
    personalizado.alt = DATOS.grabados[0].alt || DATOS.grabados[0].texto;
  }

  // Tienda: un filtro por categoría.
  const filtros = document.getElementById('filtros');
  if (filtros) {
    filtros.replaceChildren(crear('<a href="#todos">Todos</a>'), ...DATOS.categorias.map((c) => crear(`<a href="#${esc(c.id)}">${esc(c.nombre)}</a>`)));
  }

  // Cómo curar el mate: textos, fotos y videos.
  const bloques = document.getElementById('bloques');
  if (bloques) {
    const { titulo, bajada } = DATOS.curado;
    document.getElementById('curado-titulo').textContent = titulo;
    document.getElementById('curado-bajada').textContent = bajada;
    const parrafos = (t) => String(t || '').split(/\n\s*\n/).filter((p) => p.trim())
      .map((p) => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
    bloques.replaceChildren(...DATOS.curado.bloques.map((b) => {
      if (b.tipo === 'texto') return crear(`<div class="bloque">${b.titulo ? `<h2>${esc(b.titulo)}</h2>` : ''}${parrafos(b.texto)}</div>`);
      const fig = crear(`<figure class="bloque">${b.texto ? `<figcaption>${esc(b.texto)}</figcaption>` : ''}</figure>`);
      if (b.tipo === 'foto') fig.prepend(foto(b.src, b.alt || b.texto));
      const yt = idYoutube(b.youtube);
      if (b.tipo === 'video' && yt) {
        const marco = crear(`<iframe class="youtube" loading="lazy" allowfullscreen allow="encrypted-media; picture-in-picture"></iframe>`);
        marco.src = 'https://www.youtube-nocookie.com/embed/' + yt;
        marco.title = b.texto || 'Video';
        fig.prepend(marco);
      } else if (b.tipo === 'video' && b.src) {
        const video = crear('<video controls playsinline preload="metadata"></video>');
        video.src = b.src;
        fig.prepend(video);
      }
      return fig;
    }));
  }

  const trabajos = document.querySelector('.trabajos');
  if (trabajos) {
    trabajos.replaceChildren(...DATOS.grabados.map((g) => {
      const fig = crear(`<figure><figcaption>${esc(g.texto)}</figcaption></figure>`);
      fig.prepend(foto(g.src, g.alt || g.texto));
      return fig;
    }));
  }
}
