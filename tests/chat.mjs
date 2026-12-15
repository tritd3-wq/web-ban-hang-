// Run after npm run build with CHROME_PATH set to the local Chromium executable.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { testSite } from './helpers.mjs';

const site = await testSite();
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  for (const width of [320, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: width === 320 ? 568 : 900 } });
    await page.clock.install();
    await page.addInitScript(() => {
      window.tones = 0;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...args) {
        window.tones++;
        return start.apply(this, args);
      };
    });
    page.setDefaultTimeout(4000);
    await page.route('https://**/*', route => route.abort());
    await page.goto(site.url);
    await page.waitForSelector('#chatGreeting', { timeout: 2000 });
    await page.click('#chatOpen');
    const buttons = page.locator('#chatChoices button:visible');
    assert.equal(await buttons.count(), 5);
    await page.click('#chatMore');
    assert.equal(await buttons.count(), 10);
    const field = page.locator('#chatPanel textarea');
    for (const button of await buttons.all()) {
      await button.click();
      const expected = await button.innerText();
      assert.equal(await field.inputValue(), expected);
      assert(await field.evaluate(el => el.scrollHeight <= el.clientHeight + 1));
    }
    assert.equal(await page.locator('.chat-question').count(), 0);
    await field.fill('Tôi muốn hỏi thêm về giá');
    await page.click('#chatPanel [type=submit]');
    assert.equal(await page.locator('.chat-question').innerText(), 'Tôi muốn hỏi thêm về giá');
    const expected = ['Bảng giá Tendoo', 'quản lý bán hàng', 'USB Token', 'S-Invoice', 'TAMMI', 'tồn kho', 'vContract', 'vBHXH', 'Internet', 'ưu đãi'];
    for (const [index, button] of (await buttons.all()).entries()) {
      await button.click();
      await page.click('#chatPanel [type=submit]');
      const answer = page.locator('.chat-answer').last();
      assert((await answer.innerText()).includes(expected[index]), expected[index]);
      assert(await answer.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    }
    await page.locator('.chat-answer').nth(1).getByText('Bảng giá Viettel-CA').click();
    await page.waitForSelector('#caPricing[open]');
    await page.keyboard.press('Escape');
    await page.click('#chatOpen');
    await page.locator('.chat-answer').nth(4).getByText('Đăng ký tư vấn').click();
    assert(await page.locator('#choices input[value="sinvoice"]').isChecked());
    await page.click('#register-return');
    await page.click('#chatOpen');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    const greeting = page.locator('#chatGreeting');
    await page.clock.fastForward(60000);
    assert(!await greeting.isVisible());
    await page.keyboard.press('Escape');
    const launcher = page.locator('#chatOpen');
    const original = await launcher.boundingBox();
    await page.clock.fastForward(60000);
    const button = await launcher.boundingBox();
    const bubble = await greeting.boundingBox();
    assert.equal(button.width, original.width);
    assert.equal(button.height, original.height);
    assert(bubble.x >= 0 && bubble.y >= 0 && bubble.y + bubble.height < button.y);
    assert.equal(await greeting.evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
    assert(await greeting.isVisible());
    assert.equal(await greeting.textContent(), 'Chào anh/chị! Hôm nay anh/chị muốn xem giá, chọn dịch vụ hay gặp anh Trí ạ?');
    assert.equal(await page.evaluate(() => window.tones), 1);
    await page.clock.fastForward(8100);
    assert(!await greeting.isVisible());
    await page.click('#chatOpen');
    await page.click('#chatSound');
    await page.keyboard.press('Escape');
    await page.clock.fastForward(52000);
    assert(await greeting.isVisible());
    assert.equal(await greeting.textContent(), 'Chào anh/chị! Hôm nay anh/chị muốn xem giá, chọn dịch vụ hay gặp anh Trí ạ?');
    assert.equal(await page.evaluate(() => window.tones), 1);
    await greeting.click();
    assert(await page.locator('#chatPanel').isVisible());
    assert(!await greeting.isVisible());
    console.log(width, 'suggestions, reminders and mute OK');
    await page.close();
  }
  for (const [width, height] of [[320, 568], [375, 667], [390, 844], [568, 320], [844, 390], [768, 1024], [1366, 768], [1440, 900]]) {
    const touch = width < 900;
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
    page.setDefaultTimeout(3500);
    await page.route('https://**/*', route => route.abort());
    await page.goto(site.url);
    await page.waitForSelector('#chatGreeting', { timeout: 2000 });
    await page.waitForSelector('.discover-option');
    const label = page.locator('#chatOpen span:first-of-type');
    await label.waitFor({ state: 'visible' });
    assert.equal(await label.innerText(), 'Chat với Viettel');
    const press = selector => touch ? page.tap(selector) : page.click(selector);
    const panel = page.locator('#chatPanel');
    await press('#chatOpen');
    assert.equal(await page.locator('#chatTitle').innerText(), 'Tư vấn giải pháp số');
    assert.equal(await page.locator('#chatWelcome').innerText(), 'Chào anh/chị! Hôm nay anh/chị muốn xem giá, chọn dịch vụ hay gặp anh Trí ạ?');
    await page.fill('#chatPanel textarea', 'x'.repeat(500));
    await press('#chatPanel [type=submit]');
    await page.fill('#chatPanel textarea', 'Tôi muốn tư vấn');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('.chat-answer').count(), 2);
    await panel.evaluate(box => {
      const r = box.getBoundingClientRect();
      if (r.top < 0 || r.left < 0 || r.right > innerWidth || r.bottom > document.querySelector('#floatingCall').getBoundingClientRect().top)
        throw Error('Panel out of bounds');
      for (const el of [document.documentElement, box, ...box.querySelectorAll('.chat-log, p, form')])
        if (el.scrollWidth > el.clientWidth + 1) throw Error('Overflow ' + el.className);
      for (const el of box.querySelectorAll('button:not([hidden]),textarea')) {
        const rect = el.getBoundingClientRect();
        if (rect.width < 44 || rect.height < 44) throw Error('Small target');
      }
    });
    await press('#chatPanel [aria-label="Đóng chat"]');
    await press("#chatOpen");
    await page.keyboard.press("Escape");
    assert(!await panel.isVisible());
    const checked = await page.evaluate(async () => {
      const targets = document.querySelectorAll('#floatingCall, a[href^="tel:"], a[href^="mailto:"], .hero .actions a, .connect-qr, #discoverConsult, .tendoo-consult, #submit');
      let count = 0;
      for (const item of targets) {
        if (!item.getClientRects().length) continue;
        const target = item.getBoundingClientRect();
        const bottom = document.querySelector('#floatingCall').getBoundingClientRect().top;
        scrollTo({ top: scrollY + target.top + target.height / 2 - bottom + 40, behavior: 'instant' });
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const button = document.querySelector('#chatOpen');
        if (getComputedStyle(button).visibility === 'hidden') continue;
        const a = button.getBoundingClientRect();
        for (const control of targets) {
          const b = control.getBoundingClientRect();
          if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)
            throw Error('Overlap ' + (control.id || control.className));
        }
        count++;
      }
      return count;
    });
    assert(checked > 0);
    console.log(width, height, checked, 'positions checked');
    await page.close();
  }
  const custom = [{ id: 'chat-service', slug: 'chat-service', enabled: true, name: 'Dịch vụ thử', description: 'Thông tin dịch vụ' }];
  await site.sql`INSERT INTO site_content(section, data) VALUES ('customServices', ${JSON.stringify(custom)}::jsonb)
    ON CONFLICT (section) DO UPDATE SET data = excluded.data`;
  for (const width of [320, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: width === 320 ? 568 : 900 } });
    page.setDefaultTimeout(5000);
    await page.route('https://**/*', route => route.abort());
    for (const slug of ['chat-service', 'missing']) {
      const response = await page.goto(site.url + '/dich-vu/' + slug);
      await page.waitForSelector('#chatGreeting', { timeout: 2000 });
      assert.equal(response.status(), slug === 'missing' ? 404 : 200);
      await page.click('#chatOpen');
      assert.equal(await page.locator('#chatPanel').count(), 1);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.locator('#chatChoices button').first().click();
      await page.click('#chatPanel [type=submit]');
      await page.getByText('Bảng giá Viettel-CA', { exact: true }).click();
      await page.waitForSelector('#caPricing[open]');
    }
    for (const [index, id] of [[4, 'chat-service'], [3, 'sinvoice']]) {
      await page.goto(site.url + '/dich-vu/chat-service');
      await page.click('#chatOpen');
      await page.locator('#chatChoices button').nth(index).click();
      await page.click('#chatPanel [type=submit]');
      await page.locator('.chat-answer').getByText('Đăng ký tư vấn').click();
      await page.waitForSelector('#choices input[value="' + id + '"]:checked', { state: 'attached' });
    }
    console.log(width, 'service pages, price and registration OK');
    await page.close();
  }
} finally {
  await browser.close();
  await site.stop();
}
