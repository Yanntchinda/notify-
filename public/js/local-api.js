'use strict';

/*
 * Backend LOCAL — simulation complète, hors ligne, sans serveur.
 *
 * Utilisé quand l'application est installée (APK/iOS) ou ouverte sans réseau
 * et qu'aucun backend (Node / Supabase) n'est joignable : chaque route de
 * l'API est alors résolue en local, avec persistance dans localStorage.
 *
 * ⚠️  Démonstration uniquement :
 *    - mots de passe « hachés » avec une empreinte NON cryptographique,
 *    - données confinées au téléphone/navigateur, aucune synchronisation,
 *    - comptes pré-provisionnés : admin@transit.app / admin123 (admin),
 *      client@transit.app / client123 (client).
 */
window.T = window.T || {};
T.localApi = (() => {
  const isAvailableContent = T.isAvailableContent;
  const isAvailableSlider = T.isAvailableSlider;
  const DB_KEY = 'travex_local_db_v1';
  const SESSION_KEY = 'travex_local_session';
  const YEAR = new Date().getFullYear();
  const iso = (value) => value || new Date().toISOString();
  const now = () => iso();
  const uid = (prefix) => `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36)}`;
  const str = (value, max = 200) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
  const normEmail = (value) => str(value, 120).toLowerCase();
  const normPhone = (value) => str(value, 40).replace(/[^\d+]/g, '');
  const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value || '');
  const toNum = (value, min, max, fallback = null) => {
    const n = Number(value);
    return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 10) / 10 : fallback;
  };
  const fail = (message, status) => {
    const error = new Error(message);
    error.status = status || 400;
    return error;
  };
  /* Empreinte NON cryptographique (simulation locale uniquement). */
  const hash = (value) => {
    let h1 = 5381, h2 = 52711;
    const s = String(value);
    for (let i = 0; i < s.length; i += 1) {
      const c = s.charCodeAt(i);
      h1 = ((h1 << 5) + h1 + c) >>> 0;
      h2 = ((h2 << 5) + h2 + c) >>> 0;
    }
    return `${h1.toString(16)}${h2.toString(16)}${s.length}`;
  };
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const publicUser = (user) => {
    if (!user) return null;
    const { passwordHash, resetToken, resetTokenExpires, ...pub } = user;
    return clone(pub);
  };

  function load() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }
  function save(db) {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch (err) {
      throw fail('Stockage local plein — supprimez quelques photos.', 507);
    }
  }
  function getSession() {
    try { return localStorage.getItem(SESSION_KEY) || null; } catch (err) { return null; }
  }
  function setSession(id) {
    try {
      if (id) localStorage.setItem(SESSION_KEY, id);
      else localStorage.removeItem(SESSION_KEY);
    } catch (err) { /* hors contrainte */ }
  }

  const SAMPLE_QUOTES = () => [
    {
      id: 'local_q1', number: `RR-${YEAR}-0001`, type: 'roro',
      contact: { name: 'Jean-Paul Mbarga', phone: '+32460112233', email: 'jp.mbarga@gmail.com', city: 'Seraing', country: 'Belgique', address: 'Chaussée de la Sarte 45, 4100 Seraing, Belgique', recipientName: 'Awa Mbarga', recipientPhone: '+237655443322', recipientEmail: 'awa.mbarga@example.cm', recipientAddress: 'Quartier Bonabéri, Douala, Cameroun' },
      payload: {
        vehicle: { brand: 'Toyota', model: 'Land Cruiser', vin: 'MR0AB3CD200000001', type: 'SUV', year: 2019, dimensions: { length: 4.9, width: 1.9, height: 1.9 } },
        category: 'car', quoteMode: 'estimate', roroRate: 2450, destinationName: 'Douala (Cameroun)',
        toPortId: 'port_douala', fromPortId: 'port_antwerp',
        pickup: { mode: 'pickup', city: 'Seraing', country: 'Belgique', address: 'Seraing', portId: 'port_antwerp', portName: "Port d'Anvers", automatic: true, distanceKm: 102.5, distanceMode: 'road', pricePerKm: 0.43, amount: 270.65, currency: 'EUR' },
      },
      distance: { km: 102.5, durationMin: 72, mode: 'road', from: { lat: 50.6033, lng: 5.4881, name: 'Seraing' }, to: { lat: 51.2616, lng: 4.4024, name: "Port d'Anvers" } },
      userId: null, status: 'quoted',
      adminResponse: { price: '2 450 000 FCFA', message: 'Cotation pour un Land Cruiser 2019, Anvers → Douala, départ du 5 décembre.', respondedAt: iso('2026-11-18T10:15:00.000Z') },
      createdAt: iso('2026-11-17T09:00:00.000Z'), updatedAt: iso('2026-11-18T10:15:00.000Z'),
    },
    {
      id: 'local_q2', number: `RR-${YEAR}-0002`, type: 'roro',
      contact: { name: 'Awa Ngono', phone: '+237699887766', email: 'client@transit.app', city: 'Namur', country: 'Belgique', address: 'Rue Basse Marcelle 27, 5100 Wépion, Namur, Belgique', recipientName: 'Serge Ngono', recipientPhone: '+237698112233', recipientEmail: 'serge.ngono@example.cm', recipientAddress: 'Bonabéri, Douala, Cameroun' },
      payload: {
        vehicle: { brand: 'Toyota', model: 'Hilux', vin: 'MR0AB3CD200000002', type: 'Pick-up', year: 2021, dimensions: { length: 5.2, width: 1.85, height: 1.8 } },
        category: 'car', quoteMode: 'estimate', roroRate: 1980, destinationName: 'Douala (Cameroun)',
        toPortId: 'port_douala', fromPortId: 'port_antwerp',
        pickup: { mode: 'dropoff' },
      },
      distance: null,
      userId: 'local_client', status: 'accepted',
      adminResponse: { price: '1 980 000 FCFA', message: 'Cotation confirmée pour le Hilux 2021, départ du 5 décembre.', respondedAt: iso('2026-11-19T08:30:00.000Z') },
      createdAt: iso('2026-11-16T08:00:00.000Z'), updatedAt: iso('2026-11-19T08:30:00.000Z'),
    },
  ];

  async function seedDb() {
    const seeded = {
      seq: { RR: 2, CT: 2, SV: 2 },
      users: [
        { id: 'local_admin', name: 'Administrateur', email: 'admin@transit.app', phone: '+237600000001', passwordHash: hash('admin123'), role: 'admin', active: true, language: 'fr', vehicles: [], containers: [], createdAt: iso('2026-01-10T08:00:00.000Z') },
        { id: 'local_client', name: 'Awa Ngono', email: 'client@transit.app', phone: '+237699887766', passwordHash: hash('client123'), role: 'client', active: true, language: 'fr', vehicles: [{ id: 'veh_awa_1', brand: 'Toyota', model: 'Hilux', vin: 'MR0AB3CD200000001', type: 'Pick-up', year: 2021 }], containers: [{ id: 'ctr_awa_1', type: 'Conteneur 20 pieds', condition: 'occasion', notes: 'Livraison Douala' }], createdAt: iso('2026-02-01T08:00:00.000Z') },
      ],
      quotes: SAMPLE_QUOTES(),
      notifications: [
        { id: 'local_n1', userId: null, kind: 'new_quote', title: `Nouvelle demande RR-${YEAR}-0002`, message: 'Awa Ngono — Expédition', quoteId: 'local_q2', read: false, createdAt: iso('2026-11-16T08:00:30.000Z') },
      ],
      pendingResets: [],
      sliders: [], departures: [], ports: [], containers: [], services: [],
    };
    try {
      const response = await fetch('/data/demo-content.json');
      const content = await response.json();
      seeded.sliders = content.sliders || [];
      seeded.departures = content.departures || [];
      seeded.ports = content.ports || [];
      seeded.containers = content.containers || [];
      seeded.services = content.services || [];
    } catch (err) {
      /* catalogues vides — le reste fonctionne quand même */
    }
    save(seeded);
    return seeded;
  }
  let seedPromise = null;
  function ensureDb() {
    const existing = load();
    if (existing) return Promise.resolve(existing);
    if (!seedPromise) seedPromise = seedDb();
    return seedPromise;
  }
  function pushNotification(db, userId, kind, title, message, quoteId) {
    db.notifications.unshift({ id: uid('notif'), userId: userId || null, kind, title, message, quoteId: quoteId || null, read: false, createdAt: now() });
    if (db.notifications.length > 500) db.notifications.length = 500;
  }
  function saveRefsFromQuote(user, type, payload) {
    if (!user || type !== 'roro' || !payload || !payload.vehicle) return;
    const v = payload.vehicle;
    user.vehicles = user.vehicles || [];
    const exists = user.vehicles.some((x) => (x.vin && v.vin && x.vin === v.vin) || (x.brand === v.brand && x.model === v.model));
    if (!exists && (v.brand || v.model)) {
      user.vehicles.unshift({ id: uid('veh'), brand: str(v.brand, 60), model: str(v.model, 60), vin: str(v.vin, 40), type: str(v.type, 40), year: str(v.year, 10) });
    }
  }
  function nextNumber(db, type) {
    const prefix = { roro: 'RR', container: 'CT', service: 'SV' }[type] || 'SV';
    const seq = (db.seq && db.seq[prefix]) || 0;
    db.seq = db.seq || { RR: 0, CT: 0, SV: 0 };
    db.seq[prefix] = seq + 1;
    return `${prefix}-${YEAR}-${String(seq + 1).padStart(4, '0')}`;
  }
  function requireAuth(db) {
    const id = getSession();
    const user = id ? db.users.find((u) => u.id === id) : null;
    if (!user) throw fail('Connexion requise', 401);
    return user;
  }
  function requireAdmin(db) {
    const user = requireAuth(db);
    if (user.role !== 'admin') throw fail('Accès réservé à l’administrateur', 403);
    return user;
  }
  const route = (pattern) => (path) => {
    const match = new RegExp(`^${pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`).exec(path);
    return match ? match.groups || {} : null;
  };
  const VALID_STATUS = ['received', 'processing', 'quoted', 'accepted', 'refused'];

  /* ------------------------------ Routes ------------------------------ */
  async function request(method, url, body) {
    const parsed = new URL(url, 'http://local');
    const path = parsed.pathname;
    const query = parsed.searchParams;
    if (method === 'POST' && path === '/api/quotes') throw fail('Connexion Internet et serveur requis pour envoyer une cotation.', 503);
    const db = await ensureDb();
    const data = (b) => b || {};
    const match = (pattern) => route(pattern)(path);

    /* Auth */
    if (method === 'GET' && path === '/api/auth/me') {
      const id = getSession();
      const user = id ? db.users.find((u) => u.id === id) : null;
      return { user: publicUser(user) };
    }
    if (method === 'POST' && path === '/api/auth/register') {
      const payload = data(body);
      const name = str(payload.name, 80);
      const email = normEmail(payload.email);
      const phone = normPhone(payload.phone);
      const password = String(payload.password || '');
      if (!name) throw fail('Le nom est obligatoire');
      if (!email && !phone) throw fail('Indiquez un e-mail ou un numéro de téléphone');
      if (email && !isEmail(email)) throw fail('Adresse e-mail invalide');
      if (phone && phone.replace(/\D/g, '').length < 8) throw fail('Numéro de téléphone invalide');
      if (password.length < 6) throw fail('Le mot de passe doit contenir au moins 6 caractères');
      if (email && db.users.some((u) => u.email === email)) throw fail('Un compte existe déjà avec cet e-mail', 409);
      if (phone && db.users.some((u) => u.phone === phone)) throw fail('Un compte existe déjà avec ce numéro', 409);
      const user = { id: uid('user'), name, email, phone, passwordHash: hash(password), role: 'client', active: true, language: 'fr', vehicles: [], containers: [], createdAt: now() };
      db.users.push(user);
      let attached = 0;
      for (const quote of db.quotes) {
        if (quote.userId) continue;
        const matches = (email && quote.contact && quote.contact.email === email) || (phone && quote.contact && quote.contact.phone === phone);
        if (matches) { quote.userId = user.id; saveRefsFromQuote(user, quote.type, quote.payload); attached += 1; }
      }
      save(db);
      setSession(user.id);
      return { ok: true, user: publicUser(user), attachedQuotes: attached };
    }
    if (method === 'POST' && path === '/api/auth/login') {
      const payload = data(body);
      const identifier = str(payload.identifier, 120);
      const password = String(payload.password || '');
      const email = normEmail(identifier);
      const phone = normPhone(identifier);
      const user = db.users.find((u) => (email && u.email === email) || (phone && u.phone === phone));
      if (!user || user.passwordHash !== hash(password)) throw fail('Identifiants incorrects', 401);
      if (user.active === false) throw fail('Ce compte est désactivé', 403);
      setSession(user.id);
      return { ok: true, user: publicUser(user) };
    }
    if (method === 'POST' && path === '/api/auth/logout') { setSession(null); return { ok: true }; }
    if (method === 'POST' && path === '/api/auth/forgot') {
      const payload = data(body);
      const identifier = str(payload.identifier, 120);
      const email = normEmail(identifier);
      const phone = normPhone(identifier);
      const user = db.users.find((u) => (email && u.email === email) || (phone && u.phone === phone));
      if (user) {
        const token = `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
        db.pendingResets = (db.pendingResets || []).filter((p) => p.userId !== user.id);
        db.pendingResets.push({ token, userId: user.id, expires: Date.now() + 60 * 60 * 1000 });
        save(db);
        try { console.info(`🔗 Lien de réinitialisation (simulation locale) : #/reset?token=${token}`); } catch (err) { /* noop */ }
      }
      return { ok: true, message: 'Si un compte correspond à cet identifiant, un lien de réinitialisation vient d’être envoyé.' };
    }
    if (method === 'POST' && path === '/api/auth/reset') {
      const payload = data(body);
      const token = str(payload.token, 200);
      const password = String(payload.password || '');
      if (password.length < 6) throw fail('Le mot de passe doit contenir au moins 6 caractères');
      const pending = (db.pendingResets || []).find((p) => p.token === token && p.expires > Date.now());
      if (!pending) throw fail('Lien invalide ou expiré', 400);
      const user = db.users.find((u) => u.id === pending.userId);
      if (!user) throw fail('Compte introuvable', 404);
      user.passwordHash = hash(password);
      db.pendingResets = db.pendingResets.filter((p) => p !== pending);
      save(db);
      setSession(user.id);
      return { ok: true, message: 'Mot de passe modifié. Vous pouvez vous connecter.' };
    }

    /* Contenu */
    if (method === 'GET' && path === '/api/content') {
      const departures = db.departures.filter((d) => d.status !== 'departed');
      return {
        sliders: db.sliders.filter(isAvailableSlider).sort((a, b) => (a.order || 0) - (b.order || 0)),
        departures,
        ports: db.ports,
        containers: db.containers.filter((c) => c.active !== false),
        services: db.services.filter((s) => s.active !== false && isAvailableContent(s)),
      };
    }

    /* Uploads */
    if (method === 'POST' && path === '/api/public/vehicle-photo') {
      const payload = data(body);
      const dataUrl = String(payload.dataUrl || '');
      const matchPhoto = /^data:image\/(png|jpeg|jpg|heic|heif|webp);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
      if (!matchPhoto) throw fail('Image invalide (JPG, PNG ou HEIC)');
      const bytes = Math.floor(matchPhoto[2].replace(/\s/g, '').length * 0.75);
      if (bytes > 5 * 1024 * 1024) throw fail('Photo trop lourde (5 Mo maximum)');
      return { ok: true, url: dataUrl };
    }
    if (method === 'POST' && path === '/api/admin/upload') {
      requireAdmin(db);
      const payload = data(body);
      const dataUrl = String(payload.dataUrl || '');
      const matchPhoto = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!matchPhoto) throw fail('Image invalide (JPEG, PNG ou WebP)');
      const bytes = Math.floor(matchPhoto[2].length * 0.75);
      if (bytes > 6 * 1024 * 1024) throw fail('Image trop lourde (6 Mo maximum)');
      return { ok: true, url: dataUrl };
    }

    /* Demandes */
    if (method === 'POST' && path === '/api/quotes') {
      const payload = data(body);
      const type = str(payload.type, 20);
      if (!['roro', 'container', 'service'].includes(type)) throw fail('Type de demande invalide');
      const contact = data(payload.contact);
      contact.name = str(contact.name, 80);
      contact.email = normEmail(contact.email);
      contact.phone = normPhone(contact.phone);
      contact.city = str(contact.city, 80);
      contact.country = str(contact.country, 80);
      contact.address = str(contact.address, 200);
      contact.recipientName = str(contact.recipientName, 80);
      contact.recipientPhone = normPhone(contact.recipientPhone);
      contact.recipientEmail = normEmail(contact.recipientEmail);
      contact.recipientAddress = str(contact.recipientAddress, 200);
      if (!contact.name) throw fail('Le nom est obligatoire');
      if (!contact.email && !contact.phone) throw fail('Indiquez un e-mail ou un numéro de téléphone');
      if (contact.email && !isEmail(contact.email)) throw fail('Adresse e-mail invalide');
      if (contact.recipientEmail && !isEmail(contact.recipientEmail)) throw fail('Adresse e-mail du destinataire invalide');

      const p = data(payload.payload);
      if (type === 'roro') {
        if (!p.vehicle || (!str(p.vehicle.brand, 60) && !str(p.vehicle.model, 60) && !str(p.vehicle.vin, 40))) throw fail('Indiquez le modèle du véhicule');
        /* En local, la photo voyage dans la demande (data URL) — rien n’est recadré. */
        if (p.photo && typeof p.photo === 'string' && !/^(data:image\/|\/uploads\/|https?:\/\/)/.test(p.photo)) delete p.photo;
      }
      if (type === 'container') {
        const container = db.containers.find((c) => c.id === p.containerId);
        if (!container) throw fail('Sélectionnez un type de conteneur');
        p.containerName = container.name;
        p.quantity = Math.max(1, Math.min(100, Number(p.quantity) || 1));
        if (!['neuf', 'occasion'].includes(p.condition)) throw fail('Choisissez l’état souhaité');
      }
      if (type === 'service') {
        const service = db.services.find((s) => s.id === p.serviceId && isAvailableContent(s));
        if (!service) throw fail('Sélectionnez un service');
        p.serviceName = service.name;
      }

      let distance = null;
      if (payload.distance && typeof payload.distance === 'object') {
        const km = toNum(payload.distance.km, 0, 50000);
        if (km != null) {
          distance = {
            km, durationMin: Math.max(0, Math.round(Number(payload.distance.durationMin) || 0)),
            mode: payload.distance.mode === 'road' ? 'road' : 'straight',
            from: clone(payload.distance.from || {}), to: clone(payload.distance.to || {}),
          };
        }
      }
      const sessionUserId = (() => { const id = getSession(); return id && db.users.find((u) => u.id === id) ? id : null; })();
      const number = nextNumber(db, type);
      const quote = { id: uid('quote'), number, type, contact, payload: p, distance, localOnly: true, userId: sessionUserId, status: 'received', adminResponse: null, createdAt: now(), updatedAt: now() };
      db.quotes.unshift(quote);
      const authedUser = sessionUserId ? db.users.find((u) => u.id === sessionUserId) : null;
      if (authedUser) saveRefsFromQuote(authedUser, type, p);
      const labels = { roro: 'Expédition', container: 'Conteneur', service: 'Autre service' };
      pushNotification(db, null, 'new_quote', `Nouvelle demande ${number}`, `${contact.name} — ${labels[type]}`, quote.id);
      save(db);
      return { ok: true, number, quote };
    }
    const getQuote = match('/api/quotes/:id');
    if (method === 'GET' && getQuote) {
      const user = requireAuth(db);
      const quote = db.quotes.find((q) => q.id === getQuote.id);
      if (!quote) throw fail('Demande introuvable', 404);
      if (quote.userId !== user.id && user.role !== 'admin' && !(quote.contact.email && quote.contact.email === user.email) && !(quote.contact.phone && quote.contact.phone === user.phone)) {
        throw fail('Demande introuvable', 404);
      }
      return { quote };
    }
    const respond = match('/api/quotes/:id/respond');
    if (method === 'POST' && respond) {
      requireAdmin(db);
      const quote = db.quotes.find((q) => q.id === respond.id);
      if (!quote) throw fail('Demande introuvable', 404);
      const payload = data(body);
      const status = VALID_STATUS.includes(payload.status) ? payload.status : 'quoted';
      quote.adminResponse = { price: str(payload.price, 120), message: str(payload.message, 2000), respondedAt: now() };
      quote.status = status;
      quote.updatedAt = now();
      pushNotification(db, quote.userId || null, 'quote_response', `Réponse à votre demande ${quote.number}`, 'Votre cotation est disponible.', quote.id);
      save(db);
      return { ok: true, quote };
    }

    /* Espace client */
    if (method === 'PUT' && path === '/api/account/profile') {
      const user = requireAuth(db);
      const payload = data(body);
      for (const key of ['name', 'phone', 'language']) {
        if (payload[key] != null) user[key] = str(payload[key], 80);
      }
      save(db);
      return { ok: true, user: publicUser(user) };
    }
    if (method === 'PUT' && path === '/api/account/password') {
      const user = requireAuth(db);
      const password = String(data(body).password || '');
      if (password.length < 6) throw fail('Le mot de passe doit contenir au moins 6 caractères');
      user.passwordHash = hash(password);
      save(db);
      return { ok: true, message: 'Mot de passe modifié' };
    }
    if (method === 'POST' && path === '/api/account/vehicles') {
      const user = requireAuth(db);
      const payload = data(body);
      const vehicle = { id: uid('veh'), brand: str(payload.brand, 60), model: str(payload.model, 60), vin: str(payload.vin, 40), type: str(payload.type, 40), year: str(payload.year, 10) };
      if (!vehicle.brand && !vehicle.model) throw fail('Indiquez au moins la marque ou le modèle');
      user.vehicles = user.vehicles || [];
      user.vehicles.unshift(vehicle);
      save(db);
      return { ok: true, vehicle, user: publicUser(user) };
    }
    const delVehicle = match('/api/account/vehicles/:id');
    if (method === 'DELETE' && delVehicle) {
      const user = requireAuth(db);
      user.vehicles = (user.vehicles || []).filter((v) => v.id !== delVehicle.id);
      save(db);
      return { ok: true, user: publicUser(user) };
    }
    if (method === 'POST' && path === '/api/account/containers') {
      const user = requireAuth(db);
      const payload = data(body);
      const container = { id: uid('ctr'), type: str(payload.type, 60), condition: str(payload.condition, 30), notes: str(payload.notes, 300) };
      user.containers = user.containers || [];
      user.containers.unshift(container);
      save(db);
      return { ok: true, container, user: publicUser(user) };
    }
    const delContainer = match('/api/account/containers/:id');
    if (method === 'DELETE' && delContainer) {
      const user = requireAuth(db);
      user.containers = (user.containers || []).filter((c) => c.id !== delContainer.id);
      save(db);
      return { ok: true, user: publicUser(user) };
    }
    if (method === 'GET' && path === '/api/account/quotes') {
      const user = requireAuth(db);
      const mine = db.quotes.filter((q) => q.userId === user.id || (q.contact.email && q.contact.email === user.email) || (q.contact.phone && q.contact.phone === user.phone));
      return { quotes: clone(mine) };
    }
    if (method === 'GET' && path === '/api/account/notifications') {
      const user = requireAuth(db);
      const notifications = db.notifications.filter((n) => n.userId === user.id);
      return { notifications: clone(notifications), unread: notifications.filter((n) => !n.read).length };
    }
    const readOne = match('/api/account/notifications/:id/read');
    if (method === 'POST' && readOne) {
      const user = requireAuth(db);
      const notif = db.notifications.find((n) => n.id === readOne.id && n.userId === user.id);
      if (notif) notif.read = true;
      save(db);
      return { ok: true };
    }

    /* Contact */
    if (method === 'POST' && path === '/api/contact') {
      const payload = data(body);
      const subject = str(payload.subject, 80) || 'Message de la page contact';
      pushNotification(db, null, 'new_message', `Message de ${str(payload.name, 80) || 'un visiteur'}`, `${subject} — ${str(payload.message, 140)}`, null);
      save(db);
      return { ok: true };
    }

    /* Administration */
    if (path.startsWith('/api/admin/')) {
      requireAdmin(db);

      if (method === 'GET' && path === '/api/admin/stats') {
        const quotes = db.quotes;
        const today = now().slice(0, 10);
        const byStatus = {}; const byType = {};
        for (const s of VALID_STATUS) byStatus[s] = 0;
        for (const t of ['roro', 'container', 'service']) byType[t] = 0;
        for (const q of quotes) { if (byStatus[q.status] != null) byStatus[q.status] += 1; if (byType[q.type] != null) byType[q.type] += 1; }
        return {
          stats: {
            quotes: { total: quotes.length, today: quotes.filter((q) => (q.createdAt || '').slice(0, 10) === today).length, received: byStatus.received, byStatus, byType },
            departures: { upcoming: db.departures.filter((d) => d.status !== 'departed').length, total: db.departures.length },
            users: { total: db.users.length, clients: db.users.filter((u) => u.role === 'client').length },
            containers: db.containers.length,
            unreadNotifications: db.notifications.filter((n) => !n.userId && !n.read).length,
          },
          recentQuotes: clone(quotes.slice(0, 6)),
          upcomingDepartures: clone(db.departures.filter((d) => d.status !== 'departed').slice(0, 5)),
        };
      }
      if (method === 'GET' && path === '/api/admin/quotes') {
        let quotes = db.quotes.slice();
        const type = query.get('type'); const status = query.get('status'); const needle = (query.get('q') || '').toLowerCase(); const from = query.get('from'); const to = query.get('to');
        if (['roro', 'container', 'service'].includes(type)) quotes = quotes.filter((q) => q.type === type);
        if (VALID_STATUS.includes(status)) quotes = quotes.filter((q) => q.status === status);
        if (needle) quotes = quotes.filter((q) => (q.number || '').toLowerCase().includes(needle) || (q.contact.name || '').toLowerCase().includes(needle) || (q.contact.email || '').toLowerCase().includes(needle) || (q.contact.phone || '').includes(needle));
        if (from) quotes = quotes.filter((q) => (q.createdAt || '').slice(0, 10) >= String(from));
        if (to) quotes = quotes.filter((q) => (q.createdAt || '').slice(0, 10) <= String(to));
        quotes.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        return { quotes: clone(quotes.slice(0, 200)) };
      }
      if (method === 'GET' && path === '/api/admin/notifications') {
        return { notifications: clone(db.notifications.filter((n) => !n.userId)) };
      }
      if (method === 'POST' && path === '/api/admin/notifications/read-all') {
        for (const n of db.notifications) if (!n.userId) n.read = true;
        save(db);
        return { ok: true };
      }
      const adminReadOne = match('/api/admin/notifications/:id/read');
      if (method === 'POST' && adminReadOne) {
        const notif = db.notifications.find((n) => n.id === adminReadOne.id);
        if (notif) notif.read = true;
        save(db);
        return { ok: true };
      }

      /* Ports */
      if (method === 'GET' && path === '/api/admin/ports') return { ports: clone(db.ports) };
      if (method === 'POST' && path === '/api/admin/ports') {
        const payload = data(body);
        const lat = toNum(payload.lat, -90, 90); const lng = toNum(payload.lng, -180, 180);
        if (!str(payload.name, 80) || !str(payload.country, 80) || lat == null || lng == null) throw fail('Nom, pays et coordonnées GPS valides sont requis');
        const port = { id: uid('port'), name: str(payload.name, 80), city: str(payload.city, 80), country: str(payload.country, 80), countryCode: str(payload.countryCode, 3).toUpperCase(), role: ['loading', 'discharge', 'both'].includes(payload.role) ? payload.role : 'loading', lat, lng };
        db.ports.push(port);
        save(db);
        return { ok: true, port };
      }
      const portId = match('/api/admin/ports/:id');
      if (method === 'PUT' && portId) {
        const port = db.ports.find((p) => p.id === portId.id);
        if (!port) throw fail('Port introuvable', 404);
        const payload = data(body);
        const lat = payload.lat != null ? toNum(payload.lat, -90, 90) : port.lat; const lng = payload.lng != null ? toNum(payload.lng, -180, 180) : port.lng;
        if (lat == null || lng == null) throw fail('Coordonnées GPS invalides');
        Object.assign(port, { name: str(payload.name, 80) || port.name, city: str(payload.city, 80), country: str(payload.country, 80) || port.country, countryCode: str(payload.countryCode, 3).toUpperCase() || port.countryCode, role: payload.role || port.role, lat, lng });
        save(db);
        return { ok: true, port };
      }
      if (method === 'DELETE' && portId) {
        db.ports = db.ports.filter((p) => p.id !== portId.id);
        save(db);
        return { ok: true };
      }

      /* Départs */
      if (method === 'GET' && path === '/api/admin/departures') return { departures: clone(db.departures) };
      if (method === 'POST' && path === '/api/admin/departures') {
        const payload = data(body);
        if (!str(payload.ship, 80)) throw fail('Le nom du navire est obligatoire');
        if (!db.ports.some((p) => p.id === payload.fromPortId)) throw fail('Port de départ inconnu');
        if (!db.ports.some((p) => p.id === payload.toPortId)) throw fail('Port d’arrivée inconnu');
        const departure = { id: uid('dep'), ship: str(payload.ship, 80), fromPortId: payload.fromPortId, toPortId: payload.toPortId, status: str(payload.status, 20) || 'planned', note: str(payload.note, 200), createdAt: now() };
        db.departures.push(departure);
        save(db);
        return { ok: true, departure };
      }
      const depId = match('/api/admin/departures/:id');
      if (method === 'PUT' && depId) {
        const departure = db.departures.find((d) => d.id === depId.id);
        if (!departure) throw fail('Départ introuvable', 404);
        const payload = data(body);
        Object.assign(departure, { ship: str(payload.ship, 80) || departure.ship, fromPortId: payload.fromPortId || departure.fromPortId, toPortId: payload.toPortId || departure.toPortId, status: str(payload.status, 20) || departure.status, note: payload.note != null ? str(payload.note, 200) : departure.note });
        save(db);
        return { ok: true, departure };
      }
      if (method === 'DELETE' && depId) {
        db.departures = db.departures.filter((d) => d.id !== depId.id);
        save(db);
        return { ok: true };
      }

      /* Sliders */
      if (method === 'GET' && path === '/api/admin/sliders') return { sliders: clone(db.sliders.filter(isAvailableSlider).sort((a, b) => (a.order || 0) - (b.order || 0))) };
      if (method === 'POST' && path === '/api/admin/sliders') {
        const payload = data(body);
        if (db.sliders.filter(isAvailableSlider).length >= 6) throw fail('Le slider contient déjà 6 images (maximum)');
        if (!str(payload.src, 500)) throw fail('Image requise');
        const order = (db.sliders.reduce((max, s) => Math.max(max, s.order || 0), 0)) + 1;
        const slider = { id: uid('slider'), src: str(payload.src, 500000), caption: str(payload.caption, 120), sub: str(payload.sub, 200), order };
        db.sliders.push(slider);
        save(db);
        return { ok: true, slider };
      }
      const sliderId = match('/api/admin/sliders/:id');
      if (method === 'PUT' && sliderId) {
        const slider = db.sliders.find((s) => s.id === sliderId.id);
        if (!slider) throw fail('Image introuvable', 404);
        const payload = data(body);
        Object.assign(slider, { src: payload.src ? str(payload.src, 500000) : slider.src, caption: str(payload.caption, 120), sub: str(payload.sub, 200), order: Number(payload.order) || slider.order });
        save(db);
        return { ok: true, slider };
      }
      if (method === 'DELETE' && sliderId) {
        if (db.sliders.filter(isAvailableSlider).length <= 2) throw fail('Le slider doit conserver au moins 2 images');
        db.sliders = db.sliders.filter((s) => s.id !== sliderId.id);
        save(db);
        return { ok: true };
      }
      if (method === 'POST' && path === '/api/admin/sliders/reorder') {
        const ids = Array.isArray(data(body).ids) ? data(body).ids : [];
        const byId = new Map(db.sliders.map((s) => [s.id, s]));
        ids.forEach((id, index) => { const s = byId.get(id); if (s) s.order = index + 1; });
        save(db);
        return { ok: true };
      }

      /* Services */
      if (method === 'GET' && path === '/api/admin/services') return { services: clone(db.services.filter(isAvailableContent)) };
      if (method === 'POST' && path === '/api/admin/services') {
        const payload = data(body);
        if (!str(payload.name, 80)) throw fail('Le nom du service est obligatoire');
        const service = { id: uid('svc'), name: str(payload.name, 80), icon: str(payload.icon, 8) || '🚚', description: str(payload.description, 300), active: payload.active !== false };
        db.services.push(service);
        save(db);
        return { ok: true, service };
      }
      const serviceId = match('/api/admin/services/:id');
      if (method === 'PUT' && serviceId) {
        const service = db.services.find((s) => s.id === serviceId.id);
        if (!service) throw fail('Service introuvable', 404);
        const payload = data(body);
        Object.assign(service, { name: str(payload.name, 80) || service.name, icon: str(payload.icon, 8) || service.icon, description: str(payload.description, 300), active: payload.active != null ? !!payload.active : service.active });
        save(db);
        return { ok: true, service };
      }
      if (method === 'DELETE' && serviceId) {
        db.services = db.services.filter((s) => s.id !== serviceId.id);
        save(db);
        return { ok: true };
      }

      /* Utilisateurs */
      if (method === 'GET' && path === '/api/admin/users') return { users: db.users.map(publicUser) };
      const userIdParam = match('/api/admin/users/:id');
      if (method === 'PUT' && userIdParam) {
        const target = db.users.find((u) => u.id === userIdParam.id);
        if (!target) throw fail('Utilisateur introuvable', 404);
        const payload = data(body);
        if (payload.role && ['admin', 'client'].includes(payload.role)) target.role = payload.role;
        if (payload.active != null) target.active = !!payload.active;
        save(db);
        return { ok: true, user: publicUser(target) };
      }
      if (method === 'DELETE' && userIdParam) {
        const session = requireAdmin(db);
        if (userIdParam.id === session.id) throw fail('Votre propre compte ne peut pas être supprimé');
        db.users = db.users.filter((u) => u.id !== userIdParam.id);
        for (const q of db.quotes) if (q.userId === userIdParam.id) q.userId = null;
        save(db);
        return { ok: true };
      }

      throw fail('Route API introuvable', 404);
    }

    throw fail('Route API introuvable', 404);
  }

  let toastShown = false;
  function showOfflineToast() {
    if (toastShown) return;
    toastShown = true;
    try {
      const el = document.createElement('div');
      el.textContent = 'Mode hors ligne — les données restent sur cet appareil.';
      el.setAttribute('role', 'status');
      el.style.cssText = 'position:fixed;left:50%;bottom:76px;transform:translateX(-50%);z-index:9999;background:#172B4D;color:#fff;padding:10px 18px;border-radius:12px;font:600 13px/1.4 "Segoe UI",system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25);max-width:90vw';
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 5000);
    } catch (err) { /* noop */ }
  }

  return {
    available: () => !!load() || !!seedPromise,
    request: async (method, url, body) => {
      const result = await request(method, url, body);
      showOfflineToast();
      return result;
    },
    resetDemo: () => { try { localStorage.removeItem(DB_KEY); localStorage.removeItem(SESSION_KEY); } catch (err) { /* noop */ } },
  };
})();
