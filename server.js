import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowserInKioskMode } from './browser.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? '127.0.0.1';
const SHOULD_OPEN_BROWSER = process.env.OPEN_BROWSER !== 'false';

// État temporaire conservé en mémoire.
// Il sera réinitialisé à chaque redémarrage du serveur.
const state = {
  status: 'ready',
  counter: 0,
  lastAction: null,
  updatedAt: new Date().toISOString()
};

app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'public')));

/**
 * GET /api/getState
 * Retourne l'état courant de l'application.
 */
app.get('/api/getState', (_request, response) => {
  response.json({ ok: true, state });
});

/**
 * POST /api/sendAction
 * Corps JSON attendu :
 * {
 *   "type": "increment" | "decrement" | "reset" | "setStatus",
 *   "payload": {}
 * }
 */
app.post('/api/sendAction', (request, response) => {
  const { type, payload = {} } = request.body ?? {};

  if (typeof type !== 'string' || type.trim() === '') {
    return response.status(400).json({
      ok: false,
      error: 'Le champ "type" est obligatoire.'
    });
  }

  switch (type) {
    case 'increment':
      state.counter += 1;
      break;

    case 'decrement':
      state.counter -= 1;
      break;

    case 'reset':
      state.counter = 0;
      state.status = 'ready';
      break;

    case 'setStatus': {
      const nextStatus = payload?.status;

      if (typeof nextStatus !== 'string' || nextStatus.trim() === '') {
        return response.status(400).json({
          ok: false,
          error: 'payload.status doit être une chaîne non vide.'
        });
      }

      state.status = nextStatus.trim();
      break;
    }

    default:
      return response.status(400).json({
        ok: false,
        error: `Action inconnue : ${type}`
      });
  }

  state.lastAction = {
    type,
    payload,
    receivedAt: new Date().toISOString()
  };
  state.updatedAt = new Date().toISOString();

  return response.json({ ok: true, state });
});

// Gestion JSON minimale des erreurs.
app.use((error, _request, response, _next) => {
  console.error(error);
  response.status(500).json({
    ok: false,
    error: 'Erreur interne du serveur.'
  });
});

const server = app.listen(PORT, HOST, () => {
  const url = `http://${HOST}:${PORT}`;
  console.log(`Serveur disponible sur ${url}`);

  if (!SHOULD_OPEN_BROWSER) {
    console.log('Ouverture automatique du navigateur désactivée.');
    return;
  }

  // Petit délai pour garantir que le serveur accepte les connexions.
  setTimeout(() => {
    try {
      openBrowserInKioskMode(url);
    } catch (error) {
      console.error(`Impossible d'ouvrir automatiquement le navigateur : ${error.message}`);
      console.error(`Ouvre manuellement cette adresse : ${url}`);
    }
  }, 500);
});

function shutdown(signal) {
  console.log(`\nSignal ${signal} reçu, arrêt du serveur...`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
