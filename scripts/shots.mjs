// Plays a scripted round in a real browser and saves screenshots to shots/.
// Usage: python3 -m http.server 8080 &  node scripts/shots.mjs [baseUrl]
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';

const require = createRequire(import.meta.url);
let playwright;
for (const p of ['playwright', '/opt/npm-tools/node_modules/playwright']) {
  try { playwright = require(p); break; } catch { /* try next */ }
}
const BASE = process.argv[2] || 'http://localhost:8080/';
const words = readFileSync(new URL('../content/words.txt', import.meta.url), 'utf8').split('\n').filter(Boolean);
mkdirSync('shots', { recursive: true });

function bestWords(tiles, n = 3) {
  const pool = {};
  for (const t of tiles) pool[t.toLowerCase()] = (pool[t.toLowerCase()] || 0) + 1;
  const fits = (w) => { const c = { ...pool }; for (const ch of w) { if (!c[ch]) return false; c[ch]--; } return true; };
  const picked = [];
  const left = { ...pool };
  for (const w of words.filter(fits).sort((a, b) => b.length - a.length)) {
    const c = { ...left };
    let ok = true;
    for (const ch of w) { if (!c[ch]) { ok = false; break; } c[ch]--; }
    if (ok) { picked.push(w); Object.assign(left, c); }
    if (picked.length >= n) break;
  }
  return picked;
}

async function run(viewport, tag, colorScheme = 'light') {
  const browser = await playwright.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const page = await browser.newPage({ viewport, colorScheme, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const shot = (name) => page.screenshot({ path: `shots/${tag}-${name}.png` });

  await page.goto(BASE);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('.home');
  await page.waitForTimeout(400);
  await shot('1-home');

  await page.click('text=Play today\'s game');
  await page.waitForSelector('.howto');
  await shot('2-howto');
  await page.click('text=Start the game');
  await page.waitForSelector('.bank');
  await shot('3-bank-start');

  for (let i = 0; i < 9; i++) {
    const answer = await page.evaluate((i) => {
      const s = JSON.parse(localStorage.getItem('bankroll')).inProgress.bank;
      const p = s.prompts[s.index];
      const pick = p.answers[(i * 3) % p.answers.length];
      return s.usedAnswers.includes(pick.a) ? p.answers.find((a) => !s.usedAnswers.includes(a.a)).a : pick.a;
    }, i);
    await page.fill('.answer', answer);
    await page.press('.answer', 'Enter');
    await page.waitForTimeout(i === 8 ? 300 : 120);
  }
  await page.fill('.answer', 'definitely wrong');
  await page.press('.answer', 'Enter');
  await page.waitForTimeout(700);
  await shot('4-bank-mid');
  await page.click('.bank .btn.ghost');
  await page.waitForTimeout(400);

  // Jump the clock: push the start time back so the bank phase ends.
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('bankroll'));
    d.inProgress.bank.startMs -= 200000;
    localStorage.setItem('bankroll', JSON.stringify(d));
  });
  await page.reload();
  await page.waitForSelector('.interstitial');
  await shot('5-market-open');
  await page.waitForSelector('.cash', { timeout: 10000 });
  await page.waitForTimeout(1200);
  const tiles = await page.evaluate(() => JSON.parse(localStorage.getItem('bankroll')).inProgress.cash.tiles.map((t) => t.ch));
  const plan = bestWords(tiles);
  if (plan[0]) {
    await page.keyboard.type(plan[0].slice(0, -1));
    await page.waitForTimeout(400);
    await shot('6-cash-building');
    await page.keyboard.type(plan[0].slice(-1));
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
  }
  for (const w of plan.slice(1)) {
    await page.keyboard.type(w);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
  }
  await shot('7-cash-ledger');
  await page.click('text=Close market');
  await page.waitForSelector('.receipt');
  await page.waitForTimeout(2400);
  await shot('8-receipt');
  await page.click('text=Back to home');
  await page.waitForTimeout(400);
  await shot('9-home-played');

  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('bankroll'));
    d.balance = 25000;
    localStorage.setItem('bankroll', JSON.stringify(d));
  });
  await page.reload();
  await page.click('text=Shop');
  await page.waitForSelector('.shop');
  await page.click('.shop-item:has-text("Copper Penny") button');
  await page.waitForTimeout(300);
  await shot('10-shop');
  await page.click('text=Back');
  await page.click('text=Statement');
  await page.waitForTimeout(200);
  await shot('11-statement');

  console.log(`${tag}: tiles ${tiles.join('')} words ${plan.join(',')} errors ${errors.length}`);
  if (errors.length) console.log(errors.join('\n'));
  await browser.close();
}

await run({ width: 390, height: 844 }, 'phone');
await run({ width: 1280, height: 800 }, 'desktop');
await run({ width: 390, height: 844 }, 'dark', 'dark');
