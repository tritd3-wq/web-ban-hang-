import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import sharp from 'sharp';
import { testSite } from './helpers.mjs';

const site = await testSite();
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce' });
await context.route('https://**/*', route => route.abort()); // Không gọi email/Blob/YouTube thật.
const page = await context.newPage();
const errors = [];
context.on('page', p => p.on('pageerror', error => errors.push(error.message)));
page.on('pageerror', error => errors.push(error.message));
const completed = [];
const check = (label, condition) => { assert.ok(condition, label); completed.push(label); };
await mkdir('test-results', { recursive: true });
const ready = async () => { await page.goto(site.url); await page.waitForSelector('.discover-option'); };
const noOverflow = p => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

try {
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 960 }); await ready();
    check('Bố cục ' + width + 'px không tràn ngang', await noOverflow(page));
    assert.equal(await page.locator('#cards .card').count(), 6);
    assert.equal(await page.locator('.poster-slide').count(), 13);
    assert.equal(await page.locator('.discover-option').count(), 7);
    assert.equal(await page.locator('.discover-option').last().locator('img').getAttribute('src'), 'discover-tammi.png');
    assert.equal(await page.locator('#choices input').count(), 11);
    assert.equal(await page.locator('#faq').isVisible(), false);
    await page.screenshot({ path: 'test-results/home-' + width + '.png' });
    for (const [link, target] of [
      ['nav a[href="#solutions"]', '#solutions > .section-return'],
      ['nav a[href="#discover"]', '#discover > .section-return'],
      ['#register-nav', '#register-return'],
      ['.hero .actions a[href="#tammi-contact"]', '#tammi-return']
    ]) {
      const trigger = page.locator(link); await trigger.scrollIntoViewIfNeeded();
      const previous = await page.evaluate(() => scrollY);
      await trigger.click(); await page.locator(target).waitFor({ state: 'visible' });
      await page.locator(target).click();
      await page.waitForFunction(expected => Math.abs(scrollY - expected) < 2, previous);
    }
    check('Bốn nút trở về ở ' + width + 'px', true);
    await page.locator('#name').fill('Khách đang nhập');
    await page.locator('#register-return').evaluate(button => button.hidden = true);
    await page.locator('.hero .actions a[href="#tammi-contact"]').click();
    await page.locator('#tammi-return').click();
    assert.equal(await page.locator('#name').inputValue(), 'Khách đang nhập');
    await page.locator('.register-contact-photo').scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'test-results/contact-' + width + '.png' });
  }
  check('13 poster, 7 video, 11 nhu cầu và giữ dữ liệu form', true);
  await page.setViewportSize({ width: 1440, height: 960 }); await ready();
  const firstPoster = await page.locator('.poster-slide:not([hidden]) picture img').getAttribute('src');
  await page.waitForTimeout(5200);
  check('Poster tự chuyển ảnh', firstPoster !== await page.locator('.poster-slide:not([hidden]) picture img').getAttribute('src'));
  await page.locator('.discover-option').last().click(); await page.locator('#discoverConsult').click();
  check('Video TAMMI mở phần QR', await page.locator('#tammi-return').isVisible());
  await page.locator('#cards .tendoo-consult').first().click();
  check('Chọn dịch vụ điền sẵn vào form', await page.locator('#choices input[value=tendoo]').isChecked());
  await page.locator('#cards .tendoo-price').click();
  await page.locator('#tendooPricing').getByRole('button', { name: 'Mua ngay', exact: true }).first().click();
  check('Chọn gói mở popup đăng ký đúng gói', await page.locator('#solutionConsult').isVisible());
  assert.equal(await page.locator('#scForm input[name=phone]').getAttribute('required'), '');
  await page.locator('.sc-close').click();

  const admin = await context.newPage(); admin.on('dialog', dialog => dialog.accept());
  await admin.goto(site.url + '/admin');
  await admin.locator('[name=username]').fill('test-admin'); await admin.locator('[name=password]').fill('test-password-only');
  await admin.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await admin.locator('#adminNav button').first().waitFor();
  const section = async name => { await admin.locator('#adminNav').getByRole('button', { name, exact: true }).click(); };
  const mode = value => admin.locator('#editor .toolbar select').first().selectOption(value);
  const publish = async () => {
    const result = admin.waitForResponse(response => response.url() === site.url + '/api/admin' && response.request().method() === 'PUT');
    await admin.getByRole('button', { name: 'Lưu và xuất bản', exact: true }).click();
    const response = await result; assert.equal(response.status(), 200, await response.text());
    await admin.locator('#adminStatus').filter({ hasText: 'Đã lưu và xuất bản.' }).waitFor();
  };
  await admin.locator('[name=hotline]').fill('0909 222 333');
  await admin.locator('[name=publicEmail]').fill('public-test@example.com'); await publish(); await ready();
  check('Hotline cập nhật trên tất cả liên kết gọi', await page.locator('a[href^="tel:"]').evaluateAll(links => links.every(link => link.getAttribute('href') === 'tel:0909222333')));
  assert.equal(await page.locator('.footer-email a').textContent(), 'public-test@example.com');

  // Thử chuyển WebP trong browser và tải hai kích thước bằng link Blob giả lập.
  const png = await sharp({ create: { width: 2000, height: 1000, channels: 3, background: '#ffccd5' } }).png().toBuffer();
  const uploads = [];
  await admin.route('**/api/admin?action=upload-links', route => route.fulfill({ json: { links: route.request().postDataJSON().banner
    ? ['https://vercel.com/test-blob-upload/desktop', 'https://vercel.com/test-blob-upload/mobile'] : ['https://vercel.com/test-blob-upload/logo'] } }));
  const blobRoute = async route => {
    if (route.request().method() === 'PUT') {
      const image = route.request().postDataBuffer(); const metadata = await sharp(image).metadata(); uploads.push(metadata);
      return route.fulfill({ json: { url: 'https://blob.test/images/' + metadata.width + '.webp' }, headers: { 'Access-Control-Allow-Origin': '*' } });
    }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'PUT, GET', 'Access-Control-Allow-Headers': '*' } });
    return route.fulfill({ body: await sharp(png).webp().toBuffer(), contentType: 'image/webp' });
  };
  await context.route('https://vercel.com/test-blob-upload/**', blobRoute);
  await context.route('https://blob.test/**', blobRoute);
  await section('Ảnh & poster'); await admin.getByRole('button', { name: 'Thêm mới', exact: true }).click();
  await admin.locator('.item-editor [name=alt]').fill('Poster kiểm thử');
  await admin.getByLabel('Chọn ảnh poster', { exact: true }).setInputFiles({ name: 'test.png', mimeType: 'image/png', buffer: png });
  await admin.getByRole('button', { name: 'Tải ảnh lên', exact: true }).click();
  await admin.waitForFunction(() => document.querySelector('#adminStatus').textContent.startsWith('Đã tải ảnh.') || document.querySelector('#adminStatus').dataset.error === 'true');
  assert.ok((await admin.locator('#adminStatus').textContent()).startsWith('Đã tải ảnh.'), await admin.locator('#adminStatus').textContent());
  assert.deepEqual(uploads.map(item => item.width).sort((a, b) => b - a), [1600, 768]);
  check('Tạo và tải WebP desktop/mobile', uploads.every(item => item.format === 'webp'));
  await publish(); await ready(); assert.equal(await page.locator('.poster-slide').count(), 14);
  let row = admin.locator('.item-row').filter({ hasText: 'Poster kiểm thử' });
  await row.getByRole('button', { name: 'Đưa lên Poster kiểm thử', exact: true }).click(); await publish(); await ready();
  assert.equal(await page.locator('.poster-slide').nth(12).locator('picture img').getAttribute('alt'), 'Poster kiểm thử');
  row = admin.locator('.item-row').filter({ hasText: 'Poster kiểm thử' });
  await row.locator('input[type=checkbox]').uncheck(); await publish(); await ready(); assert.equal(await page.locator('.poster-slide').count(), 13);
  await row.getByRole('button', { name: 'Xóa Poster kiểm thử', exact: true }).click(); await publish();
  check('Thêm, sắp xếp, ẩn và xóa poster phản ánh lên trang khách', true);

  await section('Trang khách'); await mode('hero');
  await admin.locator('[name=heroTitle]').fill('Tiêu đề cập nhật từ admin'); await publish(); await ready();
  assert.equal(await page.locator('.hero-title-first').textContent(), 'Tiêu đề cập nhật từ admin');
  await mode('home-register'); await admin.locator('[name=registerTitle]').fill('Liên hệ đã cập nhật'); await publish(); await ready();
  assert.equal(await page.locator('.register-contact h2').textContent(), 'Liên hệ đã cập nhật');
  await mode('home-thanks'); await admin.locator('[name=thanksMessage]').fill('Nội dung cảm ơn kiểm thử'); await publish(); await ready();
  assert.ok((await page.locator('.thanks-message').textContent()).includes('Nội dung cảm ơn kiểm thử'));
  check('Lưu riêng đầu trang, liên hệ và lời cảm ơn', true);

  await section('Dịch vụ'); await admin.locator('[name=title]').fill('Dịch vụ cập nhật từ admin'); await publish(); await ready();
  assert.equal(await page.locator('#tendoo h3').textContent(), 'Dịch vụ cập nhật từ admin');
  await admin.locator('[name=enabled]').uncheck(); await publish(); await ready();
  assert.equal(await page.locator('#cards .card').count(), 5); assert.equal(await page.locator('.discover-option').count(), 6);
  await admin.locator('[name=enabled]').check(); await publish(); await ready();
  assert.equal(await page.locator('#cards .card').count(), 6);
  check('Sửa/ẩn/bật lại dịch vụ và video liên quan', true);

  await section('Gói cước'); await admin.getByRole('button', { name: 'Thêm mới', exact: true }).click();
  await admin.locator('.item-editor [name=name]').fill('GOI-KIEM-THU'); await admin.locator('.item-editor [name=price]').fill('321000');
  await publish(); await ready(); await page.locator('#cards .tendoo-price').click();
  assert.equal(await page.locator('#tendooPricing h3').filter({ hasText: 'GOI-KIEM-THU' }).count(), 1);
  await page.locator('#tendooPricing button[aria-label^="Đóng"]').click();
  row = admin.locator('.item-row').filter({ hasText: 'GOI-KIEM-THU' });
  await row.getByRole('button', { name: 'Sửa', exact: true }).click(); await admin.locator('.item-editor [name=price]').fill('654000'); await publish();
  await ready(); await page.locator('#cards .tendoo-price').click();
  assert.ok((await page.locator('#tendooPricing article').filter({ hasText: 'GOI-KIEM-THU' }).textContent()).includes('654.000'));
  await page.locator('#tendooPricing button[aria-label^="Đóng"]').click();
  row = admin.locator('.item-row').filter({ hasText: 'GOI-KIEM-THU' });
  await row.locator('input[type=checkbox]').uncheck(); await publish(); await ready(); await page.locator('#cards .tendoo-price').click();
  assert.equal(await page.locator('#tendooPricing h3').filter({ hasText: 'GOI-KIEM-THU' }).count(), 0);
  await page.locator('#tendooPricing button[aria-label^="Đóng"]').click();
  await row.getByRole('button', { name: 'Xóa GOI-KIEM-THU', exact: true }).click(); await publish();
  check('Thêm, sửa giá, ẩn và xóa gói cập nhật popup báo giá', true);

  await section('Video'); await admin.getByRole('button', { name: 'Thêm mới', exact: true }).click();
  await admin.locator('[name=discoverTitle]').fill('Video kiểm thử'); await admin.locator('[name=videoName]').fill('Video kiểm thử');
  await admin.locator('[name=videoSource]').fill('https://youtu.be/fkFN-ZUzwr8'); await admin.locator('[name=action]').selectOption('tammi'); await publish();
  await ready(); assert.equal(await page.locator('.discover-option').count(), 8);
  await page.locator('.discover-option').last().click(); await page.locator('#discoverConsult').click(); assert.ok(await page.locator('#tammi-return').isVisible());
  row = admin.locator('.item-row').filter({ hasText: 'Video kiểm thử' });
  await row.getByRole('button', { name: 'Xóa Video kiểm thử', exact: true }).click(); await publish(); await ready();
  assert.equal(await page.locator('.discover-option').count(), 7);
  check('Video thêm/xóa và hành động TAMMI cập nhật đúng', true);

  await section('Dịch vụ'); await mode('custom'); await admin.getByRole('button', { name: 'Thêm mới', exact: true }).click();
  await admin.locator('.item-editor [name=name]').fill('Dịch vụ thử nghiệm'); await publish(); await ready();
  assert.equal(await page.locator('#cards .card').count(), 7);
  const customLink = page.locator('#cards a').filter({ hasText: 'Xem chi tiết' }).last();
  const details = await context.request.get(site.url + await customLink.getAttribute('href'));
  assert.equal(details.status(), 200); assert.ok((await details.text()).includes('Dịch vụ thử nghiệm'));
  await admin.getByRole('button', { name: 'Xóa Dịch vụ thử nghiệm', exact: true }).click(); await publish(); await ready();
  assert.equal(await page.locator('#cards .card').count(), 6);
  check('Dịch vụ tự thêm có trang riêng và xóa khỏi trang khách', true);

  await section('FAQ'); await admin.getByRole('button', { name: 'Thêm mới', exact: true }).click();
  await admin.locator('[name=question]').fill('Câu hỏi kiểm thử'); await admin.locator('[name=answer]').fill('Trả lời kiểm thử'); await publish();
  await section('Trang khách'); await mode('visibility'); await admin.locator('[name=faq]').check(); await publish(); await ready();
  assert.ok((await page.locator('#faq').textContent()).includes('Câu hỏi kiểm thử'));
  await admin.locator('[name=faq]').uncheck(); await publish(); await ready(); assert.equal(await page.locator('#faq').isVisible(), false);
  await mode('blocks'); await admin.getByRole('button', { name: 'Thêm mới', exact: true }).click();
  await admin.locator('[name=title]').fill('Thông báo kiểm thử'); await admin.locator('[name=description]').fill('Nội dung thông báo kiểm thử'); await publish(); await ready();
  assert.ok((await page.locator('.page-blocks').textContent()).includes('Nội dung thông báo kiểm thử'));
  await admin.getByRole('button', { name: 'Xóa Thông báo kiểm thử', exact: true }).click(); await publish(); await ready();
  assert.equal(await page.locator('.page-blocks').count(), 0);
  check('FAQ bật lại được và khối nội dung thêm/xóa đúng', true);

  await section('Liên hệ'); await mode('contact-images');
  await admin.getByLabel('Chọn Logo Viettel', { exact: true }).setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: png });
  await admin.locator('.upload-box').filter({ has: admin.getByLabel('Chọn Logo Viettel', { exact: true }) }).getByRole('button', { name: 'Tải ảnh lên', exact: true }).click();
  await admin.locator('#adminStatus').filter({ hasText: 'Đã tải ảnh.' }).waitFor(); await publish(); await ready();
  const logo = await page.locator('nav .logo img').getAttribute('src');
  assert.ok(logo.startsWith('https://blob.test/'));
  check('Đổi logo cập nhật header và tất cả poster có ghép logo', await page.locator('.poster-brand img').evaluateAll((images, src) => images.length === 26 && images.every(img => img.getAttribute('src') === src), logo));

  await page.locator('#name').fill('Khách gửi form'); await page.locator('#phone').fill('0901234567'); await page.locator('#email').fill('main-form@example.com');
  await page.locator('#choices input[value=tendoo]').check(); await page.locator('#form [name=consent]').check(); await page.locator('#submit').click();
  await page.locator('#success[open]').waitFor(); const requestId = await page.locator('#summary').textContent();
  assert.ok((await site.sql`SELECT id FROM leads WHERE id = ${requestId}`).length);
  await page.locator('#success').getByRole('button', { name: 'Đóng', exact: true }).click();
  await page.locator('#cards .tendoo-price').click(); await page.locator('#tendooPricing').getByRole('button', { name: 'Mua ngay', exact: true }).first().click();
  await page.locator('#scForm [name=name]').fill('Khách chọn gói'); await page.locator('#scForm [name=phone]').fill('0901234568');
  await page.locator('#scForm [name=email]').fill('package-form@example.com'); await page.locator('#scForm [name=consent]').check();
  await page.locator('#scForm [type=submit]').click(); await page.locator('#success[open]').waitFor();
  const [chosen] = await site.sql`SELECT plan_name FROM leads WHERE email = 'package-form@example.com'`;
  assert.ok(chosen.plan_name);
  await section('Yêu cầu tư vấn'); await admin.locator('tbody tr').first().waitFor();
  const statusChange = admin.waitForResponse(response => response.url().includes('action=leads') && response.request().method() === 'PATCH');
  await admin.locator('tbody select').first().selectOption('contacted'); assert.equal((await statusChange).status(), 200);
  check('Hai form lưu yêu cầu, mã xác nhận và trạng thái xử lý trong admin', true);
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 960 }); await ready();
    for (const [selector, dialog] of [['.tendoo-price', '#tendooPricing'], ['.ca-price', '#caPricing'], ['.vcontract-price', '#vcontractPricing'], ['.sinvoice-price', '#sinvoicePricing'], ['.vbhxh-price', '#bhxhPricing'], ['.ftth-price', '#ftthPricing']]) {
      await page.locator('#cards ' + selector).click();
      assert.equal(await page.locator(dialog).isVisible(), true); assert.ok(await noOverflow(page));
      await page.locator(dialog + ' button[aria-label^="Đóng"]').click();
    }
    check('Sáu popup báo giá hoạt động ở ' + width + 'px', true);
  }

  await section('Liên hệ');
  await mode('contact-info');
  for (const width of [1440, 768, 390]) {
    await admin.setViewportSize({ width, height: 960 });
    check('Admin không tràn/đè ô ở ' + width + 'px', await noOverflow(admin) && await admin.locator('.fields').evaluate(grid => {
      const labels = [...grid.querySelectorAll(':scope > label')].map(label => label.getBoundingClientRect());
      return labels.every((a, i) => labels.every((b, j) => i === j || a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1));
    }));
  }
  await admin.clock.install(); await admin.evaluate(async () => (await import('/admin-toast.js')).report('Thông báo kiểm thử'));
  await admin.clock.fastForward(10001); assert.equal(await admin.locator('#adminStatus').textContent(), '');
  check('Popup thông báo tự ẩn sau 10 giây', true);
  assert.deepEqual(errors, []);
  console.log(JSON.stringify({ passed: completed, runtimeErrors: errors }, null, 2));
  await writeFile('test-results/browser.json', JSON.stringify({ passed: completed, runtimeErrors: errors }, null, 2));
} catch (error) {
  for (const [i, p] of context.pages().entries()) await p.screenshot({ path: 'test-results/failure-' + i + '.png' }).catch(() => {});
  throw error;
} finally { await context.close(); await browser.close(); await site.stop(); }
