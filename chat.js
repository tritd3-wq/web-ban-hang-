import { questions, answerFor } from './chat-answers.js';
import { visitSection } from './navigation.js';
import { request } from './ui.js';

document.body.insertAdjacentHTML('beforeend', `
<button id="chatOpen" popovertarget="chatPanel" aria-label="Mở Chat với Viettel">
  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">
    <path d="M4 18a9 9 0 1 1 5 2.5L3 22z"/><path d="M7 10h10M7 14h7"/>
  </svg>
  <span>Chat với Viettel</span>
</button>
<button type="button" id="chatGreeting" popovertarget="chatPanel" aria-live="polite"></button>
<section id="chatPanel" popover role="dialog" aria-labelledby="chatTitle">
  <div class="chat-head">
    <button type="button" id="chatSound" aria-label="Tắt âm báo" title="Tắt âm báo">
      <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17a9.5 9.5 0 1 1 5 4L3 22z"/><path class="mute-mark" d="M2 2l20 20"/></svg>
    </button>
    <div><strong id="chatTitle">Tư vấn giải pháp số</strong><small>Viettel Đồng Nai · Trả lời tự động</small></div>
    <button type="button" popovertarget="chatPanel" popovertargetaction="hide" aria-label="Đóng chat">
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
    </button>
  </div>
  <div class="chat-log" role="log" aria-label="Nội dung trò chuyện">
    <p id="chatWelcome">Chào anh/chị! Hôm nay anh/chị muốn xem giá, chọn dịch vụ hay gặp anh Trí ạ?</p>
    <div id="chatSuggestions">
      <strong>Câu hỏi gợi ý</strong>
      <div id="chatChoices"></div>
      <button type="button" id="chatMore" aria-controls="chatChoices" aria-expanded="false">Xem thêm gợi ý ▾</button>
    </div>
  </div>
  <form>
    <textarea rows="1" aria-label="Câu hỏi" aria-describedby="chatPrivacy" placeholder="Nhập câu hỏi của bạn..." maxlength="500" required autofocus></textarea>
    <button type="submit" aria-label="Gửi" disabled>
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M22 2L3 9l8 4 4 8zM11 13L22 2"/></svg>
    </button>
  </form>
  <small id="chatPrivacy">Vui lòng không nhập số điện thoại hay email vào khung chat.</small>
</section>
`);

const detail = document.body.classList.contains('service-detail');
let content;
if (detail) request('/api/content').then(setChatContent).catch(() => setChatContent(null));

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
    else if (detail) action('Bảng giá ' + name, () => location.assign('/?bang-gia=' + encodeURIComponent(id)));
  }
  if (register) action('Đăng ký tư vấn', () => {
    if (detail) {
      const current = document.querySelector('.service-detail .actions a');
      const target = register === true ? current?.href || '/#register' : '/?dich-vu=' + encodeURIComponent(register) + '#register';
      location.assign(target);
      return;
    }
    const choice = Array.from(document.querySelectorAll('#choices input')).find(item => item.value === register);
    if (choice) choice.checked = true;
    visitSection('form', launcher);
  });
  if (detail && (register || !content)) {
    const phone = document.body.dataset.phone;
    if (phone) action('Gọi tư vấn', () => location.assign('tel:' + phone));
  }
  input.value = '';
  send.disabled = true;
  input.style.height = '';
  input.focus();
  log.scrollTop += reply.getBoundingClientRect().top - log.getBoundingClientRect().top - 8;
});

// Keep the launcher above the call button and clear of in-page contact controls.
const launcher = document.getElementById('chatOpen');
const call = document.getElementById('floatingCall');
const greeting = document.getElementById('chatGreeting');
const contacts = [
  'a[href^="tel:"]:not(#floatingCall)', 'a[href^="mailto:"]', 'a[href="#form"]',
  'a[href="#register"]', 'a[href="#tammi-contact"]', '.connect-qr', '#tammi-return',
  '.service-detail .actions', '#discoverConsult', '.tendoo-consult', '#submit'
].join(',');

function positionLauncher() {
  if (document.querySelector('dialog[open]')) return;
  const button = launcher.getBoundingClientRect();
  const bubble = greeting.getBoundingClientRect();
  const gap = bubble.height ? bubble.height + 14 : 0;
  const height = button.height + gap;
  const left = gap ? Math.min(bubble.left, button.left) : button.left;
  const right = button.right;
  const bottom = call ? call.getBoundingClientRect().top - 12
    : document.documentElement.clientHeight - parseFloat(getComputedStyle(panel).bottom);
  let top = bottom - height;
  const obstacles = Array.from(document.querySelectorAll(contacts), item => item.getBoundingClientRect())
    .filter(rect => rect.width && rect.right > left - 6 && rect.left < right + 6 && rect.top < bottom + 6)
    .sort((a, b) => b.top - a.top);
  for (const rect of obstacles) {
    if (rect.bottom + 6 > top) top = rect.top - height - 6;
  }
  // When both cannot fit, keep the launcher available on its own.
  if (top < 6 && gap) {
    greeting.textContent = '';
    return positionLauncher();
  }
  const offset = document.documentElement.clientHeight - top - height;
  if (gap) greeting.style.bottom = (offset + button.height + 14) + 'px';
  // On very short screens the contact controls can fill the entire right edge.
  launcher.style.visibility = top < 6 ? 'hidden' : '';
  launcher.style.bottom = offset + 'px';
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
function showGreeting() {
  if (document.hidden || panel.matches(':popover-open') || document.querySelector('dialog[open]')) return;
  greeting.textContent = matchMedia('(max-height: 360px)').matches
    ? 'Chào anh/chị! Em giúp gì được ạ?'
    : document.getElementById('chatWelcome').textContent;
  positionLauncher();
  if (!greeting.textContent) return;
  chime();
  setTimeout(clearGreeting, 8000);
}

function startGreetings() {
  showGreeting();
  setInterval(showGreeting, 60000);
}
document.addEventListener('visibilitychange', clearGreeting);
if (document.hidden) {
  document.addEventListener('visibilitychange', startGreetings, { once: true });
} else {
  startGreetings();
}
