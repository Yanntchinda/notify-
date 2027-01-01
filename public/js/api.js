'use strict';

window.T = window.T || {};

T.api = {
  /* Retour au serveur Node de développement quand aucune base Supabase n'est
     configurée : l'URL de base vaut '' (même origine). */
  base() {
    return (typeof window !== 'undefined' && window.T_API_BASE) || '';
  },

  /* Une demande n'est confirmée que par le serveur : aucune opération ne
     bascule silencieusement vers la base de démonstration locale. */
  async request(method, url, body) {
    const quoteRequest = method === 'POST' && new URL(url, location.href).pathname === '/api/quotes';
    const translate = (text) => window.T && T.i18n ? T.i18n.t(text) : text;
    const connectionError = (offline) => {
      const message = offline
        ? (quoteRequest ? 'Aucune connexion Internet. L’envoi n’a pas été confirmé. Vérifiez votre connexion et contactez-nous avant de renvoyer la demande.' : 'Aucune connexion Internet. Vérifiez votre connexion puis réessayez.')
        : (quoteRequest ? 'Serveur indisponible. L’envoi n’a pas été confirmé. Vérifiez votre connexion et contactez-nous avant de renvoyer la demande.' : 'Connexion au serveur impossible. Vérifiez votre connexion puis réessayez.');
      const error = new Error(translate(message));
      error.code = offline ? 'OFFLINE' : 'API_UNREACHABLE';
      return error;
    };
    if (navigator.onLine === false) throw connectionError(true);
    try {
      const result = window.T && T.apiSupabase && T.apiSupabase.configured()
        ? await T.apiSupabase.request(method, url, body)
        : await T.api.rest(method, url, body);
      if (quoteRequest && (!result || result.ok !== true || !result.quote || !result.quote.id || !result.number)) {
        throw connectionError(false);
      }
      return result;
    } catch (err) {
      const networkFailure = err && (err.code === 'API_UNREACHABLE' || err.code === 'OFFLINE' ||
        /failed to fetch|networkerror|network request failed|load failed/i.test(String(err.message || '')));
      if (networkFailure || (quoteRequest && err && err.status >= 500)) {
        throw connectionError(navigator.onLine === false || (err && err.code === 'OFFLINE'));
      }
      throw err;
    }
  },

  /* Contenu de démonstration embarqué (public/data/demo-content.json). */
  demoMode: false,
  _demoPromise: null,
  demoContent() {
    if (!T.api._demoPromise) {
      T.api._demoPromise = fetch(`${T.api.base()}/data/demo-content.json`)
        .then((response) => (response.ok ? response.json() : null))
        .then((content) => {
          if (!content) return null;
          T.api.demoMode = true;
          return content;
        })
        .catch(() => null);
    }
    return T.api._demoPromise;
  },

  async rest(method, url, body) {
    const target = url.startsWith('http') ? url : `${T.api.base()}${url}`;
    const options = { method, credentials: 'same-origin', headers: {} };
    if (body !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
    let response;
    try {
      response = await fetch(target, options);
    } catch (err) {
      const unreachable = new Error(
        window.APP_CONFIG
          ? 'Base de données non configurée : renseignez supabaseUrl et supabaseAnonKey dans public/js/config.js.'
          : 'Connexion impossible. Vérifiez votre accès à Internet.'
      );
      unreachable.code = 'API_UNREACHABLE';
      throw unreachable;
    }
    let data = null;
    try {
      data = await response.json();
    } catch (err) {
      data = null;
    }
    /* Toute réponse non JSON (page HTML d'un hébergement statique, fichier
       manquant dans l'application installée) est une erreur : sans ça, on
       renverrait null et l'interface planterait. */
    if (data === null) {
      const unreachable = new Error(
        window.APP_CONFIG
          ? 'Base de données non configurée : renseignez supabaseUrl et supabaseAnonKey dans public/js/config.js.'
          : 'API indisponible. Lancez « npm start » ou configurez Supabase.'
      );
      unreachable.code = 'API_UNREACHABLE';
      throw unreachable;
    }
    if (!response.ok || (data && data.ok === false)) {
      const message = (data && data.message) || `Erreur ${response.status}`;
      const error = new Error(message);
      error.status = response.status;
      throw error;
    }
    return data;
  },
  get(url) {
    return T.api.request('GET', url);
  },
  post(url, body) {
    return T.api.request('POST', url, body);
  },
  put(url, body) {
    return T.api.request('PUT', url, body);
  },
  patch(url, body) {
    return T.api.request('PATCH', url, body);
  },
  del(url) {
    return T.api.request('DELETE', url);
  },
};
