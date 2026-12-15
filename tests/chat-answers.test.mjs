import test from 'node:test';
import assert from 'node:assert/strict';
import { answerFor, questions } from '../chat-answers.js';
import defaults from '../site-defaults.js';

test('Mỗi câu gợi ý có câu trả lời riêng, kể cả khi khách bỏ dấu câu', () => {
  const answers = questions.map(([, , question, previous]) => {
    const result = answerFor(question, defaults);
    assert.deepEqual(answerFor(previous, defaults), result);
    assert.deepEqual(answerFor(question.toUpperCase().replace('?', ''), defaults), result);
    return result.text;
  });
  assert.equal(new Set(answers).size, 10);
});

test('Dùng giá, ưu đãi và liên hệ của trang đang xem', () => {
  const content = structuredClone(defaults);
  const ask = id => answerFor(questions.find(([key]) => key === id)[2], content);
  for (const [service, group] of [['viettel-ca', 'new'], ['sinvoice', 'single'], ['vbhxh', 'new']]) {
    content.plans.find(p => p.service === service && p.group === group).price = 1234567;
    assert.match(ask(service).text, /1\.234\.567đ/);
  }
  content.contact.hotline = '0900 123 456';
  assert.match(ask('contact').text, /0900 123 456/);
  content.services.find(s => s.id === 'ftth').priceNote = 'Ưu đãi thử nghiệm';
  assert.match(ask('offers').text, /Ưu đãi thử nghiệm/);
  content.services = content.services.filter(s => s.id !== 'ftth');
  assert.doesNotMatch(ask('offers').text, /Ưu đãi thử nghiệm/);
  assert(!ask('prices').prices.some(([id]) => id === 'ftth'));
});

test('Không báo giá khi chưa tải được dữ liệu hoặc khách nhập câu khác', () => {
  assert.match(answerFor(questions[2][2], null).text, /chưa tải/);
  assert.match(answerFor('Giá này có áp dụng cho tôi?', defaults).text, /chưa có câu trả lời/);
});
