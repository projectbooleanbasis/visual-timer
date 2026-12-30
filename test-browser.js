const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { wedge } = require('./timer');

const site = new URL(process.argv[2] || 'http://localhost:8000/');

async function test() {
  const browser = await chromium.launch();
  try {
    for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
      const context = await browser.newContext({ viewport, isMobile: true, hasTouch: true });
      try {
        await testTimer(context);
        console.log(`Browser checks passed at ${viewport.width}×${viewport.height}`);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}

async function testTimer(context) {
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.chimeNotes = [];
    const createOscillator = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      const oscillator = createOscillator.call(this);
      const start = oscillator.start.bind(oscillator);
      oscillator.start = time => {
        window.chimeNotes.push({ frequency: oscillator.frequency.value, time });
        start(time);
      };
      return oscillator;
    };
  });
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await page.goto(site.href);

  const dial = page.locator('#dial');
  const minutes = page.locator('#minutes');
  const box = await dial.boundingBox();
  assert.ok(box);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), page.viewportSize().width);
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const radius = box.width * 0.4;

  const touch = await context.newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart', touchPoints: [{ x: center.x + radius, y: center.y }]
  });
  await page.waitForFunction(() => document.querySelector('#minutes').value === '15');
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchMove', touchPoints: [{ x: center.x, y: center.y + radius }]
  });
  await page.waitForFunction(() => document.querySelector('#minutes').value === '30');
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });

  await dial.tap({ position: { x: box.width / 2, y: box.height * 0.1 } });
  assert.equal(await minutes.inputValue(), '60');
  await dial.tap({ position: { x: box.width / 2, y: box.height / 2 } });
  assert.equal(await minutes.inputValue(), '60');
  await dial.tap({ position: { x: box.width * 0.9, y: box.height / 2 } });
  assert.equal(await minutes.inputValue(), '15');

  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));
  await page.locator('#begin').tap();
  assert.equal(await page.locator('#readout').textContent(), '15:00');
  assert.equal(await page.locator('#wedge').getAttribute('d'), wedge(1));
  await page.clock.fastForward(450_000);
  assert.equal(await page.locator('#readout').textContent(), '07:30');
  const handY = Number(await page.locator('#hand').getAttribute('y2'));
  assert.ok(Math.abs(handY - 285) < 1, `Halfway hand position was ${handY}`);

  const toggle = page.locator('#toggle');
  await toggle.tap();
  assert.equal(await toggle.textContent(), 'Resume');
  await page.clock.fastForward(10_000);
  assert.equal(await page.locator('#readout').textContent(), '07:30');
  await toggle.tap();
  await page.clock.fastForward(450_000);
  assert.equal(await page.locator('#status').textContent(), 'Time is up!');
  assert.equal(await page.locator('#readout').textContent(), '00:00');
  assert.equal(await page.locator('#wedge').getAttribute('d'), '');
  await page.clock.fastForward(2_000);
  const notes = await page.evaluate(() => window.chimeNotes);
  assert.deepEqual(notes.map(note => Math.round(note.frequency)), [523, 659, 784, 1047, 784, 1047]);
  assert.ok(notes.every((note, i) => i === 0 || Math.abs(note.time - notes[i - 1].time - 0.19) < 0.001));

  await page.locator('#back').tap();
  await page.clock.resume();
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  const manifest = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    const data = await (await fetch(link.href)).json();
    return {
      display: data.display,
      start: new URL(data.start_url, link.href).href,
      scope: new URL(data.scope, link.href).href
    };
  });
  assert.deepEqual(manifest, { display: 'standalone', start: site.href, scope: site.href });

  await context.setOffline(true);
  const offlineURL = new URL('?offline-test=1', site);
  await page.goto(offlineURL.href);
  assert.equal(await minutes.inputValue(), '15');
  await page.locator('#begin').tap();
  assert.equal(await page.locator('#readout').textContent(), '15:00');
  const iconsLoadedOffline = await page.evaluate(async () => {
    const manifest = await (await fetch('manifest.webmanifest')).json();
    const results = await Promise.all(manifest.icons.map(icon => fetch(icon.src)));
    return results.every(response => response.ok && response.headers.get('content-type')?.startsWith('image/png'));
  });
  assert.ok(iconsLoadedOffline);
}

test().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
