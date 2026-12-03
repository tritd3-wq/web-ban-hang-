import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import defaults from '../site-defaults.js';
import { initialize } from '../server/db.js';
import { applyLayoutUpgrade, layoutVersion, planLayoutUpgrade, restoreLayoutUpgrade, upgradeApplied } from '../server/layout-upgrade.js';
import { testSite } from './helpers.mjs';

let site, cookie;
const originalFetch = globalThis.fetch;
before(async () => { site = await testSite(); });
after(async () => { globalThis.fetch = originalFetch; await site?.stop(); });
async function api(path, method = 'GET', body, authenticated = true) {
  const response = await originalFetch(site.url + path, { method,
    headers: { Origin: site.url, ...(body ? { 'Content-Type': 'application/json' } : {}), ...(authenticated && cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined });
  return { response, data: await response.json() };
}
const lead = () => ({ id: randomUUID(), name: 'Khách kiểm thử', email: randomUUID() + '@example.com', phone: '0901234567',
  company: 'Doanh nghiệp thử', needs: 'Cần tư vấn', products: ['tendoo'], consent: true, website: '', planId: defaults.plans[0].id });

test('quản trị kiểm tra đăng nhập và chỉ lưu đúng phần với revision', async () => {
  assert.equal((await api('/api/admin', 'GET', undefined, false)).response.status, 401);
  const login = await api('/api/admin?action=login', 'POST', { username: 'test-admin', password: 'test-password-only' }, false);
  assert.equal(login.response.status, 200);
  cookie = login.response.headers.get('set-cookie').split(';')[0];
  const { data: content } = await api('/api/admin');
  const info = Object.fromEntries(['person', 'role', 'hotline', 'email', 'publicEmail', 'address'].map(key => [key, content.contact.data[key]]));
  info.hotline = '0909 123 456'; info.publicEmail = 'public@example.com'; info.email = 'owner@example.com';
  const saved = await api('/api/admin', 'PUT', { section: 'contact-info', revision: content.contact.revision, data: info });
  assert.equal(saved.response.status, 200);
  assert.equal(saved.data.data.portrait, content.contact.data.portrait);
  const publicContent = (await api('/api/content')).data;
  assert.equal(publicContent.contact.hotline, info.hotline);
  assert.equal(publicContent.contact.publicEmail, info.publicEmail);
  assert.equal(publicContent.home.heroTitle, content.home.data.heroTitle);
  assert.equal((await api('/api/admin', 'PUT', { section: 'contact-info', revision: content.contact.revision, data: info })).response.status, 409);
});

test('form/API bắt buộc số điện thoại, kiểm tra email và gói đang hiển thị', async () => {
  const invalidPhone = lead(); invalidPhone.phone = '';
  assert.equal((await api('/api/leads', 'POST', invalidPhone)).response.status, 400);
  const invalidEmail = lead(); invalidEmail.email = 'sai-email';
  assert.equal((await api('/api/leads', 'POST', invalidEmail)).response.status, 400);
  const invalidPlan = lead(); invalidPlan.planId = 'goi-khong-con';
  assert.equal((await api('/api/leads', 'POST', invalidPlan)).response.status, 400);
});

test('lưu yêu cầu khi thiếu cấu hình, chống gửi lặp và giới hạn tần suất', async () => {
  const input = lead();
  const first = await api('/api/leads', 'POST', input);
  assert.equal(first.response.status, 201); assert.equal(first.data.emailStatus, 'unconfigured');
  assert.equal((await api('/api/leads', 'POST', input)).response.status, 200);
  const [count] = await site.sql`SELECT count(*) FROM leads WHERE id = ${input.id}`;
  assert.equal(Number(count.count), 1);
  await site.sql`DELETE FROM rate_limits`;
  const limited = lead();
  for (let i = 0; i < 3; i++) {
    limited.id = randomUUID(); assert.equal((await api('/api/leads', 'POST', limited)).response.status, 201);
  }
  limited.id = randomUUID(); assert.equal((await api('/api/leads', 'POST', limited)).response.status, 429);
  await site.sql`DELETE FROM rate_limits`;
});

test('Resend nhận đúng hai người nhận; mail lỗi vẫn giữ yêu cầu và kết quả gửi', async () => {
  process.env.RESEND_API_KEY = 'test-key-never-sent'; process.env.RESEND_FROM_EMAIL = 'test@example.com';
  const messages = [];
  let failing = false;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.resend.com/emails');
    messages.push(JSON.parse(options.body));
    return new Response(JSON.stringify(failing ? { message: 'mock failure' } : { id: 'test-email-' + messages.length }), { status: failing ? 500 : 200 });
  };
  try {
    const input = lead();
    const saved = await api('/api/leads', 'POST', input);
    assert.equal(saved.data.emailStatus, 'sent');
    assert.deepEqual(messages.map(message => message.to[0]).sort(), [input.email, 'owner@example.com'].sort());
    for (const message of messages) {
      assert.ok(message.text.includes(input.id)); assert.ok(message.text.includes(defaults.plans[0].name));
    }
    const [record] = await site.sql`SELECT * FROM leads WHERE id = ${input.id}`;
    assert.equal(record.email_status, 'sent'); assert.ok(record.email_id);
    failing = true;
    const second = lead();
    assert.equal((await api('/api/leads', 'POST', second)).data.emailStatus, 'failed');
    const [failed] = await site.sql`SELECT * FROM leads WHERE id = ${second.id}`;
    assert.equal(failed.email_status, 'failed');
  } finally {
    globalThis.fetch = originalFetch; delete process.env.RESEND_API_KEY; delete process.env.RESEND_FROM_EMAIL;
  }
});

let records, changes;
test('ghép poster/video đã thêm bằng UUID với mẫu mới, giữ mục khác và trạng thái ẩn', () => {
  const source = structuredClone(defaults);
  source.banners = source.banners.filter(item => !['poster-11', 'poster-12', 'poster-13'].includes(item.id));
  source.banners.push(
    { id: 'uuid-tv360', enabled: true, alt: 'TV360', desktop: 'old.webp', mobile: 'old.webp' },
    { id: 'uuid-camera', enabled: false, alt: 'Home camera', desktop: 'old.webp', mobile: 'old.webp' },
    { id: 'uuid-tracking', enabled: true, alt: 'Tendoo vận tải', desktop: 'old.webp', mobile: 'old.webp' },
    { id: 'uuid-other', enabled: true, alt: 'Ảnh riêng', desktop: 'custom.webp', mobile: 'custom.webp' });
  source.videos = source.videos.filter(item => item.id !== 'video-tammi');
  source.videos.push({ ...defaults.videos.at(-1), id: 'uuid-tammi', discoverTitle: 'TAMMI', action: 'consult' });
  const changes = planLayoutUpgrade(Object.entries(source).map(([section, data]) => ({ section, data, revision: 1 })));
  const banners = changes.find(item => item.section === 'banners').data;
  const videos = changes.find(item => item.section === 'videos').data;
  assert.equal(banners.length, 14); assert.equal(banners.find(item => item.id === 'poster-12').enabled, false);
  assert.equal(banners.at(-1).id, 'uuid-other'); assert.equal(videos.length, 7);
  assert.equal(videos.at(-1).action, 'tammi'); assert.ok(source.banners.some(item => item.id === 'uuid-camera'));
});

test('nâng cấp nội dung cũ giữ giá, người nhận mail, mục tự thêm và yêu cầu tư vấn', async () => {
  await site.sql`DELETE FROM site_content`; await initialize();
  const legacyContact = { ...defaults.contact, role: 'Chức danh cũ', email: 'owner-preserved@example.com' };
  delete legacyContact.publicEmail; delete legacyContact.contactPortrait;
  await site.sql`UPDATE site_content SET data = ${JSON.stringify(legacyContact)}::jsonb WHERE section = 'contact'`;
  await site.sql`UPDATE site_content SET data = ${JSON.stringify({ ...defaults.home, heroTitle: 'Tiêu đề cũ' })}::jsonb WHERE section = 'home'`;
  const banners = defaults.banners.filter(item => !['poster-11', 'poster-12', 'poster-13'].includes(item.id)).map(({ logoOverlay, ...item }) => item);
  banners.push({ id: 'custom-poster', enabled: true, desktop: 'custom.webp', mobile: 'custom.webp', alt: 'Ảnh tự thêm' });
  await site.sql`UPDATE site_content SET data = ${JSON.stringify(banners)}::jsonb WHERE section = 'banners'`;
  await site.sql`DELETE FROM site_content WHERE section = 'videos'`;
  const plans = structuredClone(defaults.plans); plans[0].price = 987654;
  await site.sql`UPDATE site_content SET data = ${JSON.stringify(plans)}::jsonb WHERE section = 'plans'`;
  const [countBefore] = await site.sql`SELECT count(*) FROM leads`;
  records = await site.sql`SELECT section, data, revision FROM site_content ORDER BY section`;
  changes = planLayoutUpgrade(records);
  await applyLayoutUpgrade(site.sql, records);
  const content = (await api('/api/content')).data;
  assert.equal(content.banners.length, 14); assert.equal(content.videos.length, 7);
  assert.equal(content.contact.email, legacyContact.email); assert.equal(content.contact.publicEmail, defaults.contact.publicEmail);
  assert.equal(content.plans[0].price, 987654); assert.equal(content.pageVisibility.faq, false);
  const [countAfter] = await site.sql`SELECT count(*) FROM leads`;
  assert.equal(countAfter.count, countBefore.count); assert.equal(await upgradeApplied(site.sql), true);
});

test('chạy nâng cấp/khởi tạo lại giữ chỉnh sửa sau nâng cấp; khôi phục chỉ các phần đã đổi', async () => {
  const [row] = await site.sql`SELECT data FROM site_content WHERE section = 'home'`;
  row.data.heroTitle = 'Admin sửa sau nâng cấp';
  await site.sql`UPDATE site_content SET data = ${JSON.stringify(row.data)}::jsonb, revision = revision + 1 WHERE section = 'home'`;
  assert.deepEqual(await applyLayoutUpgrade(site.sql, records), []);
  await initialize();
  assert.equal((await api('/api/content')).data.home.heroTitle, 'Admin sửa sau nâng cấp');
  await restoreLayoutUpgrade(site.sql, { version: layoutVersion, records, sections: changes.map(item => item.section) });
  const restored = await site.sql`SELECT section, data FROM site_content ORDER BY section`;
  for (const record of records) assert.deepEqual(restored.find(row => row.section === record.section).data, record.data);
  assert.equal(await upgradeApplied(site.sql), false);
});

test('hủy toàn bộ nâng cấp khi có admin thay đổi nội dung sau lúc tạo bản xem trước', async () => {
  const snapshot = await site.sql`SELECT section, data, revision FROM site_content ORDER BY section`;
  await site.sql`UPDATE site_content SET revision = revision + 1 WHERE section = 'home'`;
  await assert.rejects(applyLayoutUpgrade(site.sql, snapshot));
  assert.equal(await upgradeApplied(site.sql), false);
  const [row] = await site.sql`SELECT data FROM site_content WHERE section = 'contact'`;
  assert.equal(row.data.publicEmail, undefined);
});
