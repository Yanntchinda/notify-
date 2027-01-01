'use strict';

/* Aucune cotation ne doit être créée localement si le réseau ou le serveur
   disparaît. Les tests ne ciblent que le serveur isolé fourni via BASE_URL. */
const { JSDOM, VirtualConsole } = require('jsdom');
const BASE = process.env.BASE_URL;
if (!BASE) throw new Error('BASE_URL doit désigner explicitement un serveur de test isolé.');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const stored = JSON.stringify({ historical: 'conserver les données locales existantes' });

async function createDom(lang, initiallyOffline = false) {
  const virtualConsole = new VirtualConsole();
  const errors = [];
  virtualConsole.on('jsdomError', (e) => { if (!/Not implemented/.test(e.message)) errors.push(e.message); });
  virtualConsole.on('error', (...a) => errors.push(a.join(' ')));
  const dom = await JSDOM.fromURL(`${BASE}/`, {
    runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole,
    beforeParse(window) {
      window.scrollTo = () => {};
      window.HTMLElement.prototype.scrollIntoView = () => {};
      window.localStorage.setItem('transit_lang', lang);
      window.localStorage.setItem('travex_lang', lang);
      window.localStorage.setItem('travex_local_db_v1', stored);
      window.sessionStorage.setItem('transit_visitor', '1');
      window.testNetwork = initiallyOffline ? 'offline' : 'online';
      window.testQuoteAttempts = 0;
      Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => window.testNetwork !== 'offline' });
      window.fetch = async (input, options = {}) => {
        const url = new URL(input, BASE);
        if (url.pathname === '/api/quotes' && options.method === 'POST') {
          window.testQuoteAttempts++;
          if (window.testNetwork === 'unreachable') throw new TypeError('Failed to fetch');
          if (window.testNetwork === 'server-error') return new Response(JSON.stringify({ ok: false, message: 'Temporairement indisponible' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
          if (window.testNetwork === 'bad-ack') return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        return fetch(url.href, options);
      };
    },
  });
  return { dom, errors };
}

async function main() {
  for (const [lang, title] of [['fr', 'Aucune connexion Internet'], ['en', 'No Internet connection'], ['de', 'Keine Internetverbindung']]) {
    const { dom, errors } = await createDom(lang, true);
    await wait(1200);
    if (!dom.window.document.querySelector('.error-page')?.textContent.includes(title)) throw new Error(`Message de démarrage hors ligne absent : ${lang}`);
    if (dom.window.localStorage.getItem('travex_local_db_v1') !== stored) throw new Error('Les données locales ont été modifiées au démarrage hors ligne');
    if (errors.length) throw new Error(errors.join('; '));
    dom.window.close();
    console.log(`✓ Démarrage hors ligne ${lang} : message clair, données locales préservées`);
  }

  const { dom, errors } = await createDom('fr');
  const w = dom.window, d = w.document;
  await wait(1800);
  w.location.hash = '#/roro';
  await wait(800);
  const field = (id, value) => {
    const el = d.getElementById(id);
    if (!el) throw new Error(`Champ introuvable : ${id}`);
    el.value = value;
    el.dispatchEvent(new w.Event('input', { bubbles: true }));
    el.dispatchEvent(new w.Event('change', { bubbles: true }));
  };
  const dropoff = d.querySelector('input[name="roro-mode"][value="dropoff"]');
  dropoff.checked = true;
  dropoff.dispatchEvent(new w.Event('change', { bubbles: true }));
  d.querySelector('[data-category="smallcar"]').click();
  field('roro-brand', 'Test'); field('roro-model', 'Modele'); field('roro-year', '2021');
  field('roro-destination', 'port_douala');
  d.getElementById('roro-vehicle-next').click();
  d.getElementById('roro-next').click();
  await wait(700);
  field('roro-name', 'Test reseau'); field('roro-phone', '+32460000077');
  field('roro-email', 'offline.test@example.invalid'); field('roro-sender-address', 'Adresse test');
  field('roro-recipient-name', 'Destinataire test'); field('roro-recipient-phone', '+237699887766');
  field('roro-recipient-email', 'recipient.test@example.invalid'); field('roro-recipient-address', 'Adresse destinataire test');
  const submit = () => d.getElementById('roro-contact-form').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  const assertPending = (expected) => {
    if (d.querySelector('.confirm-card')) throw new Error('Une confirmation ne doit pas apparaître sans réponse valide du serveur');
    if (!d.getElementById('roro-contact-form') || d.getElementById('roro-name').value !== 'Test reseau') throw new Error('Le formulaire et ses données doivent rester affichés');
    if (!d.getElementById('toasts').textContent.includes(expected)) throw new Error(`Message attendu absent : ${expected}`);
    if (w.localStorage.getItem('travex_local_db_v1') !== stored) throw new Error('Une donnée locale a été créée ou modifiée');
  };
  w.testNetwork = 'offline'; submit(); await wait(300);
  assertPending('Aucune connexion Internet');
  if (w.testQuoteAttempts !== 0) throw new Error('La demande a été envoyée malgré l’absence de connexion');
  console.log('✓ Perte de connexion : envoi bloqué, formulaire conservé');

  w.testNetwork = 'unreachable'; submit(); await wait(300);
  assertPending('Serveur indisponible');
  console.log('✓ Serveur injoignable malgré un état réseau en ligne : pas de fausse confirmation');

  w.testNetwork = 'server-error'; submit(); await wait(300);
  assertPending('Serveur indisponible');
  console.log('✓ Erreur serveur : pas de création locale ni de confirmation');

  w.testNetwork = 'bad-ack'; submit(); await wait(300);
  assertPending('Serveur indisponible');
  console.log('✓ Réponse serveur incomplète : pas de confirmation');

  w.testNetwork = 'online'; submit(); await wait(1200);
  if (!d.querySelector('.confirm-card') || !/^RR-\d{4}-\d{4}$/.test(d.querySelector('.quote-ref strong')?.textContent.trim())) throw new Error('Confirmation serveur valide attendue après reconnexion');
  if (w.localStorage.getItem('travex_local_db_v1') !== stored) throw new Error('Les anciennes données locales ont changé');
  console.log('✓ Après reconnexion : confirmation uniquement après réponse valide du serveur');
  if (errors.length) throw new Error(errors.join('; '));
  dom.window.close();
}
main().catch((error) => { console.error('ÉCHEC :', error.message); process.exitCode = 1; });
