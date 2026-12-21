const sectionIds = ['duplex', 'ski', 'rules', 'food', 'outings', 'departure'];

const guideCopy = {
  fr: [
    ['Le duplex et ses équipements', [
      ['Au rez-de-chaussée', 'Cuisine ouverte avec four, micro-ondes, réfrigérateur, lave-vaisselle et lave-linge.', 'Nespresso, bouilloire, grille-pain et appareils à raclette et à fondue.', 'Au salon : Smart TV, Wi-Fi, livres et jeux de société.'],
      ['À l’étage', 'Une chambre avec lit double, un espace nuit séparé avec un lit superposé pour deux personnes et une salle de bain avec baignoire.', 'Les escaliers sont raides. Surveillez les jeunes enfants. Le lit du haut est déconseillé aux moins de six ans.'],
      ['Linge, chauffage et eau chaude', 'Le linge de lit et les serviettes sont fournis.', 'Les radiateurs sont pilotés à distance. Pour votre confort, évitez de les manipuler. Laissez-les en mode fil pilote (P), avec le réglage de température au maximum.', 'Pour maintenir la température souhaitée, le thermostat alterne entre chauffe et mode hors-gel dans le salon et la chambre principale. Dans la chambre des enfants et la salle de bain, il alterne entre marche et arrêt. Ces changements sont automatiques.', 'Si vous êtes quatre, espacez les douches.'],
    ]],
    ['Stationnement et matériel de ski', [
      ['Stationnement', 'Vous pouvez vous arrêter le temps de décharger les bagages.', 'Le logement ne dispose pas de parking privatif. Vous trouverez des places gratuites dans les rues voisines et près des thermes, des Bains du Rocher et de la patinoire.'],
      ['Casier à skis · 8 h à 19 h', 'En saison de ski, déposez skis, chaussures et casques dans le casier privatif séchant, au pied des télécabines. Comptez environ sept minutes à pied depuis le duplex.'],
    ]],
    ['Règles de la maison et tri', [
      ['Dans le duplex', 'Logement non-fumeur. Les animaux et les fêtes ne sont pas admis.', 'Le matériel de ski reste dans le casier.'],
      ['Déchets et recyclage', 'Déposez ordures ménagères, emballages recyclables et verre dans les conteneurs rue de la Raillère.'],
    ]],
    ['Nos adresses à Cauterets', [
      ['À table', 'La Bonne Franquette, La Ferme Basque, L’Abri du Benques et Natural Takka.', 'Pizzeria Giovanni et Le Chalet des Pyrénées. Pour une tourte, passez chez Gillou.'],
      ['Brunch et boissons', 'Mökki Coffee & Brunch, Maison Alix, La Taverne et La Pique Longue.', 'Vérifiez les horaires avant de vous déplacer.'],
    ]],
    ['Cauterets en toute saison', [
      ['En montagne', 'Pont d’Espagne et lac de Gaube, chemin des Cascades et crêtes du Lys.', 'En hiver, ski de fond et raquettes au plateau du Clot.'],
      ['Au village', 'Bains du Rocher, Halles, patinoire et berlingots de Cauterets.', 'Consultez l’Office de tourisme pour vérifier les ouvertures, la météo et l’état des itinéraires.'],
    ]],
    ['Avant de partir', [
      ['Départ au plus tard à 10 h', 'Le ménage de fin de séjour est inclus.'],
      ['Liste de départ', 'Videz le lave-vaisselle et les poubelles.', 'Déposez les serviettes au sol dans la salle de bain et les draps au pied des lits.', 'Remettez les meubles en place et laissez le duplex rangé.', 'Laissez les radiateurs allumés. Si vous avez modifié leurs réglages, remettez-les en mode fil pilote (P), avec le réglage de température au maximum.', 'Récupérez votre matériel au casier à skis.'],
    ]],
  ],
  en: [
    ['The duplex and its amenities', [
      ['Downstairs', 'Open kitchen with an oven, microwave, fridge, dishwasher and washing machine.', 'Nespresso machine, kettle, toaster, raclette grill and fondue set.', 'The living room has a smart TV, Wi-Fi, books and board games.'],
      ['Upstairs', 'A double bedroom, a separate sleeping area with bunk beds and a bathroom with a bathtub.', 'The stairs are steep, so keep an eye on young children. The top bunk is unsuitable for children under six.'],
      ['Linen, heating and hot water', 'Bed linen and towels are provided.', 'The radiators are controlled remotely. For your comfort, avoid changing the settings. Leave them in pilot wire mode (P) with the temperature setting at maximum.', 'To maintain the target room temperature, the thermostat cycles the living room and main bedroom radiators between heating and frost protection. In the children’s bedroom and bathroom, it switches the radiators on and off automatically.', 'Space out showers if there are four of you.'],
    ]],
    ['Parking and ski equipment', [
      ['Parking', 'You can stop briefly to unload your bags.', 'The duplex has no private parking. Free parking is available in nearby streets and near the thermal baths, Bains du Rocher and ice rink.'],
      ['Ski locker · 8 am to 7 pm', 'During ski season, leave skis, boots and helmets in the private drying locker at the foot of the gondola, about a seven-minute walk away.'],
    ]],
    ['House rules and recycling', [
      ['In the duplex', 'The duplex is smoke-free. Pets and parties are prohibited.', 'Please keep ski equipment in the locker.'],
      ['Rubbish and recycling', 'Take household rubbish, recycling and glass to the collection points on Rue de la Raillère.'],
    ]],
    ['Where to eat and drink', [
      ['Eating out', 'La Bonne Franquette, La Ferme Basque, L’Abri du Benques and Natural Takka.', 'Pizzeria Giovanni and Le Chalet des Pyrénées. Stop by Chez Gillou for a traditional tourte.'],
      ['Brunch and drinks', 'Mökki Coffee & Brunch, Maison Alix, La Taverne and La Pique Longue.', 'Check opening hours before you go.'],
    ]],
    ['Cauterets in every season', [
      ['In the mountains', 'Pont d’Espagne and Lac de Gaube, the waterfall trail and the Lys ridges.', 'In winter, try cross-country skiing or snowshoeing on the Plateau du Clot.'],
      ['In the village', 'Visit the Bains du Rocher spa, the market hall or the ice rink, and try the local berlingot sweets.', 'Ask the tourist office about opening times, weather and trail conditions.'],
    ]],
    ['Before you leave', [
      ['Check-out by 10 am', 'End-of-stay cleaning is included.'],
      ['Check-out list', 'Empty the dishwasher and take out the rubbish.', 'Leave the towels on the bathroom floor and the sheets at the foot of the beds.', 'Put furniture back and leave the duplex tidy.', 'Leave the radiators on. If you changed their settings, restore pilot wire mode (P) and set the temperature control to maximum.', 'Collect your equipment from the ski locker.'],
    ]],
  ],
  es: [
    ['El dúplex y su equipamiento', [
      ['Planta baja', 'Cocina abierta con horno, microondas, frigorífico, lavavajillas y lavadora.', 'Cafetera Nespresso, hervidor, tostadora y aparatos para raclette y fondue.', 'El salón tiene Smart TV, wifi, libros y juegos de mesa.'],
      ['Planta superior', 'Un dormitorio con cama doble, una zona separada con literas y un baño con bañera.', 'Las escaleras son empinadas. Vigile a los niños pequeños. La litera superior no se recomienda para menores de seis años.'],
      ['Ropa de cama, calefacción y agua caliente', 'Se proporcionan sábanas y toallas.', 'Los radiadores se controlan a distancia. Para mayor confort, evite manipularlos. Déjelos en modo hilo piloto (P) con el ajuste de temperatura al máximo.', 'Para mantener la temperatura deseada, el termostato alterna entre calefacción y modo antihielo en el salón y el dormitorio principal. En el dormitorio infantil y el baño, enciende y apaga los radiadores automáticamente.', 'Espacie las duchas si son cuatro personas.'],
    ]],
    ['Aparcamiento y material de esquí', [
      ['Aparcamiento', 'Puede detenerse brevemente para descargar el equipaje.', 'El dúplex no dispone de aparcamiento privado. Hay plazas gratuitas en las calles cercanas y junto a las termas, los Bains du Rocher y la pista de hielo.'],
      ['Taquilla de esquí · de 8:00 a 19:00', 'En temporada de esquí, deje los esquís, las botas y los cascos en la taquilla privada con secado, al pie del telecabina. Está a unos siete minutos a pie.'],
    ]],
    ['Normas de la casa y reciclaje', [
      ['En el dúplex', 'Está prohibido fumar. No se admiten animales ni fiestas.', 'Deje el material de esquí en la taquilla.'],
      ['Residuos y reciclaje', 'Deposite los residuos domésticos, los envases reciclables y el vidrio en los contenedores de la rue de la Raillère.'],
    ]],
    ['Dónde comer y tomar algo', [
      ['Para comer', 'La Bonne Franquette, La Ferme Basque, L’Abri du Benques y Natural Takka.', 'Pizzeria Giovanni y Le Chalet des Pyrénées. En Chez Gillou puede probar la tourte tradicional.'],
      ['Brunch y bebidas', 'Mökki Coffee & Brunch, Maison Alix, La Taverne y La Pique Longue.', 'Consulte los horarios antes de ir.'],
    ]],
    ['Cauterets en todas las estaciones', [
      ['En la montaña', 'Pont d’Espagne y lago de Gaube, sendero de las cascadas y crestas de Lys.', 'En invierno, esquí de fondo y raquetas en la meseta de Clot.'],
      ['En el pueblo', 'Visite el balneario Bains du Rocher, el mercado cubierto o la pista de hielo y pruebe los caramelos berlingots.', 'Consulte a la oficina de turismo sobre horarios, meteorología y estado de los senderos.'],
    ]],
    ['Antes de salir', [
      ['Salida hasta las 10:00', 'La limpieza final está incluida.'],
      ['Lista de salida', 'Vacíe el lavavajillas y saque la basura.', 'Deje las toallas en el suelo del baño y las sábanas a los pies de las camas.', 'Coloque los muebles en su sitio y deje el dúplex ordenado.', 'Deje los radiadores encendidos. Si ha cambiado sus ajustes, vuelva a ponerlos en modo hilo piloto (P) con el ajuste de temperatura al máximo.', 'Recoja el material de la taquilla de esquí.'],
    ]],
  ],
};

export const stayGuide = Object.fromEntries(Object.entries(guideCopy).map(([locale, sections]) => [
  locale,
  sections.map(([title, groups], index) => ({ id: sectionIds[index], title, groups })),
]));
