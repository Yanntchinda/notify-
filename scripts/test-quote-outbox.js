'use strict';

const assert = require('node:assert/strict');
const { createQuoteOutbox } = require('../server/quote-outbox');

(async () => {
  let time = 1700000000000;
  let configured = false;
  let sent = 0;
  let saved = null;
  const state = { quotes: [{ id: 'q1', number: 'RR-TEST' }] };
  const db = { load: () => state, save: () => { saved = JSON.parse(JSON.stringify(state)); } };
  const options = { db, isConfigured: () => configured, clock: () => time, send: async () => { sent++; return sent > 1; } };
  const box = createQuoteOutbox(options);
  box.enqueue(state, 'q1');
  box.enqueue(state, 'q1');
  assert.equal(state.quoteMailOutbox.length, 1, 'Un seul courrier par demande');
  db.save();
  await box.run();
  assert.equal(sent, 0, 'La demande reste en attente sans configuration SMTP');
  assert.equal(saved.quoteMailOutbox[0].state, 'pending');
  configured = true;
  await box.run();
  assert.equal(sent, 1);
  assert.equal(saved.quoteMailOutbox[0].attempts, 1);
  assert.equal(saved.quoteMailOutbox[0].state, 'pending');
  await box.run();
  assert.equal(sent, 1, 'Le délai entre tentatives est respecté');
  time += 30001;
  const restarted = createQuoteOutbox(options);
  await restarted.run();
  assert.equal(sent, 2);
  assert.equal(saved.quoteMailOutbox[0].state, 'sent', 'La réussite est enregistrée');
  await restarted.run();
  assert.equal(sent, 2, 'Un courrier déjà envoyé ne repart pas');
  console.log('File des notifications : persistance, reprise et nouvel essai vérifiés.');
})().catch((err) => { console.error(err); process.exitCode = 1; });
