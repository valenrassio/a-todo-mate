// Títulos, fotos y tarjetas aparecen de a poco al bajar. Va último: necesita las grillas ya armadas.
// Lo que se ve al entrar no se toca, y con "reducir movimiento" o sin JavaScript queda todo a la vista.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const piezas = [...document.querySelectorAll(`
    .beneficios li, .categorias a, .producto, .trabajos figure, .bloque, .pasos li, .partida > *, .mapa, .preguntas details, .otra,
    .seccion > h2:not(.oculto), .seccion > .bajada, .promo-bloque > h2, .promo-bloque > .bajada, .seccion > .boton, .pasos > h2, .pasos > .boton
  `)].filter((el) => el.getBoundingClientRect().top >= innerHeight || el.closest('[hidden]'));

  const vigia = new IntersectionObserver((entradas) => {
    entradas.filter((e) => e.isIntersecting).forEach(({ target }, i) => {
      vigia.unobserve(target);
      target.classList.remove('por-aparecer');
      // Las que entran juntas, como las de una misma fila, salen una atrás de la otra.
      target.animate(
        [{ opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'none' }],
        { duration: 600, delay: Math.min(i, 5) * 80, easing: 'cubic-bezier(.2, .7, .3, 1)', fill: 'backwards' }
      );
    });
  }, { rootMargin: '0px 0px -8%' });

  piezas.forEach((el) => {
    el.classList.add('por-aparecer');
    vigia.observe(el);
  });
}
