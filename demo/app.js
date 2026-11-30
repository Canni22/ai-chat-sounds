import { createChatSounds, announce, CUES, FAMILIES } from './src/index.js';

const sounds = createChatSounds({ baseUrl: './sounds/' });
const $ = (sel) => document.querySelector(sel);
const reducedMotion = () => sounds.getState().reducedMotion;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- Settings ---------- */

const soundSwitch = $('#sound-switch');
const volume = $('#volume');
const volumeOut = $('#volume-out');

const chatSound = $('#chat-sound');

function render(state) {
  soundSwitch.setAttribute('aria-checked', String(state.enabled));
  chatSound.setAttribute('aria-checked', String(state.enabled));
  volume.value = Math.round(state.volume * 100);
  volumeOut.textContent = `${volume.value}%`;
  for (const radio of document.querySelectorAll('input[name="family"]')) radio.checked = radio.value === state.family;
  $('#motion-note').hidden = !state.reducedMotion;
}
sounds.subscribe(render);
render(sounds.getState());

function toggleSound() {
  const on = !sounds.getState().enabled;
  sounds.setEnabled(on);
  if (on) sounds.play('toggle-on');
  announce(on ? 'Sound on' : 'Sound off');
}
soundSwitch.addEventListener('click', toggleSound);
chatSound.addEventListener('click', toggleSound);
volume.addEventListener('input', () => {
  volumeOut.textContent = `${volume.value}%`;
});
volume.addEventListener('change', () => {
  sounds.setVolume(volume.value / 100);
  sounds.play('tap');
});
for (const radio of document.querySelectorAll('input[name="family"]')) {
  radio.addEventListener('change', () => {
    sounds.setFamily(radio.value);
    sounds.play('message-receive');
  });
}

/* ---------- Chat ---------- */

const log = $('#log');
const statusText = $('#status-text');
const statusBox = $('#chat-status');
const form = $('#composer');
const input = $('#message');
const attachments = $('#attachments');
const onlineBtn = $('#online');
const micBtn = $('#mic');
const sendBtn = $('#send');
let offline = false;
let busy = false;
let awaitingApproval = false;
const queue = [];

function setStatus(text, kind = 'idle') {
  statusText.textContent = text;
  statusBox.dataset.kind = kind;
}

function setBusy(value) {
  busy = value;
  sendBtn.setAttribute('aria-disabled', String(value));
}

/** Keep newly added controls in view. */
function reveal() {
  log.scrollTop = log.scrollHeight;
}

function addMessage(who, text = '') {
  const li = document.createElement('li');
  li.className = `msg ${who}`;
  const label = document.createElement('span');
  label.className = 'who';
  label.textContent = who === 'user' ? 'You' : who === 'assistant' ? 'Assistant' : 'Note';
  const body = document.createElement('p');
  body.className = 'body';
  body.textContent = text;
  li.append(label, body);
  log.append(li);
  log.scrollTop = log.scrollHeight;
  return li;
}

function addCopyButton(li) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'ghost small';
  btn.textContent = 'Copy';
  btn.setAttribute('aria-label', 'Copy this answer');
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(li.querySelector('.body').textContent);
      sounds.play('copy');
      setStatus('Copied');
    } catch {
      setStatus('Copying is not allowed here');
    }
  });
  li.append(btn);
  reveal();
}

async function think(ms) {
  setStatus('Thinking', 'busy');
  sounds.play('thinking');
  await sleep(ms);
  sounds.stop('thinking');
}

async function stream(text) {
  sounds.play('answer-start');
  setStatus('Writing', 'busy');
  const li = addMessage('assistant');
  const body = li.querySelector('.body');
  li.setAttribute('aria-busy', 'true');
  if (reducedMotion()) {
    await sleep(300);
    body.textContent = text;
  } else {
    for (const word of text.split(' ')) {
      body.textContent += (body.textContent ? ' ' : '') + word;
      sounds.play('stream-tick');
      log.scrollTop = log.scrollHeight;
      await sleep(45);
    }
  }
  li.removeAttribute('aria-busy');
  addCopyButton(li);
  sounds.play('answer-complete');
  setStatus('Answer ready', 'done');
  announce(`Assistant: ${text}`);
}

async function tool(label, ms = 1200) {
  sounds.play('tool-start');
  setStatus(label, 'busy');
  const note = addMessage('note', `${label}…`);
  await sleep(ms);
  note.querySelector('.body').textContent = `${label}: done`;
  sounds.play('tool-done');
}

const ANSWERS = {
  default: 'A good interface sound is short, quiet and tied to one moment. It confirms something you can also see, so nobody misses anything when sound is off.',
  tool: 'I picked answer-complete in the Soft family: three rising notes over a low D, about one second long. It says "done" without asking for attention.',
  voice: 'That is answer-complete. It plays once the full reply has arrived, never while text is still streaming in.',
  retry: 'Second try worked. Errors get a low, soft sound, and retry a quick rising one, so the two never get mixed up.',
};

// Each flow ends with setBusy(false) (approval waits for the user's decision first).
async function respond(kind) {
  setBusy(true);
  if (kind === 'approval') {
    await think(600);
    askApproval();
    return;
  }
  if (kind === 'error') {
    await think(900);
    fail();
    return;
  }
  if (kind === 'tool') {
    await think(700);
    await tool('Searching the sound library');
    await stream(ANSWERS.tool);
  } else if (kind === 'limit') {
    sounds.play('limit-reached');
    setStatus('Limit reached', 'warn');
    addMessage('note', 'You have reached the message limit for this hour. (Not really, it is a demo. Try again any time.)');
    announce('Limit reached');
  } else {
    await think(1200);
    await stream(kind === 'voice' ? ANSWERS.voice : ANSWERS.default);
  }
  setBusy(false);
}

function askApproval() {
  sounds.play('approval-needed');
  setStatus('Waiting for your approval', 'warn');
  awaitingApproval = true;
  const li = addMessage('assistant', 'I would delete your 3 old drafts. Should I go ahead?');
  const row = document.createElement('div');
  row.className = 'actions';
  const yes = Object.assign(document.createElement('button'), { type: 'button', className: 'primary small', textContent: 'Approve' });
  const no = Object.assign(document.createElement('button'), { type: 'button', className: 'ghost small', textContent: 'Decline' });
  row.append(yes, no);
  li.append(row);
  reveal();
  announce('The assistant needs your approval: delete 3 old drafts?');
  const done = async (approved) => {
    awaitingApproval = false;
    row.remove();
    input.focus();
    sounds.play('tap');
    if (approved) {
      await tool('Deleting drafts', 900);
      await stream('Done. 3 drafts deleted. (Nothing was really deleted, this is a demo.)');
    } else {
      await stream('Okay, nothing was deleted.');
    }
    setBusy(false);
  };
  yes.addEventListener('click', () => done(true));
  no.addEventListener('click', () => done(false));
}

function fail() {
  sounds.play('error');
  setStatus('Something went wrong', 'error');
  const li = addMessage('note', 'The pretend server did not answer.');
  const retry = Object.assign(document.createElement('button'), { type: 'button', className: 'ghost small', textContent: 'Try again' });
  li.append(retry);
  reveal();
  announce('Error: the server did not answer. You can try again.');
  retry.addEventListener('click', async () => {
    if (busy) return;
    retry.remove();
    input.focus();
    sounds.play('retry');
    setBusy(true);
    await think(900);
    await stream(ANSWERS.retry);
    setBusy(false);
  });
  setBusy(false);
}

/** Returns true if the message was accepted (sent or queued), so the caller may clear the input. */
function send(text, kind = 'default') {
  if (!text.trim()) return false;
  if (busy) {
    setStatus(awaitingApproval ? 'Approve or decline the request above first' : 'One moment: the assistant is still answering', 'warn');
    return false;
  }
  const li = addMessage('user', text.trim());
  for (const chip of [...attachments.children]) li.append(chip);
  if (offline) {
    li.classList.add('waiting');
    li.append(Object.assign(document.createElement('span'), { className: 'hint', textContent: 'Waiting to send' }));
    queue.push({ li, kind });
    setStatus('Offline: your messages wait until you are back', 'warn');
    return true;
  }
  sounds.play('message-send');
  respond(kind);
  return true;
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (send(input.value)) input.value = '';
});
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    form.requestSubmit();
  }
});

const PROMPTS = {
  tool: 'Find a calm sound for "answer ready".',
  approval: 'Clean up my old drafts.',
  error: 'Summarize this video for me.',
  limit: 'Tell me everything about sound.',
};
for (const btn of document.querySelectorAll('[data-scenario]')) {
  btn.addEventListener('click', () => send(PROMPTS[btn.dataset.scenario], btn.dataset.scenario));
}

$('#attach').addEventListener('click', () => {
  const chip = document.createElement('span');
  chip.className = 'attachment';
  chip.textContent = `sketch-${attachments.children.length + 1}.png (pretend)`;
  attachments.append(chip);
  sounds.play('attachment-added');
  setStatus('File attached');
});

micBtn.addEventListener('click', async () => {
  if (micBtn.getAttribute('aria-pressed') === 'true' || busy) return;
  micBtn.setAttribute('aria-pressed', 'true');
  micBtn.textContent = 'Listening…';
  sounds.play('mic-on');
  await sleep(150);
  sounds.play('listening');
  setStatus('Listening (pretend, no microphone is used)', 'busy');
  await sleep(2400);
  sounds.stop('listening');
  sounds.play('voice-turn-end');
  await sleep(250);
  sounds.play('mic-off');
  micBtn.setAttribute('aria-pressed', 'false');
  micBtn.textContent = 'Speak';
  send('Which sound plays when an answer is done?', 'voice');
});

onlineBtn.addEventListener('click', () => {
  offline = !offline;
  onlineBtn.setAttribute('aria-pressed', String(offline));
  if (offline) {
    sounds.play('offline');
    setStatus('Offline', 'warn');
    announce('You are offline');
  } else {
    sounds.play('back-online');
    setStatus('Back online', 'done');
    announce('Back online');
    // Everything that waited is sent now; the assistant answers once, like in a real chat.
    const waiting = queue.splice(0);
    if (waiting.length) {
      setTimeout(() => {
        for (const { li } of waiting) {
          li.classList.remove('waiting');
          li.querySelector('.hint')?.remove();
        }
        sounds.play('message-send');
        respond(waiting.at(-1).kind);
      }, 500);
    }
  }
});

addMessage('assistant', 'Hi! Turn on Sound in the bar above this chat, then send a message or try one of the moments below.');

/* ---------- Library ---------- */

const groups = $('#cue-groups');
for (const group of [...new Set(CUES.map((c) => c.group))]) {
  const id = `group-${group.toLowerCase().replace(/\W+/g, '-')}`;
  const section = document.createElement('section');
  section.setAttribute('aria-labelledby', id);
  section.innerHTML = `<h3 id="${id}">${group}</h3>`;
  const list = document.createElement('ul');
  list.className = 'cues';
  for (const cue of CUES.filter((c) => c.group === group)) {
    const li = document.createElement('li');
    li.className = 'cue';
    li.innerHTML = `
      <p class="cue-name"><code>${cue.name}</code>${cue.loop ? ' <span class="tag">loop</span>' : ''}</p>
      <p class="cue-when">${cue.when}</p>
      <div class="cue-actions"></div>`;
    const actions = li.querySelector('.cue-actions');
    for (const family of FAMILIES) {
      const pair = document.createElement('span');
      pair.className = 'pair';
      const label = `Play ${family}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ghost small';
      btn.textContent = label;
      // the visible label comes first, so voice control users can say what they see (WCAG 2.5.3)
      btn.setAttribute('aria-label', `${label}: ${cue.name}, ${cue.seconds[family].toFixed(1)} seconds`);
      btn.addEventListener('click', async () => {
        const played = await sounds.play(cue.name, { force: true, family });
        if (!played) {
          btn.textContent = "Couldn't load";
          setTimeout(() => (btn.textContent = label), 2000);
          return;
        }
        const ms = cue.loop ? 2500 : cue.seconds[family] * 1000;
        btn.classList.add('is-playing');
        setTimeout(() => btn.classList.remove('is-playing'), ms);
        if (cue.loop) setTimeout(() => sounds.stop(cue.name), ms);
      });
      const dl = document.createElement('a');
      dl.href = `./sounds/${family}/${cue.name}.wav`;
      dl.download = `${cue.name}-${family}.wav`;
      dl.className = 'download';
      dl.textContent = `${family}.wav`;
      dl.setAttribute('aria-label', `Download ${cue.name}, ${family}.wav`);
      pair.append(btn, dl);
      actions.append(pair);
    }
    list.append(li);
  }
  section.append(list);
  groups.append(section);
}

const copyCredit = $('#copy-credit');
copyCredit.addEventListener('click', async () => {
  const label = 'Copy credit line';
  try {
    await navigator.clipboard.writeText($('#credit-line').textContent);
    sounds.play('copy');
    copyCredit.textContent = 'Copied';
    announce('Credit line copied');
  } catch {
    copyCredit.textContent = 'Select the text above to copy it';
    announce('Copying is not allowed here. Select the text above instead.');
  }
  setTimeout(() => (copyCredit.textContent = label), 2500);
});
