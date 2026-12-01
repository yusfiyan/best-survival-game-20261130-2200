// Take the entry's real-render screenshots with Playwright: 1280x720 JPEGs of staged scenes.
// Serve the game first: node serve.ts (http://127.0.0.1:8080). Then: node shot.mjs
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

mkdirSync('screenshots', { recursive: true });
const shots = [
  ['1-start.jpg', 'start'],
  ['2-day.jpg', 'day'],
  ['3-night.jpg', 'night'],
  ['4-dawn.jpg', 'dawn'],
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.error('PAGEERROR', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.error('CONSOLE', m.text()); });
for (const [file, shot] of shots) {
  await page.goto(`http://127.0.0.1:8080/?shot=${shot}&seed=7`);
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 20000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `screenshots/${file}`, type: 'jpeg', quality: 88 });
  console.log('saved', file);
}
await browser.close();
