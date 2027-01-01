import type { GuideKey } from "./guide-routes";
import type { Locale } from "./i18n";

type Section = { title: string; body: string[]; list?: string[] };
export type Guide = {
  title: string;
  description: string;
  intro: string;
  sections: Section[];
  /** Catalog slug whose published plans and prices are shown live. */
  destination?: string;
};
// Keep statements general or sourced from the live catalog. No reviews, rankings
// or coverage promises: prices, networks and activation come from the page's plans.
export const guideIndexCopy = {
  es: {
    title: "Guías de viaje con eSIM",
    description:
      "Cuántos GB llevar, qué plan elegir para tu destino y cómo llegar con internet. Guías claras de MyTripSim.",
  },
  en: {
    title: "Travel eSIM guides",
    description:
      "How much data to take, which plan fits your destination and how to arrive connected. Clear guides from MyTripSim.",
  },
} as const;
export const guides: Record<Locale, Record<GuideKey, Guide>> = {
  es: {
    data: {
      title: "¿Cuántos GB necesito para mi viaje?",
      description:
        "Calcula los GB de tu eSIM de viaje según cómo usas el móvil: mapas, WhatsApp, redes, video y trabajo. Con ejemplos para 7, 15 y 30 días.",
      intro:
        "La mayoría de los viajeros necesita entre 3 y 10 GB. Lo que más cambia la cuenta es el video y si compartes internet con otros equipos.",
      sections: [
        {
          title: "Una regla rápida",
          body: [
            "Parte del uso que haces cada día y multiplícalo por tus días:",
          ],
          list: [
            "Ligero, unos 200–300 MB al día: mapas, mensajes, correo y consultas. De 1 a 3 GB para una semana.",
            "Medio, unos 500–700 MB al día: además, redes sociales, fotos y alguna videollamada. Unos 5 GB para una semana y 10 GB para dos.",
            "Alto, más de 1 GB al día: video frecuente, videollamadas largas o trabajo. Desde 10 GB para una semana y 20 GB o más para dos.",
          ],
        },
        {
          title: "Qué consume más",
          body: [
            "Son cifras aproximadas. El consumo real cambia con la aplicación, la calidad y tu teléfono.",
          ],
          list: [
            "Mensajes de texto y mapas: muy poco, normalmente unos pocos MB por hora.",
            "Redes sociales con video: pueden superar varios cientos de MB por hora.",
            "Video en calidad estándar: alrededor de 1 GB por hora. En alta definición, unos 3 GB por hora.",
          ],
        },
        {
          title: "Cómo gastar menos",
          body: [
            "Descarga los mapas y tus series con Wi-Fi antes de salir, baja la calidad del video y desactiva las copias de seguridad automáticas de fotos con datos móviles.",
            "Si compartes internet, lo que usen los otros equipos se descuenta del mismo plan.",
          ],
        },
        {
          title: "Revisa también los días",
          body: [
            "Los GB son para toda la vigencia del plan, no por día. Elige una duración que cubra el viaje completo: el plan termina al acabarse los días aunque te queden datos.",
          ],
        },
      ],
    },
    japan: {
      title: "¿Qué eSIM comprar para Japón?",
      description:
        "Guía para elegir tu eSIM para Japón: cuántos GB llevar, qué días cubrir y qué revisar antes de comprar. Con planes y precios actualizados.",
      intro:
        "Para una o dos semanas en Japón, 10 GB suelen bastar si usas mapas, traductor y redes a diario. Con uso ligero, 3 o 5 GB pueden ser suficientes.",
      destination: "japan",
      sections: [
        {
          title: "Cuántos GB llevar a Japón",
          body: [
            "En Japón es fácil depender del móvil: rutas de tren, traductor con cámara, reservas y pagos. Estas apps gastan poco. Lo que suma es subir video y ver contenido en los trayectos largos.",
          ],
          list: [
            "Hasta 7 días con uso ligero: 3 GB.",
            "De 7 a 15 días con uso medio: 5 o 10 GB.",
            "Más de 15 días, video frecuente o internet compartido: 20 GB o más.",
          ],
        },
        {
          title: "Antes de comprar",
          body: [
            "Comprueba que tu teléfono admite eSIM y está liberado. Algunos modelos vendidos en ciertos países no la incluyen aunque el nombre sea el mismo.",
            "Instala la eSIM con Wi-Fi antes de volar y revisa en la ficha del plan cuándo empieza a contar la vigencia.",
          ],
        },
        {
          title: "Al llegar",
          body: [
            "Selecciona la eSIM para datos móviles y activa su itinerancia. Mantén desactivada la itinerancia de tu línea habitual para evitar cargos de tu operador.",
          ],
        },
      ],
    },
    usa: {
      title: "¿Qué eSIM comprar para Estados Unidos?",
      description:
        "Elige tu eSIM para Estados Unidos según tu viaje: ciudad, carretera o parques. GB recomendados, consejos y planes con precios actualizados.",
      intro:
        "Para una o dos semanas en Estados Unidos, 10 GB cubren un uso medio. Si vas a conducir muchas horas con música y mapas, elige con margen.",
      destination: "united-states",
      sections: [
        {
          title: "Cuántos GB según tu viaje",
          body: ["Piensa en cuánto tiempo estarás lejos de una red Wi-Fi:"],
          list: [
            "Escapada a una ciudad: de 3 a 5 GB.",
            "Viaje de dos semanas o por carretera: 10 GB.",
            "Trabajo, video frecuente o internet compartido: 20 GB o más.",
          ],
        },
        {
          title: "Carretera y parques nacionales",
          body: [
            "La señal puede desaparecer en zonas rurales, desiertos y parques, con cualquier operador. Descarga los mapas sin conexión y guarda tus reservas antes de salir.",
          ],
        },
        {
          title: "Si visitas también Canadá o México",
          body: [
            "Un plan nacional solo funciona en los países de su cobertura. Si cruzas la frontera, revisa los planes regionales y comprueba la lista de países antes de comprar.",
          ],
        },
        {
          title: "Llamadas y WhatsApp",
          body: [
            "Estos planes son de datos. Puedes seguir usando WhatsApp con tu número de siempre: no lo cambies cuando la aplicación te lo pregunte.",
          ],
        },
      ],
    },
    europe: {
      title: "¿Qué eSIM comprar para Europa?",
      description:
        "¿Plan regional o de un solo país? Aprende a elegir tu eSIM para Europa, cuántos GB llevar y qué países revisar, con precios actualizados.",
      intro:
        "Si visitas dos o más países, un plan regional evita cambiar de eSIM en cada frontera. Si te quedas en uno solo, compara también su plan nacional.",
      destination: "europe-33-areas",
      sections: [
        {
          title: "Regional o nacional",
          body: [
            "El plan regional usa la misma eSIM en todos los países incluidos. Antes de comprar, busca cada país de tu ruta en la lista de cobertura, incluidas las escalas.",
            "Presta atención a Reino Unido, Suiza, Turquía y los Balcanes: no todos los planes de Europa los incluyen.",
          ],
        },
        {
          title: "Cuántos GB llevar",
          body: ["Para una ruta con varias ciudades:"],
          list: [
            "Una semana con uso ligero: 3 GB.",
            "Dos semanas con uso medio: 10 GB.",
            "Un mes, trabajo o internet compartido: 20 GB o más.",
          ],
        },
        {
          title: "Al cruzar una frontera",
          body: [
            "Tu teléfono buscará una red del nuevo país. Mantén activa la itinerancia de la eSIM. Si tarda en conectar, activa y desactiva el modo avión.",
          ],
        },
      ],
    },
  },
  en: {
    data: {
      title: "How much data do I need for my trip?",
      description:
        "Work out the GB for your travel eSIM from how you use your phone: maps, WhatsApp, social media, video and work. Examples for 7, 15 and 30 days.",
      intro:
        "Most travelers need between 3 and 10 GB. Video, and sharing your connection with other devices, make the biggest difference.",
      sections: [
        {
          title: "A quick rule",
          body: ["Start with your daily use and multiply it by your days:"],
          list: [
            "Light, about 200–300 MB a day: maps, messages, email and browsing. 1 to 3 GB for a week.",
            "Medium, about 500–700 MB a day: plus social media, photos and a few video calls. Around 5 GB for a week and 10 GB for two.",
            "Heavy, more than 1 GB a day: frequent video, long video calls or work. From 10 GB for a week and 20 GB or more for two.",
          ],
        },
        {
          title: "What uses the most",
          body: [
            "These are approximate figures. Actual use varies with the app, the quality and your phone.",
          ],
          list: [
            "Text messages and maps: very little, usually a few MB per hour.",
            "Social media with video: can exceed several hundred MB per hour.",
            "Standard-definition video: around 1 GB per hour. High definition: about 3 GB per hour.",
          ],
        },
        {
          title: "How to use less",
          body: [
            "Download maps and shows over Wi-Fi before you leave, lower the video quality and turn off automatic photo backups over mobile data.",
            "If you share your connection, whatever the other devices use comes out of the same plan.",
          ],
        },
        {
          title: "Check the days too",
          body: [
            "Your GB cover the plan's whole validity, not each day. Choose a duration that covers the full trip: the plan ends when the days run out, even with data left.",
          ],
        },
      ],
    },
    japan: {
      title: "Which eSIM should I buy for Japan?",
      description:
        "How to choose your eSIM for Japan: how much data to take, which days to cover and what to check before buying. With current plans and prices.",
      intro:
        "For one or two weeks in Japan, 10 GB is usually enough if you use maps, translation and social media daily. With light use, 3 or 5 GB may be enough.",
      destination: "japan",
      sections: [
        {
          title: "How much data to take to Japan",
          body: [
            "In Japan it is easy to rely on your phone: train routes, camera translation, bookings and payments. Those apps use little. Uploading video and watching content on long journeys is what adds up.",
          ],
          list: [
            "Up to 7 days with light use: 3 GB.",
            "7 to 15 days with medium use: 5 or 10 GB.",
            "More than 15 days, frequent video or a shared connection: 20 GB or more.",
          ],
        },
        {
          title: "Before you buy",
          body: [
            "Check that your phone supports eSIM and is unlocked. Some models sold in certain countries do not include it, even under the same name.",
            "Install the eSIM over Wi-Fi before you fly, and check in the plan details when its validity starts.",
          ],
        },
        {
          title: "When you land",
          body: [
            "Select the eSIM for mobile data and turn on its roaming. Keep roaming off on your usual line to avoid charges from your carrier.",
          ],
        },
      ],
    },
    usa: {
      title: "Which eSIM should I buy for the United States?",
      description:
        "Choose your eSIM for the United States by trip: city, road or parks. Recommended data, tips and plans with current prices.",
      intro:
        "For one or two weeks in the United States, 10 GB covers medium use. If you will drive for hours with music and maps, leave some margin.",
      destination: "united-states",
      sections: [
        {
          title: "How much data for your trip",
          body: ["Think about how long you will be away from Wi-Fi:"],
          list: [
            "City break: 3 to 5 GB.",
            "Two weeks or a road trip: 10 GB.",
            "Work, frequent video or a shared connection: 20 GB or more.",
          ],
        },
        {
          title: "Roads and national parks",
          body: [
            "Signal can disappear in rural areas, deserts and parks with any operator. Download offline maps and save your bookings before you set off.",
          ],
        },
        {
          title: "If you are also visiting Canada or Mexico",
          body: [
            "A country plan only works in the countries it covers. If you cross the border, look at regional plans and check the country list before buying.",
          ],
        },
        {
          title: "Calls and WhatsApp",
          body: [
            "These are data plans. You can keep using WhatsApp with your usual number: do not change it when the app asks.",
          ],
        },
      ],
    },
    europe: {
      title: "Which eSIM should I buy for Europe?",
      description:
        "Regional plan or single country? Learn how to choose your eSIM for Europe, how much data to take and which countries to check, with current prices.",
      intro:
        "If you are visiting two or more countries, a regional plan saves you changing eSIM at each border. If you are staying in one, compare its country plan too.",
      destination: "europe-33-areas",
      sections: [
        {
          title: "Regional or single country",
          body: [
            "A regional plan uses the same eSIM in every included country. Before buying, look for each country on your route in the coverage list, including layovers.",
            "Pay attention to the United Kingdom, Switzerland, Turkey and the Balkans: not every Europe plan includes them.",
          ],
        },
        {
          title: "How much data to take",
          body: ["For a route with several cities:"],
          list: [
            "One week with light use: 3 GB.",
            "Two weeks with medium use: 10 GB.",
            "A month, work or a shared connection: 20 GB or more.",
          ],
        },
        {
          title: "Crossing a border",
          body: [
            "Your phone will look for a network in the new country. Keep the eSIM's roaming on. If it takes a while to connect, turn airplane mode on and off.",
          ],
        },
      ],
    },
  },
};
