import { questions, answerFor } from './chat-answers.js';
import { visitSection } from './navigation.js';

let content;
export function setChatContent(data) {
  content = data;
}

const panel = document.getElementById('chatPanel');
const log = panel.querySelector('.chat-log');
const send = panel.querySelector('[type=submit]');
const input = panel.querySelector('textarea');

function appendMessage(text, sender) {
  const message = document.createElement('p');
  message.className = sender;
  message.textContent = text;
  log.append(message);
  return message;
}

panel.querySelector('form').addEventListener('submit', event => {
  event.preventDefault();
  const question = input.value.trim();
  if (!question) return;

  appendMessage(question, 'chat-question');
  const { text, prices = [], register } = answerFor(question, content);
  const reply = appendMessage(text, 'chat-answer');
  function action(label, open) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = () => {
      panel.hidePopover();
      open();
    };
    reply.append(button);
  }
  for (const [id, name] of prices) {
    const price = document.querySelector('#cards #' + id + ' .tendoo-actions button');
    if (price) action('Bảng giá ' + name, () => price.click());
  }
  if (register) action('Đăng ký tư vấn', () => {
    const choice = Array.from(document.querySelectorAll('#choices input')).find(item => item.value === register);
    if (choice) choice.checked = true;
    visitSection('form', launcher);
  });
  input.value = '';
  send.disabled = true;
  input.style.height = '';
  input.focus();
  log.scrollTop += reply.getBoundingClientRect().top - log.getBoundingClientRect().top - 8;
});

// Keep the launcher above the call button and clear of in-page contact controls.
const launcher = document.getElementById('chatOpen');
const call = document.getElementById('floatingCall');
const contacts = [
  'a[href^="tel:"]:not(#floatingCall)', 'a[href^="mailto:"]', 'a[href="#form"]',
  'a[href="#register"]', 'a[href="#tammi-contact"]', '.connect-qr', '#tammi-return',
  '#discoverConsult', '.tendoo-consult', '#submit'
].join(',');

function positionLauncher() {
  if (document.querySelector('dialog[open]')) return;
  const { left, right, height } = launcher.getBoundingClientRect();
  const bottom = call.getBoundingClientRect().top - 12;
  let top = bottom - height;
  const obstacles = Array.from(document.querySelectorAll(contacts), item => item.getBoundingClientRect())
    .filter(rect => rect.width && rect.right > left - 6 && rect.left < right + 6 && rect.top < bottom + 6)
    .sort((a, b) => b.top - a.top);
  for (const rect of obstacles) {
    if (rect.bottom + 6 > top) top = rect.top - height - 6;
  }
  // On very short screens the contact controls can fill the entire right edge.
  launcher.style.visibility = top < 6 ? 'hidden' : '';
  launcher.style.bottom = (document.documentElement.clientHeight - top - height) + 'px';
}

let frame;
function schedulePosition() {
  if (frame) return;
  frame = requestAnimationFrame(() => {
    frame = null;
    positionLauncher();
  });
}
window.addEventListener('scroll', schedulePosition, { passive: true });
window.addEventListener('resize', schedulePosition);
document.addEventListener('close', schedulePosition, true);
new ResizeObserver(schedulePosition).observe(document.body);
positionLauncher();

function resizeInput() {
  send.disabled = !input.value.trim();
  input.style.height = 'auto';
  input.style.height = (input.scrollHeight + 2) + 'px';
}
input.addEventListener('input', resizeInput);
input.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    input.form.requestSubmit();
  }
});

const choices = document.getElementById('chatChoices');
const more = document.getElementById('chatMore');
questions.forEach(([, , question], index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = question;
  button.hidden = index >= 5;
  button.onclick = () => {
    input.value = question;
    resizeInput();
    input.focus();
  };
  choices.append(button);
});
more.onclick = () => {
  const expanded = more.getAttribute('aria-expanded') !== 'true';
  more.setAttribute('aria-expanded', String(expanded));
  more.textContent = expanded ? 'Thu gọn ▴' : 'Xem thêm gợi ý ▾';
  for (const button of Array.from(choices.children).slice(5)) button.hidden = !expanded;
};

const greeting = document.getElementById('chatGreeting');
const sound = document.getElementById('chatSound');
let audio;
let muted = false;
function enableAudio() {
  if (muted || !window.AudioContext || audio?.state === 'running') return;
  audio ??= new AudioContext();
  audio.resume().catch(() => {});
}
document.addEventListener('click', enableAudio);
document.addEventListener('keydown', enableAudio);
sound.onclick = () => {
  muted = !muted;
  sound.classList.toggle('muted', muted);
  sound.title = muted ? 'Bật âm báo' : 'Tắt âm báo';
  sound.setAttribute('aria-label', sound.title);
};

function chime() {
  if (muted || audio?.state !== 'running') return;
  const tone = audio.createOscillator();
  const gain = audio.createGain();
  const now = audio.currentTime;
  tone.frequency.value = 660;
  tone.frequency.setValueAtTime(880, now + 0.12);
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.07, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
  tone.connect(gain).connect(audio.destination);
  tone.start(now);
  tone.stop(now + 0.5);
}

function clearGreeting() {
  greeting.textContent = '';
  schedulePosition();
}
panel.addEventListener('beforetoggle', clearGreeting);
document.addEventListener('visibilitychange', clearGreeting);
setInterval(() => {
  if (document.hidden || panel.matches(':popover-open') || document.querySelector('dialog[open]')) return;
  greeting.textContent = document.getElementById('chatWelcome').textContent;
  positionLauncher();
  if (launcher.style.visibility === 'hidden') return clearGreeting();
  chime();
  setTimeout(clearGreeting, 8000);
}, 60000);
