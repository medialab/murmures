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
    text: 'Rejouer',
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
  const { phoneMode, phoneStatus } = state;
  const btns = ['play', 'rec', 'replay', 'del'];
  const renderState = { ...defaultRenderState };
  switch (phoneMode) {
    case 'RECORDING':
      break;
    case 'PLAYING':
      renderState.replay.disabled = true;
      renderState.del.disabled = true;
      break;
  }
  switch (phoneStatus) {
    case 'PRE_LISTENING':
      renderState.play.isActive = true;
      renderState.play.text = 'Lecture';
      break;
    case 'LISTENING':
      renderState.play.isActive = true;
      renderState.play.text = 'Lecture';
      break;
    case 'POST_LISTENING':
      renderState.play.isActive = true;
      renderState.play.text = 'Lecture';
      break;

    case 'PRE_RECORDING':
      renderState.rec.isActive = true;
      renderState.rec.text = 'Votre attention svp';
      break;
    case 'RECORDING':
      renderState.rec.isActive = true;
      renderState.rec.text = 'Enregistrement';
      break;
    case 'PROCESSING_RECORDING':
      renderState.rec.isActive = true;
      renderState.rec.text = 'Traitement';
      break;
    case 'POST_RECORDING':
      renderState.rec.isActive = true;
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
  Object.entries(renderState).forEach(([id, {text, isActive, disabled}]) => {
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
      if (text !== el.querySelector('.label-container').textContent?.trim()) {
        el.querySelector('.label-container').textContent = text;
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
  try {
    showError();
    const data = await requestJson('/api/getState');
    renderState(data.state);
  } catch (error) {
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

document.querySelectorAll('[data-action]').forEach((button) => {
  button.addEventListener('click', () => {
    console.log('pressed button', button.dataset.action)
    sendAction(button.dataset.action);
  });
});

getState();

// Synchronisation périodique  avec le serveur.
setInterval(getState, 5000);
