import { guideKeys, type GuideKey } from "./guide-routes.ts";
import type { Locale } from "./i18n";

type Section = { title: string; body: string[]; list?: string[] };
export type Guide = {
  title: string;
  description: string;
  intro: string;
  sections: Section[];
  /** Catalog slug whose published plans and prices are shown live. */
  destination?: string;
  /** Other catalog slugs worth comparing, linked with their current lowest price. */
  related?: string[];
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
    china: {
      title: "¿Qué eSIM comprar para China?",
      description:
        "Elige tu eSIM para China: cuántos GB llevar, qué pasa con Google y WhatsApp y cuándo te conviene un plan con Hong Kong y Macao. Con precios actualizados.",
      intro:
        "Para una o dos semanas en China, 10 GB cubren un uso medio con mapas, traductor y mensajes. Lo más importante es dejar la eSIM instalada antes de viajar.",
      destination: "china",
      related: [
        "hong-kong",
        "china-mainland-hk-macao",
        "china-mainland-and-japan-and-south-korea",
      ],
      sections: [
        {
          title: "¿Funcionan Google y WhatsApp?",
          body: [
            "En China continental, servicios como Google, WhatsApp, Instagram y YouTube están restringidos en las redes locales y en el wifi de hoteles, cafés y aeropuertos.",
            "Una eSIM de viaje puede conectarte a internet desde fuera de China continental. La ficha de cada plan indica esa salida en los datos técnicos, como IP. Con una salida en Singapur o Hong Kong, estas aplicaciones suelen funcionar con datos móviles, pero no podemos garantizar el acceso a un servicio concreto: las condiciones pueden cambiar.",
            "Si dependes de una aplicación para trabajar, pregúntanos antes de comprar y lleva una alternativa.",
          ],
        },
        {
          title: "Cuántos GB llevar a China",
          body: [
            "Cuenta con usar más datos móviles que en otros viajes si prefieres no depender del wifi del hotel.",
          ],
          list: [
            "Hasta una semana con uso ligero: 3 GB.",
            "De una a dos semanas con uso medio: 5 o 10 GB.",
            "Estancias largas, trabajo o video frecuente: 20 GB o más.",
          ],
        },
        {
          title: "Hong Kong y Macao van aparte",
          body: [
            "Un plan de China continental no incluye Hong Kong ni Macao, aunque estén a poca distancia. Si tu ruta pasa por allí, busca un plan que mencione los tres destinos en su cobertura.",
            "Si combinas China con Japón o Corea del Sur, compara también un plan conjunto.",
          ],
        },
        {
          title: "Antes de salir",
          body: [
            "Instala la eSIM con wifi antes de volar: una vez en China puede ser más difícil descargarla o recibir ayuda. La ficha del plan te dice cuándo empieza a contar la vigencia.",
          ],
          list: [
            "Comprueba que tu teléfono admite eSIM y está liberado. Muchos iPhone comprados en China continental no la incluyen.",
            "Descarga el mapa, el traductor y los idiomas que vayas a usar sin conexión.",
            "Prepara tus aplicaciones de pago y transporte mientras estás en casa.",
            "Guarda en papel o en una foto la dirección del hotel en chino.",
          ],
        },
      ],
    },
    germany: {
      title: "¿Qué eSIM comprar para Alemania?",
      description:
        "Guía para elegir tu eSIM para Alemania: cuántos GB llevar, plan nacional o de Europa y qué revisar si vas en tren. Con planes y precios actualizados.",
      intro:
        "Para una semana en Alemania con uso medio, 5 GB suelen bastar. Si te quedas dos semanas o vas a cruzar a otro país, compara 10 GB y los planes de Europa.",
      destination: "germany",
      related: ["europe-33-areas"],
      sections: [
        {
          title: "Plan de Alemania o de Europa",
          body: [
            "Si todo el viaje es en Alemania, empieza por el plan nacional. Si vas a pasar por Austria, Suiza, Francia, Países Bajos o Chequia, mira el regional: usas la misma eSIM al cruzar la frontera.",
            "Compara los dos precios aunque solo visites Alemania. En algunos tamaños, el plan de Europa puede costar lo mismo o menos.",
          ],
        },
        {
          title: "Cuántos GB llevar a Alemania",
          body: ["Elige según tus días y tu forma de usar el móvil:"],
          list: [
            "Una escapada a Berlín, Múnich o Hamburgo: de 1 a 3 GB.",
            "Una semana con mapas, redes y fotos: 5 GB.",
            "Dos semanas, varias ciudades o internet compartido: 10 GB o más.",
            "Un mes, estudios o trabajo: 20 GB o más.",
          ],
        },
        {
          title: "En tren y en carretera",
          body: [
            "La señal puede cortarse en túneles, zonas rurales y trayectos rápidos, con cualquier operador. Guarda el billete en el teléfono y descarga el mapa de cada ciudad antes de salir.",
            "Muchos trenes y estaciones ofrecen wifi. Sirve para descargar contenido y ahorrar datos, pero evita usarlo para operaciones bancarias.",
          ],
        },
        {
          title: "Ferias y Oktoberfest",
          body: [
            "Cuando se junta mucha gente, la red puede ir lenta aunque tengas cobertura. Acuerda un punto de encuentro con tu grupo y lleva las entradas descargadas.",
          ],
        },
      ],
    },
    ukIreland: {
      title: "¿Qué eSIM comprar para Reino Unido e Irlanda?",
      description:
        "Londres, Edimburgo, Belfast o Dublín: qué plan cubre cada lugar, cuándo elegir uno de Europa y cuántos GB llevar. Con precios actualizados.",
      intro:
        "Reino Unido e Irlanda son dos países y cada uno tiene su plan. Si visitas los dos, busca uno regional que incluya ambos en su cobertura.",
      destination: "united-kingdom",
      related: ["ireland", "europe-33-areas"],
      sections: [
        {
          title: "Qué plan cubre cada lugar",
          body: [
            "La confusión más común está en Irlanda del Norte, que forma parte de Reino Unido:",
          ],
          list: [
            "Londres, Mánchester, Edimburgo, Glasgow y Cardiff: plan de Reino Unido.",
            "Belfast y la Calzada de los Gigantes: plan de Reino Unido.",
            "Dublín, Galway, Cork y los acantilados de Moher: plan de Irlanda.",
          ],
        },
        {
          title: "Si visitas los dos países",
          body: [
            "Una eSIM regional evita cambiar de plan entre Londres y Dublín, o al ir de Dublín a Belfast. Abre la cobertura del plan de Europa y comprueba que aparecen Reino Unido e Irlanda: no todos los planes de Europa los incluyen.",
            "Cerca de la frontera entre Irlanda e Irlanda del Norte, el teléfono puede conectarse a una red del otro país. Si tu plan no lo cubre, te quedarás sin datos hasta que vuelva a la red correcta.",
          ],
        },
        {
          title: "Cuántos GB llevar",
          body: ["Depende de tus días y de cuánto te muevas:"],
          list: [
            "Un fin de semana en Londres, Edimburgo o Dublín: de 1 a 3 GB.",
            "Una semana con mapas, transporte y redes: 5 GB.",
            "Dos semanas o una ruta en coche: 10 GB.",
            "Estudios, trabajo o internet compartido: 20 GB o más.",
          ],
        },
        {
          title: "Tierras Altas, islas y costa oeste",
          body: [
            "En las Tierras Altas de Escocia, las islas y la costa oeste de Irlanda hay zonas sin señal, con cualquier operador. Descarga los mapas y avisa de tu ruta antes de salir a caminar o conducir.",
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
    china: {
      title: "Which eSIM should I buy for China?",
      description:
        "Choose your China eSIM: how much data to take, what happens with Google and WhatsApp, and when to add Hong Kong and Macao. With current prices.",
      intro:
        "For one or two weeks in China, 10 GB covers medium use with maps, translation and messages. The most important step is installing the eSIM before you travel.",
      destination: "china",
      related: [
        "hong-kong",
        "china-mainland-hk-macao",
        "china-mainland-and-japan-and-south-korea",
      ],
      sections: [
        {
          title: "Do Google and WhatsApp work?",
          body: [
            "In mainland China, services such as Google, WhatsApp, Instagram and YouTube are restricted on local networks and on hotel, café and airport Wi-Fi.",
            "A travel eSIM can connect you to the internet from outside mainland China. Each plan's page lists that exit point in its technical details, as the IP. With an exit in Singapore or Hong Kong, these apps usually work on mobile data, but we cannot guarantee access to a particular service: conditions can change.",
            "If you rely on an app for work, ask us before buying and have an alternative ready.",
          ],
        },
        {
          title: "How much data to take to China",
          body: [
            "Expect to use more mobile data than on other trips if you would rather not depend on hotel Wi-Fi.",
          ],
          list: [
            "Up to a week with light use: 3 GB.",
            "One to two weeks with medium use: 5 or 10 GB.",
            "Long stays, work or frequent video: 20 GB or more.",
          ],
        },
        {
          title: "Hong Kong and Macao are separate",
          body: [
            "A mainland China plan does not include Hong Kong or Macao, even though they are close by. If your route goes through them, look for a plan that lists all three in its coverage.",
            "If you are combining China with Japan or South Korea, compare a joint plan too.",
          ],
        },
        {
          title: "Before you leave",
          body: [
            "Install the eSIM on Wi-Fi before you fly: once in China it can be harder to download it or get help. The plan's page tells you when validity starts.",
          ],
          list: [
            "Check that your phone supports eSIM and is unlocked. Many iPhones bought in mainland China do not include it.",
            "Download your map, translator and languages for offline use.",
            "Set up your payment and transport apps while you are still at home.",
            "Keep your hotel's address in Chinese on paper or in a photo.",
          ],
        },
      ],
    },
    germany: {
      title: "Which eSIM should I buy for Germany?",
      description:
        "How to choose your Germany eSIM: how much data to take, country or Europe plan, and what to check if you travel by train. With current plans and prices.",
      intro:
        "For a week in Germany with medium use, 5 GB is usually enough. If you are staying two weeks or crossing into another country, compare 10 GB and the Europe plans.",
      destination: "germany",
      related: ["europe-33-areas"],
      sections: [
        {
          title: "Germany plan or Europe plan",
          body: [
            "If your whole trip is in Germany, start with the country plan. If you will pass through Austria, Switzerland, France, the Netherlands or Czechia, look at the regional one: you keep the same eSIM across the border.",
            "Compare both prices even if you are only visiting Germany. In some sizes, the Europe plan can cost the same or less.",
          ],
        },
        {
          title: "How much data to take to Germany",
          body: ["Choose by your days and how you use your phone:"],
          list: [
            "A short break in Berlin, Munich or Hamburg: 1 to 3 GB.",
            "A week with maps, social media and photos: 5 GB.",
            "Two weeks, several cities or a shared connection: 10 GB or more.",
            "A month, studies or work: 20 GB or more.",
          ],
        },
        {
          title: "On trains and on the road",
          body: [
            "Signal can drop in tunnels, rural areas and on fast routes, with any operator. Save your ticket on your phone and download each city's map before you set off.",
            "Many trains and stations offer Wi-Fi. It is useful for downloads and saving data, but avoid it for banking.",
          ],
        },
        {
          title: "Trade fairs and Oktoberfest",
          body: [
            "When a lot of people gather, the network can be slow even where you have coverage. Agree on a meeting point with your group and keep your tickets downloaded.",
          ],
        },
      ],
    },
    ukIreland: {
      title: "Which eSIM should I buy for the UK and Ireland?",
      description:
        "London, Edinburgh, Belfast or Dublin: which plan covers each place, when to choose a Europe plan and how much data to take. With current prices.",
      intro:
        "The United Kingdom and Ireland are two countries, each with its own plan. If you are visiting both, look for a regional one that lists both in its coverage.",
      destination: "united-kingdom",
      related: ["ireland", "europe-33-areas"],
      sections: [
        {
          title: "Which plan covers each place",
          body: [
            "The most common mix-up is Northern Ireland, which is part of the United Kingdom:",
          ],
          list: [
            "London, Manchester, Edinburgh, Glasgow and Cardiff: United Kingdom plan.",
            "Belfast and the Giant's Causeway: United Kingdom plan.",
            "Dublin, Galway, Cork and the Cliffs of Moher: Ireland plan.",
          ],
        },
        {
          title: "If you are visiting both countries",
          body: [
            "A regional eSIM saves you changing plans between London and Dublin, or when going from Dublin to Belfast. Open the Europe plan's coverage and check that the United Kingdom and Ireland are listed: not every Europe plan includes them.",
            "Near the border between Ireland and Northern Ireland, your phone may connect to a network in the other country. If your plan does not cover it, you will have no data until it returns to the right network.",
          ],
        },
        {
          title: "How much data to take",
          body: ["It depends on your days and how much you move around:"],
          list: [
            "A weekend in London, Edinburgh or Dublin: 1 to 3 GB.",
            "A week with maps, transport and social media: 5 GB.",
            "Two weeks or a road trip: 10 GB.",
            "Studies, work or a shared connection: 20 GB or more.",
          ],
        },
        {
          title: "Highlands, islands and the west coast",
          body: [
            "The Scottish Highlands, the islands and Ireland's west coast have areas with no signal, with any operator. Download your maps and tell someone your route before hiking or driving.",
          ],
        },
      ],
    },
  },
};

/** The guide to offer from a destination page: its own first, then one that compares it. */
export function guideForDestination(slug: string) {
  return (
    guideKeys.find((key) => guides.en[key].destination === slug) ??
    guideKeys.find((key) => guides.en[key].related?.includes(slug))
  );
}
