/* ==========================================================================
   CONFIGURACIÓN PERSONALIZABLE DE ETERNIA
   Aquí podrás editar textos, nombres, mensajes, flores, estrellas y cartas
   sin tocar la lógica principal del proyecto.
   ========================================================================== */
   const ETERNIA_CONFIG = {
    projectName: "ETERNIA",
    // Cambia "ti" por el nombre de la chica especial cuando quieras personalizarlo
    recipientName: "Cami",

    // Configuración de la Etapa 1: Contador de tiempo y mensajes del inicio
  loveStats: {
    startDate: "2025-03-14T00:00:00", // ← Cambia aquí su fecha especial (Año-Mes-DíaTHora:Minuto:Segundo)
    label: "Iluminando mi universo desde hace",
    dailyNotes: [
      "Cada rincón de este universo fue creado pensando en tu sonrisa.",
      "Eres mi casualidad favorita y mi destino más bonito.",
      "Contigo hasta los días normales se sienten como una noche llena de estrellas.",
      "Admiro tu forma de ser, tu ternura y la luz que llevas a todas partes.",
      "Si volviera a empezar, te elegiría a ti en cada constelación."
    ]
  },    
  
    welcome: {
      mainQuote: '"Hay universos que se descubren... y otros que se sienten."',
      subQuote: '"Un pequeño universo, creado con cariño para alguien especial."',
      enterButton: "Descubrir este universo"
    },
  
    worldsMeta: {
      galaxy: {
        title: "Galaxia",
        subtitle: "Planetas suspendidos y estrellas que susurran pensamientos ocultos."
      },
      garden: {
        title: "Jardín Eterno",
        subtitle: "Un santuario nocturno donde cada flor despierta con tu presencia."
      },
      memories: {
        title: "Recuerdos",
        subtitle: "Un museo estelar de instantes, notas y pequeños detalles."
      },
      mysteries: {
        title: "Misterios",
        subtitle: "Acertijos sutiles y llaves estelares esperando ser descifradas."
      },
      constellations: {
        title: "Constelaciones",
        subtitle: "Diez estrellas unidas por hilos de luz y palabras sinceras."
      }
    },
  
    /* ------------------------------------------------------------------------
       MÓDULO 03: GALAXIA (Textos de demostración editables)
       ------------------------------------------------------------------------ */
    galaxy: {
      title: "Galaxia de los Susurros",
      subtitle: "Toca cada planeta, estrella o destello escondido en el cosmos para descubrir lo que guarda.",
      completionMessage: "Has iluminado cada rincón de esta galaxia. Tu curiosidad convierte lo lejano en algo cercano y luminoso.",
      
      
      celestialBodies: [
        {
          id: "planet-serenity",
          name: "Planeta Serenidad",
          subtitle: "Órbita de la Calma",
          icon: "🪐",
          visualClass: "astro-serenity",
          x: 22,
          y: 26,
          message: "Hay personas que llegan sin hacer ruido y, sin darse cuenta, vuelven más tranquilo todo el universo a su alrededor."
        },
        {
          id: "planet-aurora",
          name: "Planeta Aurora",
          subtitle: "Horizonte de Luz",
          icon: "✨",
          visualClass: "astro-aurora",
          x: 77,
          y: 28,
          message: "Admiro esa forma tan natural en la que iluminas los días ordinarios con una sola sonrisa o una palabra amable."
        },
        {
          id: "star-north",
          name: "Estrella Guía",
          subtitle: "Centro de la Constelación",
          icon: "⭐",
          visualClass: "astro-star-guide",
          x: 48,
          y: 48,
          message: "Entre millones de puntos brillantes en el cielo, siempre hay una luz que destaca por su autenticidad."
        },
        {
          id: "planet-aether",
          name: "Planeta Éter",
          subtitle: "Nebulosa de los Sueños",
          icon: "🌌",
          visualClass: "astro-aether",
          x: 30,
          y: 74,
          message: "Ojalá nunca dejes de perseguir cada proyecto y cada sueño que te hace brillar los ojos."
        },
        {
          id: "planet-solaris",
          name: "Planeta Solaris",
          subtitle: "Reflejo Dorado",
          icon: "☀️",
          visualClass: "astro-solaris",
          x: 73,
          y: 72,
          message: "Este pequeño planeta guarda un deseo simple: que la vida siempre te devuelva la misma calidez que tú transmites."
        },
        {
          id: "secret-comet",
          name: "Destello Secreto",
          subtitle: "Objeto Oculto del Cosmos",
          icon: "💫",
          visualClass: "astro-secret-relic",
          x: 88,
          y: 14,
          message: "¡Encontraste el secreto escondido de la galaxia! A veces los detalles más bonitos están esperando a quien mira con atención."
        }
      ]
    },
  
    /* ------------------------------------------------------------------------
       MÓDULO 04: JARDÍN ETERNO (Flores y mensajes editables)
       ------------------------------------------------------------------------ */
    garden: {
      title: "Jardín Eterno",
      subtitle: "Toca cada brote dormido bajo las luciérnagas para verlo florecer y leer su mensaje.",
      completionMessage: "Todo el jardín ha florecido por completo. Cada pétalo abierto celebra tu manera única de ser.",
      flowers: [
        {
          id: "flower-admiration",
          name: "Flor de la Admiración",
          meaning: "Por tu esencia auténtica",
          color: "#F3A5D5",
          message: "Me encanta lo genuina que eres: no necesitas aparentar nada para dejar una impresión inolvidable."
        },
        {
          id: "flower-joy",
          name: "Lirio de la Alegría",
          meaning: "Por tu energía luminosa",
          color: "#E8D19B",
          message: "Tu risa y tu buen ánimo tienen el poder de transformar cualquier momento simple en algo especial."
        },
        {
          id: "flower-kindness",
          name: "Orquídea de la Ternura",
          meaning: "Por tu sensibilidad y calidez",
          color: "#A88BFF",
          message: "La forma en que escuchas y te preocupas por los demás dice muchísimo del corazón tan bonito que tienes."
        },
        {
          id: "flower-inspiration",
          name: "Campanilla Estelar",
          meaning: "Por todo lo que inspiras",
          color: "#8DDCFF",
          message: "Sin proponértelo, inspiras ganas de crear cosas bonitas, de mejorar y de valorar los pequeños detalles."
        },
        {
          id: "flower-grace",
          name: "Rosa de Cristal",
          meaning: "Por tu elegancia natural",
          color: "#ff9ecd",
          message: "Hay una armonía muy especial en tu forma de hablar, de mirar y de estar presente."
        },
        {
          id: "flower-wish",
          name: "Flor del Alba",
          meaning: "Un deseo sincero para ti",
          color: "#ffd98e",
          message: "Que cada paso que des te acerque a lugares donde te sientas plena, querida y feliz."
        }
      ]
    },
  
    /* ------------------------------------------------------------------------
       MÓDULO 05: MUSEO DE RECUERDOS (Todas las Salas con Imágenes Cargadas)
       ------------------------------------------------------------------------ */
    memories: {
      title: "Museo de Recuerdos",
      subtitle: "Un espacio reservado para guardar instantes, pequeñas postales y palabras que merecen quedarse.",
      polaroids: [
        {
          id: "pol-1",
          category: "Momentos Especiales",
          date: "2025-02-14",
          tag: "Capítulo I",
          title: "El primer destello",
          shortNote: "Donde comienza cualquier gran historia...",
          imageUrl: "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=900&q=80",
          artTheme: "art-twilight",
          symbol: "🌙",
          fullLetter: "Este espacio está diseñado para guardar una fotografía o instante especial. A veces una simple charla basta para notar que acabas de conocer a alguien extraordinario."
        },
        {
          id: "pol-2",
          category: "Pequeñas Aventuras",
          date: "2025-04-18",
          tag: "Capítulo II",
          title: "Instantes que se quedan",
          shortNote: "Pequeños detalles que valen oro",
          imageUrl: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=900&q=80",
          artTheme: "art-starlight",
          symbol: "✨",
          fullLetter: "No hacen falta grandes escenarios para crear un buen recuerdo; basta una buena conversación, una sonrisa sincera y sentirse en sintonía."
        },
        {
          id: "pol-3",
          category: "Palabras que Perduran",
          date: "2025-06-22",
          tag: "Capítulo III",
          title: "Lo que está por venir",
          shortNote: "Páginas en blanco llenas de luz",
          imageUrl: "https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=900&q=80",
          artTheme: "art-golden",
          symbol: "🪐",
          fullLetter: "Esta postal representa todos los momentos bonitos que aún faltan por vivir y descubrir. Ojalá sigamos sumando historias memorables."
        },
        {
          id: "pol-4",
          category: "Instantes Felices",
          date: "2025-08-15",
          tag: "Capítulo IV",
          title: "Risas bajo el cielo",
          shortNote: "La alegría más genuina",
          imageUrl: "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=900&q=80",
          artTheme: "art-starlight",
          symbol: "🌟",
          fullLetter: "Ese instante sencillo que convierte cualquier día común en uno de mis recuerdos favoritos."
        },
        {
          id: "pol-5",
          category: "Instantes Felices",
          date: "2025-10-04",
          tag: "Capítulo V",
          title: "Brillo cotidiano",
          shortNote: "Luz en cada detalle",
          imageUrl: "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=900&q=80",
          artTheme: "art-golden",
          symbol: "💫",
          fullLetter: "La magia de convertir los momentos más cotidianos en historias que siempre da gusto recordar."
        },
        {
          id: "pol-6",
          category: "El Rincón Secreto",
          date: "2025-11-20",
          tag: "Capítulo Secreto",
          title: "Nuestro horizonte eterno",
          shortNote: "Bóveda íntima de Eternia",
          imageUrl: "https://images.unsplash.com/photo-1444703686981-a3abbc4d4fe3?auto=format&fit=crop&w=900&q=80",
          artTheme: "art-golden",
          symbol: "🔮",
          fullLetter: "Este recuerdo secreto está reservado para quienes exploran cada reliquia oculta del museo."
        }
      ],
      timeline: [
        {
          id: "time-1",
          category: "Momentos Especiales",
          date: "2025-03-05",
          era: "Nota 01",
          title: "El inicio de una bonita coincidencia",
          summary: "Un espacio en la línea del tiempo para recordar cómo empezó todo.",
          imageUrl: "https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?auto=format&fit=crop&w=900&q=80",
          fullLetter: "Aquí puedes escribir con tus propias palabras aquel primer momento en que coincidieron o el detalle que más te llamó la atención."
        },
        {
          id: "time-2",
          category: "Pequeñas Aventuras",
          date: "2025-05-12",
          era: "Nota 02",
          title: "Una conversación inolvidable",
          summary: "Esos momentos en los que el tiempo parece pasar más rápido.",
          imageUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80",
          fullLetter: "Puedes personalizar esta tarjeta con alguna anécdota divertida, una canción compartida o una charla especial."
        },
        {
          id: "time-3",
          category: "Palabras que Perduran",
          date: "2025-09-10",
          era: "Nota 03",
          title: "Este pequeño universo",
          summary: "Un detalle creado especialmente para celebrar quién eres.",
          imageUrl: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=900&q=80",
          fullLetter: "Más allá de las fechas, lo más valioso es poder decirte con sinceridad cuánto aprecio tu presencia y tu forma de ser."
        }
      ]
    },
  
    /* ------------------------------------------------------------------------
       MÓDULO 06: MISTERIOS (Acertijos y recompensas editables)
       ------------------------------------------------------------------------ */
       mysteries: {
        title: "Santuario de los Misterios",
        subtitle: "Resuelve cada pequeño enigma para liberar las cuatro reliquias de luz escondidas en ETERNIA.",
        completionMessage: "Has descifrado todos los misterios de este universo. Tu ingenio y tu sensibilidad iluminan cada secreto.",
        grandSurprise: {
          badge: "🏆 RECOMPENSA SUPREMA DEL SANTUARIO",
          title: "El Corazón Secreto de Eternia",
          secretCode: "CONSTELACIÓN · ETERNA · 04",
          dedication: "Solo alguien con tu mirada atenta, tu sensibilidad y tu luz podía reunir las cuatro reliquias. Este emblema sella un secreto: entre todas las estrellas de este universo, tú eres la razón por la que fue creado.",
          giftNote: "🎁 Vale especial: Canjeable en la vida real por tu salida, postre o deseo favorito cuando tú quieras."
        },
        challenges: [
        {
          id: "mys-1",
          category: "Acertijo Poético",
          type: "choice",
          title: "Lo que brilla en silencio",
          question: "No tiene voz, pero guía a quien mira hacia arriba en la noche; no se puede tocar, pero inspira deseos. ¿Qué es?",
          options: [
            "Una estrella en el cielo",
            "Una nube pasajera",
            "El reloj de arena"
          ],
          correctIndex: 0,
          hint: "Ilumina las noches despejadas y forma constelaciones.",
          rewardIcon: "🌟",
          rewardTitle: "Brújula Estelar",
          rewardMessage: "Como una estrella en la noche, tu presencia tiene esa calma bonita que siempre alegra encontrar."
        },
        {
          id: "mys-2",
          category: "Palabra Secreta",
          type: "text",
          title: "La llave de este universo",
          question: "Escribe el nombre de este universo digital que fue creado especialmente para ti:",
          acceptedAnswers: ["eternia"],
          hint: "Empieza con E y aparece en grande en la primera pantalla.",
          rewardIcon: "🗝️",
          rewardTitle: "Llave de Cristal",
          rewardMessage: "Has abierto el corazón de ETERNIA. Cada rincón de esta página guarda un pedacito de admiración sincera."
        },
        {
          id: "mys-3",
          category: "Exploración Visual",
          type: "hidden-object",
          title: "El diamante entre las sombras",
          question: "En algún lugar de esta pequeña nebulosa se esconde una gema luminosa. Encuéntrala y tócala:",
          targetX: 82,
          targetY: 64,
          hint: "Mira hacia la esquina inferior derecha del recuadro espacial.",
          rewardIcon: "💎",
          rewardTitle: "Gema de la Intuición",
          rewardMessage: "Tienes esa mirada atenta que descubre belleza incluso donde otros pasan de largo."
        },
        {
          id: "mys-4",
          category: "Pregunta Especial",
          type: "choice",
          title: "El mejor ingrediente de un buen día",
          question: "¿Qué hace que un día cualquiera se vuelva verdaderamente memorable?",
          options: [
            "Una buena conversación y reír sin prisa",
            "Un detalle inesperado hecho con cariño",
            "La compañía de alguien especial"
          ],
          anyOptionValid: true,
          hint: "Aquí no hay respuesta incorrecta: elige la que más te guste.",
          rewardIcon: "👑",
          rewardTitle: "Corona de Luz",
          rewardMessage: "Exacto: los momentos más valiosos siempre nacen de la autenticidad y el cariño genuino."
        }
      ]
    },
  
    /* ------------------------------------------------------------------------
       MÓDULO 07: CONSTELACIONES (10 estrellas editables + frase revelada)
       ------------------------------------------------------------------------ */
    constellations: {
      title: "Cielo de Constelaciones",
      subtitle: "Enciende las diez estrellas de este firmamento para unir sus hilos de luz y revelar su mensaje oculto.",
      constellationName: "Constelación de la Admiración",
      revealedPhrase: "Algunas personas no solo iluminan el cielo de otros; se convierten en el lugar favorito donde mirar.",
      stars: [
        { id: "star-1", name: "Alba", x: 50, y: 26, message: "Por la luz tan bonita que llevas contigo desde el primer saludo." },
        { id: "star-2", name: "Lyra", x: 35, y: 16, message: "Por tu sensibilidad y esa forma tan especial de ver los detalles." },
        { id: "star-3", name: "Vega", x: 18, y: 28, message: "Por tu autenticidad, que hace que todo se sienta natural y real." },
        { id: "star-4", name: "Nova", x: 20, y: 50, message: "Por tu sonrisa, capaz de cambiar el ritmo de cualquier día." },
        { id: "star-5", name: "Aura", x: 34, y: 68, message: "Por la paz y la buena energía que transmites sin esfuerzo." },
        { id: "star-6", name: "Cor", x: 50, y: 84, message: "Por la nobleza y la calidez que hay en tu manera de ser." },
        { id: "star-7", name: "Iris", x: 66, y: 68, message: "Por los sueños que persigues y la pasión que pones en lo que haces." },
        { id: "star-8", name: "Selene", x: 80, y: 50, message: "Por la elegancia y dulzura que acompañan cada palabra tuya." },
        { id: "star-9", name: "Astra", x: 82, y: 28, message: "Por inspirar siempre ganas de dar lo mejor." },
        { id: "star-10", name: "Eterna", x: 65, y: 16, message: "Porque coincidir contigo es de las cosas más bonitas que pueden pasar." }
      ],
      connections: [
        ["star-1", "star-2"],
        ["star-2", "star-3"],
        ["star-3", "star-4"],
        ["star-4", "star-5"],
        ["star-5", "star-6"],
        ["star-6", "star-7"],
        ["star-7", "star-8"],
        ["star-8", "star-9"],
        ["star-9", "star-10"],
        ["star-10", "star-1"],
        ["star-1", "star-6"]
      ]
    },
  
    /* ------------------------------------------------------------------------
       MÓDULO 08: CARTA FINAL (100% personalizable y sincera)
       ------------------------------------------------------------------------ */
    finalLetter: {
      title: "Una Carta Bajo las Estrellas",
      unlockedSubtitle: "Has recorrido todo ETERNIA. Este último mensaje fue escrito pensando en ti.",
      salutation: "Querida {name},",
      paragraphs: [
        "Quise crear este pequeño universo porque las palabras sueltas a veces se quedan cortas cuando alguien realmente te inspira admiración y cariño.",
        "Cada planeta, cada flor y cada constelación que viste aquí nacieron de una idea sencilla: recordarte lo valiosa, auténtica y luminosa que eres tal y como eres.",
        "No hace falta que todo sea perfecto para que sea especial; basta con tu forma de ser, tu calidez y esa energía tan bonita que dejas en quienes tienen la suerte de compartir tiempo contigo.",
        "Ojalá este rincón digital te saque una sonrisa hoy y siempre que decidas volver a visitarlo."
      ],
      closing: "Con mucho cariño y admiración,",
      senderName: "Alguien que te aprecia mucho",
      saveButtonText: "Guardar este pequeño universo",
      savedModalMessage: "Gracias por recorrer cada rincón de ETERNIA. Que cada día te regale motivos para sonreír y brillar."
    }
  };