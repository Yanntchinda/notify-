'use strict';
const { JSDOM, VirtualConsole } = require('jsdom');
const BASE = process.env.BASE_URL;
if (!BASE) throw new Error('BASE_URL doit viser la PWA statique isolée.');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const errors = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', (e) => { if (!/Not implemented/.test(e.message)) errors.push(e.message); });
  const dom = await JSDOM.fromURL(BASE, {
    resources: 'usable', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole,
    beforeParse(w) {
      w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {};
      w.localStorage.setItem('transit_lang', 'fr'); w.localStorage.setItem('travex_lang', 'fr');
      w.confirm = () => true; w.testOffline = false; w.sentForms = [];
      Object.defineProperty(w.navigator, 'onLine', { configurable: true, get: () => !w.testOffline });
      w.fetch = (input, options) => {
        const url = new URL(input, BASE);
        if (url.pathname.startsWith('/api/')) throw new Error(`API interdite en PWA : ${url.pathname}`);
        return fetch(url.href, options);
      };
      w.HTMLFormElement.prototype.submit = function () {
        w.sentForms.push({ action: this.action, method: this.method, enctype: this.enctype,
          fields: [...this.elements].map((el) => ({ name: el.name, value: el.value, file: el.files?.[0]?.name })) });
      };
    },
  });
  const w = dom.window, d = w.document;
  await wait(1800);
  if (!d.querySelector('.bottomnav') || d.querySelector('#tvx-root') || d.querySelector('a[href="#/login"]')) throw new Error('Accueil sans connexion attendu');
  for (const hash of ['#/login', '#/admin', '#/account']) {
    w.location.hash = hash; await wait(350);
    if (d.querySelector('#tvx-root') || d.querySelector('.admin-layout') || !d.querySelector('.bottomnav')) throw new Error(`Route interdite : ${hash}`);
  }
  w.location.hash = '#/roro'; await wait(800);
  const field = (id, value) => {
    const el = d.getElementById(id); if (!el) throw new Error(`Champ absent : ${id}`);
    el.value = value; el.dispatchEvent(new w.Event('input', { bubbles: true })); el.dispatchEvent(new w.Event('change', { bubbles: true }));
  };
  const dropoff = d.querySelector('input[name="roro-mode"][value="dropoff"]');
  dropoff.checked = true; dropoff.dispatchEvent(new w.Event('change', { bubbles: true }));
  d.querySelector('[data-category="smallcar"]').click();
  field('roro-brand', 'Mercedes'); field('roro-model', 'Sprinter'); field('roro-year', '2021');
  field('roro-destination', 'port_douala');
  const photo = d.getElementById('roro-photo-input');
  Object.defineProperty(photo, 'files', { configurable: true, value: [new w.File(['image'], 'vehicule.jpg', { type: 'image/jpeg' })] });
  photo.dispatchEvent(new w.Event('change', { bubbles: true })); await wait(250);
  d.getElementById('roro-vehicle-next').click(); d.getElementById('roro-next').click(); await wait(600);
  field('roro-name', 'Test PWA'); field('roro-phone', '+32460000077'); field('roro-email', 'test@example.invalid');
  field('roro-sender-address', 'Adresse test'); field('roro-recipient-name', 'Destinataire test');
  field('roro-recipient-phone', '+237699887766'); field('roro-recipient-email', 'recipient@example.invalid');
  field('roro-recipient-address', 'Adresse destinataire');
  const submitQuote = () => d.getElementById('roro-contact-form').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  w.testOffline = true; submitQuote(); await wait(100);
  if (w.sentForms.length || !d.getElementById('toasts').textContent.includes('Aucune connexion Internet')) throw new Error('Envoi hors ligne non bloqué');
  w.testOffline = false; submitQuote(); await wait(100);
  const quote = w.sentForms[0];
  if (!quote || quote.action !== 'https://formsubmit.co/info@travex-global-forwarding.com' || quote.enctype !== 'multipart/form-data') throw new Error('Soumission FormSubmit incorrecte');
  const data = Object.fromEntries(quote.fields.map((f) => [f.name, f.file || f.value]));
  if (data['Photo du véhicule'] !== 'vehicule.jpg' || data['Estimation maritime EUR'] !== '725' || data.Catégorie !== 'Berlin' || data.email !== 'test@example.invalid') throw new Error(`Cotation ou photo manquante : ${JSON.stringify(data)}`);
  if (d.querySelector('.confirm-card')) throw new Error('Confirmation de réception non justifiée');
  console.log('✓ PWA : accès public, cotation multipart avec photo, pas de confirmation fictive, mode hors ligne bloqué');
  w.location.hash = '#/contact'; await wait(500);
  field('contact-name', 'Test PWA'); field('contact-reply', 'test@example.invalid'); field('contact-message', 'Message de test');
  d.getElementById('contact-form').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await wait(100);
  if (w.sentForms.length !== 2 || w.sentForms[1].action !== quote.action) throw new Error('Contact non transmis à FormSubmit');
  if (d.getElementById('contact-success').classList.contains('is-visible')) throw new Error('Confirmation contact non justifiée');
  if (errors.length) throw new Error(errors.join('; '));
  console.log('✓ Contact PWA transmis à FormSubmit sans confirmation fictive');
  w.close();
})().catch((e) => { console.error(e); process.exitCode = 1; });
