'use strict';

/* File persistée avec les cotations : une seule instance du serveur doit utiliser
   cette base. L'envoi est au moins une fois : un arrêt entre l'acceptation SMTP
   et la sauvegarde peut entraîner un doublon, jamais une garantie de livraison. */
function createQuoteOutbox({ db, send, isConfigured, clock = Date.now }) {
  let running = false;
  let timer = null;
  const entries = (data) => {
    if (!Array.isArray(data.quoteMailOutbox)) data.quoteMailOutbox = [];
    return data.quoteMailOutbox;
  };

  function enqueue(data, quoteId) {
    if (entries(data).some((item) => item.quoteId === quoteId)) return;
    entries(data).push({ quoteId, state: 'pending', attempts: 0, nextAttemptAt: clock(), sentAt: null });
  }

  async function run() {
    if (running || !isConfigured()) return;
    running = true;
    try {
      const data = db.load();
      for (const job of entries(data)) {
        if (job.state !== 'pending' || Number(job.nextAttemptAt) > clock()) continue;
        const quote = data.quotes.find((item) => item.id === job.quoteId);
        if (!quote) continue;
        let sent = false;
        try { sent = await send(quote); } catch (_) { /* Retenter plus tard. */ }
        job.attempts = (Number(job.attempts) || 0) + 1;
        if (sent) {
          job.state = 'sent';
          job.sentAt = new Date(clock()).toISOString();
        } else {
          const delay = Math.min(60 * 60 * 1000, 30 * 1000 * 2 ** Math.min(job.attempts - 1, 7));
          job.nextAttemptAt = clock() + delay;
        }
        db.save();
      }
    } finally {
      running = false;
    }
  }

  function start() {
    if (timer) return;
    timer = setInterval(() => { run().catch((err) => console.error('File de courriels :', err.message)); }, 30000);
    timer.unref();
    run().catch((err) => console.error('File de courriels :', err.message));
  }
  function stop() { if (timer) clearInterval(timer); timer = null; }
  return { enqueue, run, start, stop };
}

module.exports = { createQuoteOutbox };
