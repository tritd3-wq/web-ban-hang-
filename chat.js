const panel = document.getElementById('chatPanel');
const log = panel.querySelector('.chat-log');
const input = panel.querySelector('input');

function appendMessage(text, sender) {
  const message = document.createElement('p');
  message.className = sender;
  message.textContent = text;
  log.append(message);
}

panel.querySelector('form').addEventListener('submit', event => {
  event.preventDefault();
  const question = input.value.trim();
  if (!question) return;

  appendMessage(question, 'chat-question');
  appendMessage('Cảm ơn anh/chị! Đây là câu trả lời mẫu. Để được tư vấn trực tiếp, anh/chị có thể bấm “Gọi tư vấn” hoặc điền mẫu đăng ký trên trang.', 'chat-answer');
  input.value = '';
  input.focus();
  log.scrollTop = log.scrollHeight;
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
