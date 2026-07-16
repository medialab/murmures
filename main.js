import fs, { exists } from 'fs-extra';
import fm from 'front-matter';
import recorder from 'node-record-lpcm16';
import colors from 'colors';
import { getAudioDurationInSeconds } from 'get-audio-duration';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { openBrowserInKioskMode } from './browser.js';
import config from "./config.json" with {type: "json"};

import { startKeyboardListener } from "./lib/keyboardListener.js";
import { createRecording } from './lib/recorder.js';
import player from './lib/player.js'
import { jsToFrontMatter, discoverStories } from './lib/misc.js';
import transcriber from './lib/transcriber.js';
import { printPrivatePart } from './lib/printer.js';
import {
  MODES,
  STATUSES,
  KEYS_MAP,
  KEYS_MAN
} from './constants.js'
import store, { PRESS_ESC, PRESS_PLAY, PRESS_DELETE, PRESS_REC, PRESS_REPLAY, SET_PHONE_IS_ACTIVE } from './app.js';

const { readdir, statSync, readFileSync, existsSync, ensureDir, writeFile, remove } = fs;

const USE_PRINTER = true;

const reverseKeysMap = Object.entries(KEYS_MAP).reduce((res, [key, val]) => ({ ...res, [val]: key }), {})

const printMan = () => {
  console.log(colors.bgGreen('Nos quotidiens numériques'));
  console.log(colors.bgBlue('Mode d\'emploi :i'));
  console.log(colors.blue(
    Object.entries(KEYS_MAP)
      .map(([mode, key]) => {
        const expl = KEYS_MAN[mode];
        return `${key}: ${expl}`
      }).join('\n')
  )
  )
  console.log(colors.blue('==='));

}
printMan();

const allStories = await discoverStories();

const setPlayer = (player) => {
  // console.log('set player', player);
  state = {
    ...state,
    player
  }
}

/**
 * Keyboard listener
 */
const listener = await startKeyboardListener({
  devicePath: process.platform === "linux" ? config.keyboardDevice || process.env.KEYBOARD_DEVICE : undefined,

  onKey(e) {
    return new Promise(async () => {
      const state = store.getState();

      if (e.key === "ESCAPE" && e.state === "DOWN") {
        store.dispatch({ type: PRESS_ESC });
      }
      const { phoneIsActive } = state;
      if (e.state === 'UP' && reverseKeysMap[e.key]) {

        const action = reverseKeysMap[e.key];
        switch (action) {
          case 'HANGON':
            if (state.phoneIsActive) {
              console.log('ça raccroche');
              store.dispatch({ type: SET_PHONE_IS_ACTIVE, payload: false });
            } else {
              console.log('ça décroche')
              store.dispatch({ type: SET_PHONE_IS_ACTIVE, payload: true });
            }
            break;
          case 'PLAYMODE':
            store.dispatch({ type: PRESS_PLAY });
            break;
          case 'RECMODE':
            store.dispatch({ type: PRESS_REC });
            break;
          case 'REPLAYMODE':
            store.dispatch({ type: PRESS_REPLAY });
            break;
          case 'DELETE':
            store.dispatch({ type: PRESS_DELETE });
            break;
          default:
            break;
        }
      }
    })

  },
});


/**
 * Web server
 */
const app = express();
const PORT = Number(process.env.PORT ?? 3000);
const HOST = process.env.HOST ?? '127.0.0.1';
const SHOULD_OPEN_BROWSER = process.env.OPEN_BROWSER !== 'false';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));
app.use(express.static(path.join(__dirname, 'public')));

/**
 * GET /api/getState
 * Retourne l'état courant de l'application.
 */
app.get('/api/getState', (_request, response) => {
  const state = store.getState();
  // const { phoneIsActive, phoneMode, phoneStatus, listenedStoryId } = state;
  response.json({
    ok: true,
    state,
    // state: {
    //   phoneIsActive,
    //   phoneMode,
    //   phoneStatus,
    //   listenedStoryId,
    //   lastestRecordedStoryId
    // }
  })
  // response.json({ ok: true, state });
});

/**
 * POST /api/sendAction
 * Corps JSON attendu :
 * {
 *   "type": Action type,
 *   "payload": {}
 * }
 */
app.post('/api/sendAction', (request, response) => {
  const { type, payload = {} } = request.body ?? {};
  const state = store.getState();
  if (type === 'HANGON') {
    if (state.phoneIsActive) {
      console.log('ça raccroche');
      store.dispatch({ type: SET_PHONE_IS_ACTIVE, payload: false });
    } else {
      console.log('ça décroche')
      store.dispatch({ type: SET_PHONE_IS_ACTIVE, payload: true });
    }
  } else {
    store.dispatch({ type })
  }
  return response.json({ ok: true });
});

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
process.stdin.resume();