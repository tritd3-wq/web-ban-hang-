// Run after npm run build with CHROME_PATH set to the local Chromium executable.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { testSite } from './helpers.mjs';

const site = await testSite();
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
try {
  for (const [width, height] of [[320, 568], [375, 667], [390, 844], [568, 320], [844, 390], [768, 1024], [1366, 768], [1440, 900]]) {
    const touch = width < 900;
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce' });
    page.setDefaultTimeout(3500);
    await page.route('https://**/*', route => route.abort());
    await page.goto(site.url);
    await page.waitForSelector('.discover-option');
    const label = page.locator('#chatOpen span');
    await label.waitFor({ state: 'visible' });
    assert.equal(await label.innerText(), 'Chat tư vấn');
    const press = selector => touch ? page.tap(selector) : page.click(selector);
    const panel = page.locator('#chatPanel');
    await press('#chatOpen');
    await page.fill('#chatPanel input', 'x'.repeat(500));
    await press('#chatPanel [type=submit]');
    await page.fill('#chatPanel input', 'Tôi muốn tư vấn');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('.chat-answer').count(), 2);
    await panel.evaluate(box => {
      const r = box.getBoundingClientRect();
      if (r.top < 0 || r.left < 0 || r.right > innerWidth || r.bottom > document.querySelector('#floatingCall').getBoundingClientRect().top)
        throw Error('Panel out of bounds');
      for (const el of [document.documentElement, box, ...box.querySelectorAll('.chat-log, p, form')])
        if (el.scrollWidth > el.clientWidth + 1) throw Error('Overflow ' + el.className);
      for (const el of box.querySelectorAll('button,input')) {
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
} finally {
  await browser.close();
  await site.stop();
}
