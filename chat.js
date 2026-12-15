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
