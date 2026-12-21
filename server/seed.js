'use strict';

const db = require('./db');

function iso(dateStr) {
  return new Date(`${dateStr}T09:00:00Z`).toISOString();
}

function buildSeed() {
  const ports = [
    /* Ports de départ d’expédition : c'est le port le plus proche du véhicule qui est retenu. */
    { id: 'port_antwerp', name: "Port d'Anvers", city: 'Anvers', country: 'Belgique', countryCode: 'BE', role: 'loading', lat: 51.2616, lng: 4.4024 },
    { id: 'port_hamburg', name: 'Port de Hambourg', city: 'Hambourg', country: 'Allemagne', countryCode: 'DE', role: 'loading', lat: 53.5413, lng: 9.9844 },
    /* Ports de déchargement desservis en Afrique de l'Ouest et centrale. */
    { id: 'port_douala', name: 'Port de Douala', city: 'Douala', country: 'Cameroun', countryCode: 'CM', role: 'discharge', lat: 4.0443, lng: 9.7005 },
    { id: 'port_lagos', name: 'Port de Lagos (Apapa)', city: 'Lagos', country: 'Nigeria', countryCode: 'NG', role: 'discharge', lat: 6.4478, lng: 3.3946 },
    { id: 'port_abidjan', name: "Port d'Abidjan", city: 'Abidjan', country: "Côte d'Ivoire", countryCode: 'CI', role: 'discharge', lat: 5.3, lng: -4.0333 },
    { id: 'port_cotonou', name: 'Port de Cotonou', city: 'Cotonou', country: 'Bénin', countryCode: 'BJ', role: 'discharge', lat: 6.3556, lng: 2.4264 },
    { id: 'port_lome', name: 'Port de Lomé', city: 'Lomé', country: 'Togo', countryCode: 'TG', role: 'discharge', lat: 6.1319, lng: 1.2333 },
    { id: 'port_dakar', name: 'Port de Dakar', city: 'Dakar', country: 'Sénégal', countryCode: 'SN', role: 'discharge', lat: 14.6928, lng: -17.4464 },
    { id: 'port_libreville', name: 'Port de Libreville', city: 'Libreville', country: 'Gabon', countryCode: 'GA', role: 'discharge', lat: 0.3939, lng: 9.4526 },
    { id: 'port_tema', name: 'Port de Tema', city: 'Tema', country: 'Ghana', countryCode: 'GH', role: 'discharge', lat: 5.6294, lng: 0.0094 },
    { id: 'port_conakry', name: 'Port de Conakry', city: 'Conakry', country: 'Guinée', countryCode: 'GN', role: 'discharge', lat: 9.515, lng: -13.7122 },
    { id: 'port_pointe_noire', name: 'Port de Pointe-Noire', city: 'Pointe-Noire', country: 'Congo', countryCode: 'CG', role: 'discharge', lat: -4.797, lng: 11.863 },
    { id: 'port_matadi', name: 'Port de Matadi', city: 'Matadi', country: 'RD Congo', countryCode: 'CD', role: 'discharge', lat: -5.8203, lng: 13.4496 },
    /* Destinations d’expédition du tarif officiel Travex (hors desserte régulière Anvers/Hambourg). */
    { id: 'port_banjul', name: 'Port de Banjul', city: 'Banjul', country: 'Gambie', countryCode: 'GM', role: 'discharge', lat: 13.4523, lng: -16.5778 },
    { id: 'port_bata', name: 'Port de Bata', city: 'Bata', country: 'Guinée équatoriale', countryCode: 'GQ', role: 'discharge', lat: 1.8627, lng: 9.7606 },
    { id: 'port_casablanca', name: 'Port de Casablanca', city: 'Casablanca', country: 'Maroc', countryCode: 'MA', role: 'discharge', lat: 33.605, lng: -7.595 },
    { id: 'port_conakry_transit', name: 'Conakry (Transit)', city: 'Conakry', country: 'Guinée', countryCode: 'GN', role: 'discharge', lat: 9.515, lng: -13.7122 },
    { id: 'port_dakar_transit', name: 'Dakar (Transit)', city: 'Dakar', country: 'Sénégal', countryCode: 'SN', role: 'discharge', lat: 14.6928, lng: -17.4464 },
    { id: 'port_freetown', name: 'Port de Freetown', city: 'Freetown', country: 'Sierra Leone', countryCode: 'SL', role: 'discharge', lat: 8.4657, lng: -13.2317 },
    { id: 'port_luanda', name: 'Port de Luanda', city: 'Luanda', country: 'Angola', countryCode: 'AO', role: 'discharge', lat: -8.8137, lng: 13.2302 },
    { id: 'port_malabo', name: 'Port de Malabo', city: 'Malabo', country: 'Guinée équatoriale', countryCode: 'GQ', role: 'discharge', lat: 3.7523, lng: 8.7378 },
    { id: 'port_monrovia', name: 'Port de Monrovia', city: 'Monrovia', country: 'Libéria', countryCode: 'LR', role: 'discharge', lat: 6.3156, lng: -10.8014 },
    { id: 'port_nouakchott', name: 'Port de Nouakchott', city: 'Nouakchott', country: 'Mauritanie', countryCode: 'MR', role: 'discharge', lat: 18.0834, lng: -16.0306 },
    { id: 'port_takoradi', name: 'Port de Takoradi', city: 'Takoradi', country: 'Ghana', countryCode: 'GH', role: 'discharge', lat: 4.905, lng: -1.762 },
  ];
  const departures = [
    { id: 'dep_atlantic', ship: 'MV Atlantic Star', fromPortId: 'port_antwerp', toPortId: 'port_douala', status: 'open', note: 'Voitures, 4x4 et engins' },
    { id: 'dep_hansa', ship: 'MV Hansa Pioneer', fromPortId: 'port_hamburg', toPortId: 'port_lagos', status: 'open', note: 'Tous véhicules, utilitaires et remorques' },
    { id: 'dep_provence', ship: 'MV Provence Express', fromPortId: 'port_hamburg', toPortId: 'port_abidjan', status: 'open', note: 'Véhicules et machinerie légère' },
    { id: 'dep_scheldt', ship: 'MV Scheldt Rover', fromPortId: 'port_antwerp', toPortId: 'port_cotonou', status: 'full', note: 'Complet — liste d’attente' },
    { id: 'dep_elbe', ship: 'MV Elbe Trader', fromPortId: 'port_hamburg', toPortId: 'port_lome', status: 'open', note: 'Expédition régulière' },
    { id: 'dep_thonet', ship: 'MV Thonét Bay', fromPortId: 'port_hamburg', toPortId: 'port_douala', status: 'open', note: 'Véhicules particuliers et 4x4' },
    { id: 'dep_waasland', ship: 'MV Waasland Star', fromPortId: 'port_antwerp', toPortId: 'port_tema', status: 'open', note: 'Véhicules et matériel roulant' },
    { id: 'dep_albana', ship: 'MV Albana Trader', fromPortId: 'port_hamburg', toPortId: 'port_dakar', status: 'open', note: 'Voitures, motos et engins' },
    { id: 'dep_rhone', ship: 'MV Rhône Express', fromPortId: 'port_antwerp', toPortId: 'port_matadi', status: 'open', note: 'Véhicules et marchandises roulantes' },
    { id: 'dep_helvetia', ship: 'MV Helvetia Bridge', fromPortId: 'port_antwerp', toPortId: 'port_libreville', status: 'open', note: 'Départ régulier Belgique → Gabon' },
    { id: 'dep_kongo', ship: 'MV Kongo Star', fromPortId: 'port_antwerp', toPortId: 'port_matadi', status: 'departed', note: 'Départ effectué' },
  ].map((d) => ({ ...d, createdAt: iso('2026-11-01') }));
  const containers = [
    {
      id: 'c20',
      name: 'Conteneur 20 pieds',
      shortName: '20 ft',
      description: 'Idéal pour un déménagement, du stockage compact ou une petite expédition. Fermé, sécurisé et facile à transporter.',
      dimensions: '6,06 × 2,44 × 2,59 m',
      volume: '33,2 m³',
      image: '/img/containers/20ft.jpg',
      active: true,
    },
    {
      id: 'c40',
      name: 'Conteneur 40 pieds',
      shortName: '40 ft',
      description: 'Le format le plus demandé pour le fret et le stockage. Deux fois la capacité d’un 20 pieds, avec une surface au sol maximale.',
      dimensions: '12,19 × 2,44 × 2,59 m',
      volume: '67,7 m³',
      image: '/img/containers/40ft.jpg',
      active: true,
    },
    {
      id: 'c40hc',
      name: 'Conteneur 40 pieds High Cube',
      shortName: '40 ft HC',
      description: 'Plus haut de 30 cm qu’un conteneur standard, il offre un volume accru pour les marchandises volumineuses.',
      dimensions: '12,19 × 2,44 × 2,90 m',
      volume: '76,4 m³',
      image: '/img/containers/40ft-hc.jpg',
      active: true,
    },
  ];

  const services = [
    { id: 'svc_dedouanement', name: 'Dédouanement & transit', icon: '🛃', description: 'Prise en charge des formalités douanières à l’import comme à l’export : documents, déclarations, suivi.', active: true },
    { id: 'svc_routier', name: 'Transport routier', icon: '🚛', description: 'Enlèvement de votre véhicule et acheminement jusqu’au port, partout en Afrique de l’Ouest et du Centre.', active: true },
    { id: 'svc_assurance', name: 'Assurance cargo', icon: '🛡️', description: 'Assurance ad valorem pour vos véhicules et marchandises, de la prise en charge jusqu’à la livraison.', active: true },
    { id: 'svc_groupage', name: 'Groupage & consolidation', icon: '📦', description: 'Regroupement de plusieurs expéditions pour réduire les coûts et optimiser le remplissage.', active: true },
  ];

  const sliders = [
    { id: 'slide4', src: '/img/slider/slide-camion.jpg?v=202', caption: 'Votre véhicule, notre engagement !', sub: 'De l’enlèvement chez le vendeur jusqu’au port d’arrivée de votre choix, TRAVEX s’occupe de tout. Obtenez votre cotation et passez commande en quelques clics !', order: 1 },
    { id: 'slide6', src: '/img/slider/slide-partenaires.jpg?v=202', caption: 'Nos partenaires', sub: 'Des compagnies maritimes de confiance', order: 2 },
    { id: 'slide7', src: '/img/slider/slide-conteneur.jpg?v=202', caption: 'Besoin d’un conteneur ?', sub: '20’, 40’, High Cube, Reefer ou NOR. Indiquez votre adresse de chargement et recevez votre cotation personnalisée sous 24 heures avec TRAVEX !', order: 3 },
    { id: 'slide8', src: '/img/slider/slide-groupage.jpg?v=202', caption: 'Groupage maritime en conteneur vers Douala !', sub: 'Expédiez vos cartons, meubles et marchandises diverses à partir de 700 €/m³, avec un transit de seulement 14 jours. Faites confiance à TRAVEX !', order: 4 },
    { id: 'slide9', src: '/img/slider/slide-fret-aerien.jpg?v=202', caption: 'Fret aérien – Douala ⇄ Europe !', sub: 'Vos enveloppes, petits colis et bagages accompagnés acheminés dans les deux sens, avec des départs réguliers tous les 2 jours. TRAVEX, votre liaison aérienne entre Douala et l’Europe !', order: 5 },
  ];

  const users = [
    {
      id: 'user_admin',
      name: 'Administrateur',
      email: 'admin@transit.app',
      phone: '+237600000001',
      passwordHash: db.hashPassword('admin123'),
      role: 'admin',
      active: true,
      language: 'fr',
      vehicles: [],
      containers: [],
      createdAt: iso('2026-01-10'),
    },
    {
      id: 'user_client',
      name: 'Awa Ngono',
      email: 'client@transit.app',
      phone: '+237699887766',
      passwordHash: db.hashPassword('client123'),
      role: 'client',
      active: true,
      language: 'fr',
      vehicles: [
        { id: 'veh_awa_1', brand: 'Toyota', model: 'Hilux', vin: 'MR0AB3CD200000001', type: 'Pick-up', year: 2021 },
      ],
      containers: [
        { id: 'ctr_awa_1', type: 'Conteneur 20 pieds', condition: 'occasion', notes: 'Livraison Douala' },
      ],
      createdAt: iso('2026-02-02'),
    },
  ];

  const quotes = [
    {
      id: 'q_seed_1',
      number: 'RR-2026-0001',
      type: 'roro',
      contact: { name: 'Jean-Paul Mbarga', phone: '+32460112233', email: 'jp.mbarga@gmail.com', city: 'Seraing', country: 'Belgique', address: 'Chaussée de la Sarte 45, 4100 Seraing, Belgique', recipientName: 'Awa Mbarga', recipientPhone: '+237655443322', recipientEmail: 'awa.mbarga@example.cm', recipientAddress: 'Quartier Bonabéri, Douala, Cameroun' },
      payload: {
        departureId: 'dep_atlantic',
        fromPortId: 'port_antwerp',
        toPortId: 'port_douala',
        ship: 'MV Atlantic Star',
        vehicle: { brand: 'Toyota', model: 'Land Cruiser', vin: 'JTEAB3CD300000001', type: '4x4', year: 2019 },
        destination: 'Douala, Cameroun',
        pickup: {
          mode: 'pickup',
          city: 'Seraing',
          country: 'Belgique',
          address: 'Jemeppe, Seraing',
          portId: 'port_antwerp',
          portName: "Port d'Anvers",
          automatic: true,
          distanceKm: 102.5,
          distanceMode: 'road',
          pricePerKm: 0.43,
          amount: 270.65,
          currency: 'EUR',
        },
      },
      distance: { km: 102.5, durationMin: 72, mode: 'road', from: { lat: 50.6033, lng: 5.4881, name: 'Seraing' }, to: { lat: 51.2616, lng: 4.4024, name: "Port d'Anvers" } },
      userId: null,
      status: 'quoted',
      adminResponse: { price: '2 450 000 FCFA', message: 'Cotation pour un Land Cruiser 2019, Anvers → Douala, départ du 5 décembre. Le prix inclut l’enlèvement à Seraing (227,00 € + 0,43 € × 101,5 km = 270,65 €), le fret maritime et les formalités portuaires.', respondedAt: iso('2026-11-18') },
      createdAt: iso('2026-11-17'),
      updatedAt: iso('2026-11-18'),
    },
    {
      id: 'q_seed_2',
      number: 'CT-2026-0001',
      type: 'container',
      contact: { name: 'Fatou Ndiaye', phone: '+221771234567', email: 'fatou.ndiaye@example.sn', city: 'Dakar', country: 'Sénégal', address: 'Liberté 6, Dakar, Sénégal', recipientName: 'Moussa Ndiaye', recipientPhone: '+221765001122', recipientEmail: 'moussa.ndiaye@example.sn', recipientAddress: 'Quartier Liberté 6, Dakar, Sénégal' },
      payload: {
        containerId: 'c40hc',
        containerName: 'Conteneur 40 pieds High Cube',
        quantity: 2,
        condition: 'neuf',
        delivery: { city: 'Dakar', country: 'Sénégal', address: 'Almadies, Dakar' },
        usage: 'Stockage de marchandises',
        desiredDate: '2026-12-15',
      },
      distance: { km: 18, durationMin: 35, mode: 'road', from: { lat: 14.7407, lng: -17.5102, name: 'Almadies, Dakar' }, to: { lat: 14.6928, lng: -17.4464, name: 'Port de Dakar' } },
      userId: null,
      status: 'received',
      adminResponse: null,
      createdAt: iso('2026-11-20'),
      updatedAt: iso('2026-11-20'),
    },
    {
      id: 'q_seed_3',
      number: 'SV-2026-0001',
      type: 'service',
      contact: { name: 'Kofi Mensah', phone: '+233244556677', email: 'kofi.mensah@example.gh', city: 'Tema', country: 'Ghana', address: 'Tema Community 1, Ghana', recipientName: 'Kofi Mensah (lui-même)', recipientPhone: '+233244556677', recipientEmail: 'kofi.mensah@example.gh', recipientAddress: 'Tema Community 1, Ghana' },
      payload: {
        serviceId: 'svc_dedouanement',
        serviceName: 'Dédouanement & transit',
        city: 'Tema',
        country: 'Ghana',
        details: 'Déclaration d’un véhicule importé par Hambourg. Merci de me communiquer les pièces nécessaires.',
      },
      distance: null,
      userId: null,
      status: 'processing',
      adminResponse: null,
      createdAt: iso('2026-11-21'),
      updatedAt: iso('2026-11-22'),
    },
    {
      id: 'q_seed_4',
      number: 'RR-2026-0002',
      type: 'roro',
      contact: { name: 'Awa Ngono', phone: '+237699887766', email: 'client@transit.app', city: 'Namur', country: 'Belgique', address: 'Rue Basse Marcelle 27, 5100 Wépion, Namur, Belgique', recipientName: 'Serge Ngono', recipientPhone: '+237698112233', recipientEmail: 'serge.ngono@example.cm', recipientAddress: 'Bonabéri, Douala, Cameroun' },
      payload: {
        departureId: 'dep_atlantic',
        fromPortId: 'port_antwerp',
        toPortId: 'port_douala',
        ship: 'MV Atlantic Star',
        vehicle: { brand: 'Toyota', model: 'Hilux', vin: 'MR0AB3CD200000001', type: 'Pick-up', year: 2021 },
        destination: 'Douala, Cameroun',
        pickup: {
          mode: 'dropoff',
          city: 'Namur',
          country: 'Belgique',
          address: 'Wépion, Namur',
          portId: 'port_antwerp',
          portName: "Port d'Anvers",
          automatic: true,
          distanceKm: 89.4,
          distanceMode: 'road',
          pricePerKm: 0.43,
          amount: null,
          currency: 'EUR',
        },
      },
      distance: { km: 89.4, durationMin: 66, mode: 'road', from: { lat: 50.4633, lng: 4.8821, name: 'Namur' }, to: { lat: 51.2616, lng: 4.4024, name: "Port d'Anvers" } },
      userId: 'user_client',
      status: 'accepted',
      adminResponse: { price: '1 980 000 FCFA', message: 'Cotation confirmée pour le Hilux 2021, départ du 5 décembre. Vous déposez le véhicule au terminal d’Anvers avant le 1er décembre : aucun frais d’enlèvement.', respondedAt: iso('2026-11-19') },
      createdAt: iso('2026-11-16'),
      updatedAt: iso('2026-11-19'),
    },
    {
      id: 'q_seed_5',
      number: 'CT-2026-0002',
      type: 'container',
      contact: { name: 'Awa Ngono', phone: '+237699887766', email: 'client@transit.app', city: 'Douala', country: 'Cameroun' },
      payload: {
        containerId: 'c20',
        containerName: 'Conteneur 20 pieds',
        quantity: 1,
        condition: 'occasion',
        delivery: { city: 'Douala', country: 'Cameroun', address: 'Bonabéri, Douala' },
        usage: 'Stockage',
        desiredDate: '2026-12-01',
      },
      distance: { km: 9, durationMin: 25, mode: 'road', from: { lat: 4.0705, lng: 9.6695, name: 'Bonabéri, Douala' }, to: { lat: 4.0443, lng: 9.7005, name: 'Port de Douala' } },
      userId: 'user_client',
      status: 'refused',
      adminResponse: { price: '', message: 'Nous n’avons plus de 20 pieds d’occasion disponibles avant janvier. Nous vous proposons un 20 pieds neuf ou un 40 pieds.', respondedAt: iso('2026-11-17') },
      createdAt: iso('2026-11-15'),
      updatedAt: iso('2026-11-17'),
    },
    {
      id: 'q_seed_6',
      number: 'RR-2026-0003',
      type: 'roro',
      contact: { name: 'Ibrahim Sow', phone: '+224621234567', email: 'ibrahim.sow@example.gn', city: 'Essen', country: 'Allemagne', address: 'Rüttenscheider Straße 12, 45128 Essen, Allemagne', recipientName: 'Mamadou Sow', recipientPhone: '+224620334455', recipientEmail: 'mamadou.sow@example.gn', recipientAddress: 'Quartier Dixinn, Conakry, Guinée' },
      payload: {
        departureId: 'dep_elbe',
        fromPortId: 'port_hamburg',
        toPortId: 'port_lome',
        ship: 'MV Elbe Trader',
        vehicle: { brand: 'Mercedes-Benz', model: 'Sprinter', vin: 'WDB906CD300000002', type: 'Utilitaire', year: 2018 },
        destination: 'Lomé, Togo',
        pickup: {
          mode: 'pickup',
          city: 'Essen',
          country: 'Allemagne',
          address: 'Rüttenscheid, Essen',
          portId: 'port_hamburg',
          portName: 'Port de Hambourg',
          automatic: true,
          distanceKm: 58.7,
          distanceMode: 'road',
          pricePerKm: 0.43,
          amount: 251.81,
          currency: 'EUR',
        },
      },
      distance: { km: 58.7, durationMin: 48, mode: 'road', from: { lat: 51.4511, lng: 7.0116, name: 'Essen' }, to: { lat: 53.5413, lng: 9.9844, name: 'Port de Hambourg' } },
      userId: null,
      status: 'received',
      adminResponse: null,
      createdAt: iso('2026-11-23'),
      updatedAt: iso('2026-11-23'),
    },
  ];

  const notifications = [
    {
      id: 'notif_1',
      userId: null,
      kind: 'new_quote',
      title: 'Nouvelle demande RR-2026-0003',
      message: 'Ibrahim Sow — Expédition, Conakry → Anvers',
      quoteId: 'q_seed_6',
      read: false,
      createdAt: iso('2026-11-23'),
    },
    {
      id: 'notif_2',
      userId: null,
      kind: 'new_quote',
      title: 'Nouvelle demande CT-2026-0001',
      message: 'Fatou Ndiaye — Conteneur, 2 × 40 ft HC',
      quoteId: 'q_seed_2',
      read: false,
      createdAt: iso('2026-11-20'),
    },
    {
      id: 'notif_3',
      userId: 'user_client',
      kind: 'quote_response',
      title: 'Réponse à votre demande RR-2026-0002',
      message: 'Votre cotation a été acceptée.',
      quoteId: 'q_seed_4',
      read: true,
      createdAt: iso('2026-11-19'),
    },
  ];

  return {
    users,
    sessions: [],
    ports,
    departures,
    containers,
    sliders,
    services,
    quotes,
    notifications,
    counters: { roro: 3, container: 2, service: 1 },
    meta: { createdAt: new Date().toISOString(), seededAt: new Date().toISOString(), version: 1 },
  };
}

function seedIfEmpty() {
  const current = db.load();
  if (current.users.length || current.ports.length) return false;
  const seed = buildSeed();
  const data = db.load();
  Object.assign(data, seed);
  db.save();
  return true;
}

function resetAndSeed() {
  const seed = buildSeed();
  const data = db.load();
  Object.assign(data, seed);
  db.save();
  return true;
}

module.exports = { seedIfEmpty, resetAndSeed, buildSeed };
