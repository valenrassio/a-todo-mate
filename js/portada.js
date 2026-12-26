// Portada del inicio con las cuatro fotos del campo, cada una con su título y su texto. La hora elegida se recuerda en la visita.
{
  // cielo: color del borde de arriba de cada foto, para que siga hacia el menú sin corte.
  const MOMENTOS = [
    { nombre: 'Amanecer', titulo: 'El primero, antes que nadie', texto: 'Mate, termo y nadie hablando todavía.', foto: 'amanecer', cielo: '#1d2f55' },
    { nombre: 'Mediodía', titulo: 'Donde haya un rato, hay mate', texto: 'Llevate la canasta con todo adentro y buscá la sombra.', foto: 'mediodia', cielo: '#1658b4' },
    { nombre: 'Tardecita', titulo: 'Cae el sol y se arma la ronda', texto: 'Bombillón, mate grande y que no se corte.', foto: 'tardecita', cielo: '#2a1f4d' },
    { nombre: 'Noche', titulo: 'El último y nos vamos', texto: 'Nunca es el último. Por eso el termo grande.', foto: 'noche', cielo: '#050d1f' }
  ];
  const CLAVE_HORA = 'atodomate-hora';
  const titulo = document.getElementById('portada-titulo');
  const texto = document.getElementById('portada-texto');
  const horas = document.getElementById('horas');
  const marcos = [...document.querySelectorAll('.fotos')].map((el) => ({ el, fotos: {} }));
  let actual;

  // Cada foto se pide recién cuando hace falta.
  function foto(marco, nombre) {
    if (!marco.fotos[nombre]) {
      const img = new Image(2400, 1350);
      img.alt = '';
      img.src = 'img/portada/' + nombre + '.jpg';
      marco.el.append(img);
      marco.fotos[nombre] = img;
    }
    return marco.fotos[nombre];
  }

  const botones = MOMENTOS.map((m, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = m.nombre;
    b.addEventListener('click', () => {
      mostrar(i);
      try { sessionStorage.setItem(CLAVE_HORA, i); } catch (e) { /* sin guardado */ }
    });
    horas?.append(b);
    return b;
  });

  function mostrar(i) {
    const m = MOMENTOS[i];
    const primera = !actual;
    actual = m.foto;
    titulo.textContent = m.titulo;
    texto.textContent = m.texto;
    botones.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
    marcos.forEach((marco) => {
      const pintar = () => marco.el.parentElement.style.setProperty('--cielo', m.cielo);
      const cambiar = () => {
        if (actual !== m.foto) return; // ya eligieron otra hora
        pintar();
        for (const n in marco.fotos) marco.fotos[n].classList.toggle('visible', n === m.foto);
      };
      if (primera) pintar();
      const img = foto(marco, m.foto);
      if (img.complete) cambiar();
      else img.decode().then(cambiar, cambiar);
    });
  }

  let guardada = null;
  try { guardada = sessionStorage.getItem(CLAVE_HORA); } catch (e) { /* sin guardado */ }
  mostrar(MOMENTOS[guardada] ? Number(guardada) : 1); // arranca al mediodía

  // En el inicio, las otras tres se bajan cuando la página ya cargó.
  if (horas) addEventListener('load', () => MOMENTOS.forEach((m) => foto(marcos[0], m.foto)));
}
