// Datos de la página: contacto, sucursales, categorías, productos, grabados y preguntas.
// Con Supabase conectado (js/config.js) la página usa lo que guardan en el panel y esto
// queda de respaldo: es lo que se ve si Supabase no contesta.
const DATOS = {
  // Formato internacional sin + ni espacios (54 9 + característica + número).
  whatsapp: '5492664757558',

  // Franja roja de arriba de todo.
  aviso: 'Envíos a todo el país · Dos locales en Merlo',

  // Sucursales. ubicacion: longitud y latitud. horario: null muestra un link para preguntarlo por WhatsApp.
  locales: [
    { direccion: 'Presbítero Becerra 560', ubicacion: [-65.0131946, -32.3436773], horario: null },
    { direccion: 'Av. del Sol 426', ubicacion: [-65.0073673, -32.3464], horario: null }
  ],

  // Las tres frases de abajo de la portada del inicio.
  beneficios: [
    { titulo: 'Envíos a todo el país', texto: 'Decinos tu ciudad y te pasamos el costo' },
    { titulo: 'Todos los medios de pago', texto: 'Lo arreglamos por WhatsApp' },
    { titulo: 'Retirás en el local', texto: 'Becerra 560 o Av. del Sol 426, Merlo' }
  ],

  preguntas: [
    { pregunta: '¿Mandan a mi ciudad?', respuesta: 'Sí, a todo el país. El costo depende de dónde estés: decinos tu ciudad y te lo pasamos.' },
    { pregunta: '¿Qué se puede grabar?', respuesta: 'Lo que se te ocurra. Mandanos el texto, el logo o el dibujo por WhatsApp.' },
    { pregunta: '¿Cuánto tarda un grabado?', respuesta: 'Te confirmamos el plazo cuando nos mandás el pedido. A eso se suma el envío.' },
    { pregunta: '¿Cómo se paga?', respuesta: 'Con todos los medios de pago. Lo arreglamos por WhatsApp: en la página no se cobra nada.' }
  ],

  // Filtros de la tienda, fotos grandes del inicio y links del menú, en este orden.
  categorias: [
    { id: 'mates', nombre: 'Mates', texto: 'Imperiales, camioneros, torpedos', foto: 'img/local/imperial-calabaza.jpg' },
    { id: 'termos', nombre: 'Termos', texto: 'De acero, también con grabado', foto: 'img/local/termos.jpg' },
    { id: 'bombillas', nombre: 'Bombillas', texto: 'Pico de loro y otras', foto: 'img/local/bombillas.jpg' },
    { id: 'canastas', nombre: 'Canastas', texto: 'Para llevar todo junto', foto: 'img/local/canastas.jpg' },
    { id: 'empresas', nombre: 'Empresas', texto: 'Regalos con tu logo', foto: 'img/local/empresas.jpg' }
  ],

  // Trabajos de grabados.html. En el inicio, la primera va en "100% personalizado"
  // y la segunda en la tarjeta "Grabados".
  grabados: [
    { src: 'img/local/grabado-ruta-40.jpg', alt: 'Virola con montañas, pinos, el sol, la Ruta 40 y la palabra Argentina', texto: 'Un viaje por la Ruta 40' },
    { src: 'img/local/grabado-pesca.jpg', alt: 'Virola con un pescador, un pez saltando y juncos', texto: 'Una tarde de pesca' },
    { src: 'img/local/grabado-argentina.jpg', alt: 'Virola con dibujos de jugadores y la frase Vamos Argentina', texto: 'La selección, con frase' },
    { src: 'img/local/grabado-eternos.jpg', alt: 'Virola con estrellas, laureles y la frase Sean eternos', texto: 'Una frase con estrellas y laureles' }
  ],

  // Página curado.html. Cada bloque es un texto, una foto o un video, en este orden.
  // texto: { tipo: 'texto', titulo, texto }. Un renglón vacío en el texto separa párrafos.
  // foto: { tipo: 'foto', src, alt, texto }. video: { tipo: 'video', src (archivo) o youtube (link), texto }.
  curado: {
    titulo: 'Cómo curar tu mate',
    bajada: 'Un mate bien curado dura más y no le cambia el gusto a la yerba. Depende del material.',
    bloques: [
      { tipo: 'texto', titulo: 'Mate de calabaza', texto: 'Llenalo con yerba usada y agua tibia, sin que llegue a hervir, y dejalo así 24 horas.\n\nVacialo y raspá con una cuchara la pulpa suelta de adentro. Repetilo dos o tres veces, hasta que ya no salga pulpa.' },
      { tipo: 'texto', titulo: 'Mate de algarrobo o de madera', texto: 'Llenalo con yerba usada y agua tibia y dejalo 24 horas. Vacialo, enjuagalo con agua sola y dejalo secar boca arriba.\n\nHacelo un par de veces antes de empezar a usarlo.' },
      { tipo: 'texto', titulo: 'Para que te dure', texto: 'Después de cada mate, sacale la yerba, enjuagalo con agua sola y dejalo secar al aire.\n\nNo lo laves con detergente ni lo dejes con yerba húmeda de un día para el otro.' }
    ]
  },

  // Pop up de promociones del inicio. segundos: cuánto tarda en aparecer después de que alguien entra.
  popup: { activo: true, segundos: 3 },

  // Promociones. Cada una arma su sección en el inicio, su parte del pop up y la etiqueta de sus productos.
  // activa: false la apaga. hasta: 'AAAA-MM-DD' la apaga sola al día siguiente; null, sin fecha.
  // productos: id y precio de promo (null: el de siempre). Si el producto tiene precio normal
  // y es más alto, la página lo muestra tachado al lado.
  // Los precios de ahora son los de Instagram, Navidad 2026.
  promos: [
    {
      id: 'navidad-2026',
      activa: true,
      titulo: 'Promo navideña',
      texto: 'Cada mate viene con bombilla pico de loro y grabado láser a elección.',
      hasta: null,
      productos: [
        { id: 'imperial-calabaza', precio: 40000 },
        { id: 'imperial-algarrobo', precio: 35000 },
        { id: 'camionero-uruguayo', precio: 30000 },
        { id: 'camionero-algarrobo', precio: 27000 }
      ]
    }
  ],

  // precio: null muestra "Consultar precio".
  // oculto: true lo saca de la página sin borrarlo.
  // fotos: la primera es la de la tienda; todas se ven en la tarjeta de detalle.
  // categoria: el id de una de las categorías de arriba.
  // consulta: mensaje de WhatsApp. El producto se pregunta, no se agrega al pedido.
  productos: [
    { id: 'imperial-calabaza', categoria: 'mates', nombre: 'Imperial de calabaza', detalle: 'Mate forrado, con virola cincelada.', precio: null, fotos: [{ src: 'img/local/imperial-calabaza.jpg', alt: 'Dos mates imperiales de calabaza color borravino, uno acostado que muestra la virola grabada' }] },
    { id: 'imperial-algarrobo', categoria: 'mates', nombre: 'Imperial de algarrobo', detalle: 'Mate de madera, con guarda en la virola.', precio: null, fotos: [{ src: 'img/local/imperial-algarrobo.jpg', alt: 'Dos mates imperiales de algarrobo, uno acostado que muestra la virola grabada' }] },
    { id: 'camionero-uruguayo', categoria: 'mates', nombre: 'Camionero uruguayo', detalle: 'Mate negro, de boca ancha y con patas.', precio: null, fotos: [{ src: 'img/local/camionero-uruguayo.jpg', alt: 'Dos mates camioneros negros, uno acostado con una escena de pesca grabada en la virola' }] },
    { id: 'camionero-algarrobo', categoria: 'mates', nombre: 'Camionero de algarrobo', detalle: 'Mate de madera, de boca ancha.', precio: null, fotos: [{ src: 'img/local/camionero-algarrobo.jpg', alt: 'Dos mates camioneros de algarrobo, uno acostado que muestra la virola grabada' }] },
    { id: 'torpedo', categoria: 'mates', nombre: 'Torpedo', detalle: 'Hay lisos con trenza, cincelados y con pelo.', precio: null, fotos: [
      { src: 'img/local/torpedo-cincelado.jpg', alt: 'Mate torpedo de cuero cincelado con flores' },
      { src: 'img/local/torpedo-trenza.jpg', alt: 'Mate torpedo de cuero liso con una trenza al frente' },
      { src: 'img/local/torpedo-pelo.jpg', alt: 'Mate torpedo forrado en cuero con pelo, de manchas marrones' }
    ] },
    { id: 'yuyero', categoria: 'mates', nombre: 'Mate yuyero', detalle: 'De algarrobo avejentado y laqueado, con un hueco aparte para los yuyos.', precio: null, fotos: [
      { src: 'img/local/yuyero.jpg', alt: 'Mate yuyero de algarrobo con yerba de un lado y yuyos del otro' },
      { src: 'img/local/yuyero-algarrobo.jpg', alt: 'Mate yuyero de algarrobo con una bombilla grabada' }
    ] },
    { id: 'termos', categoria: 'termos', nombre: 'Termos', detalle: 'De acero. También los grabamos.', precio: null, fotos: [{ src: 'img/local/termos.jpg', alt: 'Dos termos de acero con manija negra' }] },
    { id: 'bombillas', categoria: 'bombillas', nombre: 'Bombillas', detalle: 'Pico de loro y otros modelos.', precio: null, fotos: [{ src: 'img/local/bombillas.jpg', alt: 'Tres bombillas pico de loro' }] },
    { id: 'canastas', categoria: 'canastas', nombre: 'Canastas materas', detalle: 'Para llevar el termo y el mate juntos.', precio: null, fotos: [{ src: 'img/local/canastas.jpg', alt: 'Dos canastas materas, una negra y una marrón' }] },
    { id: 'empresas', categoria: 'empresas', nombre: 'Regalos para empresas', detalle: 'Mates, termos, bombillas, vasos y botellas con tu logo.', precio: null, consulta: 'Hola, quiero consultar por regalos para empresas', fotos: [{ src: 'img/local/empresas.jpg', alt: 'Cajas de regalo con mates y bombillas' }] }
  ]
};
