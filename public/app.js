// const statusElement = document.querySelector('#status');
// const counterElement = document.querySelector('#counter');
// const updatedAtElement = document.querySelector('#updatedAt');
const errorElement = document.querySelector('#error');

const defaultRenderState = {
  play: {
    id: 'play',
    text: 'Jouer',
    isActive: false,
    disabled: false,
  },
  rec: {
    id: 'rec',
    text: 'Enregistrer',
    isActive: false,
    disabled: false,
  },
  replay: {
    id: 'replay',
    text: 'Réécouter',
    isActive: false,
    disabled: false,
  },
  del: {
    id: 'del',
    text: 'Supprimer',
    isActive: false,
    disabled: false,
  },
};

function renderState(state) {
  if (!state) return;
  const { phoneMode, phoneStatus, phoneIsActive, listenedStoryId, activeRecordingFolderName } = state;
  const btns = ['play', 'rec', 'replay', 'del'];
  const renderState = JSON.parse(JSON.stringify(defaultRenderState));
  if (document.querySelector('.hangup-row')) {
    if (phoneIsActive) {
      if (document.querySelector('.hangup-row').classList.contains('is-active')) {
        document.querySelector('.hangup-row').classList.toggle('is-active')
      }
      document.querySelector('.hangup-row .label-container').textContent = 'Raccrocher';
    } else {
      if (!document.querySelector('.hangup-row').classList.contains('is-active')) {
        document.querySelector('.hangup-row').classList.toggle('is-active')
      }
      document.querySelector('.hangup-row .label-container').textContent = 'Décrocher';
    }
  }


  switch (phoneMode) {
    case 'RECORDING':
      if (!activeRecordingFolderName) {
        renderState.replay.disabled = true;
        renderState.del.disabled = true;
      }
      break;
    case 'PLAYING':
      renderState.replay.disabled = true;
      renderState.del.disabled = true;
      break;
  }
  switch (phoneStatus) {
    case 'PRE_LISTENING':
      renderState.play.isActive = true;
      renderState.play.text = `Histoire n°${+listenedStoryId} <br/>(appuyez écouter pour une autre)`;
      break;
    case 'LISTENING':
      renderState.play.isActive = true;
      renderState.play.text = `Histoire n°${+listenedStoryId} <br/>(appuyez écouter pour une autre)`;
      break;
    case 'POST_LISTENING':
      renderState.play.isActive = true;
      renderState.play.text = `Histoire n°${+listenedStoryId} <br/>(appuyez écouter pour une autre)`;
      break;

    case 'PRE_RECORDING':
      renderState.rec.isActive = true;
      renderState.rec.text = 'Explications avant de commencer';
      renderState.play.text = 'Jouer plutôt une autre histoire';
      break;
    case 'RECORDING':
      renderState.rec.isActive = true;
      renderState.rec.text = 'Vous pouvez raconter<br/>Appuyer pour arrêter d\'enregistrer';
      renderState.play.disabled = true;
      break;
    case 'PROCESSING_RECORDING':
      renderState.rec.isActive = true;
      renderState.rec.text = 'Transcription...';
      renderState.play.disabled = true;
      break;
    case 'POST_RECORDING':
      renderState.rec.isActive = true;
      renderState.rec.text = 'Nouvelle histoire';
      break;

    case 'RECORDING_IDLE':
      renderState.rec.isActive = true;
      break;
    case 'LISTENING_IDLE':
      renderState.play.isActive = true;
      break;
    case '// PRE_RELISTENING':
      break;
    case 'RELISTENING':
      renderState.replay.isActive = true;
      renderState.rec.text = 'En cours';
      break;
    case 'DELETING':
      break;
    default:
      break;
  }
  console.log(renderState)
  Object.entries(renderState).forEach(([id, { text, isActive, disabled }]) => {
    const el = document.querySelector(`#${id}-btn`);
    if (el) {
      // disable
      if (!disabled & el.disabled) {
        el.disabled = false;
      } else if (disabled && !el.disabled) {
        el.disabled = true;
      }

      // active
      if (isActive && !el.classList.contains('is-active')) {
        el.classList.toggle('is-active');
      } else if (!isActive && el.classList.contains('is-active')) {
        el.classList.toggle('is-active');
      }
      // text content
      if (text !== el.querySelector('.label-container').innerHTML?.trim()) {
        el.querySelector('.label-container').innerHTML = text;
      }
    }

  })

}

function showError(message = '') {
  errorElement.textContent = message;
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, options);
  const data = await response.json();

  if (!response.ok || !data.ok) {
    throw new Error(data.error ?? `Erreur HTTP ${response.status}`);
  }

  return data;
}

async function getState() {
  console.log('get state');
  try {
    showError();
    const data = await requestJson('/api/getState');
    renderState(data.state);
  } catch (error) {
    console.log(error);
    showError(error.message);
  }
}

async function sendAction(type, payload = {}) {
  try {
    showError();

    const data = await requestJson('/api/sendAction', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ type, payload })
    });

    renderState(data.state);
  } catch (error) {
    showError(error.message);
  }
}

// document.querySelector('#hangup').addEventListener('click', () => {

// })

document.querySelectorAll('[data-action]').forEach((button) => {
  button.addEventListener('click', () => {
    sendAction(button.dataset.action);
    setTimeout(() => getState());
  });
});

getState();

// Synchronisation périodique  avec le serveur.
setInterval(getState, 2000);
