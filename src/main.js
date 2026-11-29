import { BANK_SECONDS } from './core/config.js';
import { dateKey, loadDailyPuzzle, loadRandomPuzzle, puzzleNumber } from './core/daily.js';
import { createBank, submit, skip, timeLeftMs, isOver, currentPrompt, nextSkipCost } from './core/bank.js';
import { createCashIn, attachDictionary, tryCash, refund, available, cashTimeLeftMs, cashTotalMs, cashSeconds, cashedTotal } from './core/cashin.js';
import { BONUS_WORD_VALUE } from './core/bonus.js';
import { longestPossible, longestSummary } from './core/longest.js';
import { wordValue, dayTotal } from './core/score.js';
import { loadDictionary, makeIsWord } from './core/dict.js';
import { createStore, recordDay, recordUnlimited, stats } from './core/store.js';
import { buy, equip, itemById, retireItems } from './core/shop.js';
import { compareTiles } from './core/tiles.js';
import { shareText, money } from './core/share.js';
import { h, tile, toast } from './ui/dom.js';
import { shake, wobble, flyTile, flip, stamp, countUp, printReceipt, phaseCard, trayRise } from './ui/fx.js';
import { sfx, setMuted, setPack, previewPack } from './ui/audio.js';
import * as S from './ui/screens.js';

const app = document.getElementById('app');
const store = createStore();
let data = store.load();
// Badges left the shop; anyone who bought one gets their cash back.
const badgeRefund = retireItems(data);
if (badgeRefund) store.save(data);
let loop = null;
let keyHandler = null;

// Unlimited: replayable rounds of random library prompts. An unlimited round is never
// saved mid-play and never touches the bankroll, streak, daily stats or today's game.
// Only a small personal record (rounds played, best total) is kept.
let unlimitedRound = false;
// Bumped when a round starts or is abandoned, so a step still waiting (like the
// "Market open" card) can tell its round is gone and stop.
let roundId = 0;

/** Leave an Unlimited round for the home screen. Nothing is recorded. */
function quitUnlimited() {
  roundId++;
  unlimitedRound = false;
  ending = false;
  home();
}

const fetchJson = async (path) => {
  try {
    const r = await fetch(path, { cache: 'no-cache' });
    return r.ok ? await r.json() : null;
  } catch { return null; }
};
const fetchText = async (path) => {
  const r = await fetch(path);
  if (!r.ok) throw new Error(`Could not load ${path}`);
  return r.text();
};
// The word list, loaded once. A failed load is forgotten so "Try again" really retries.
let dictPromise = null;
let dictWords = null;
const getWords = () => (dictPromise ??= loadDictionary(fetchText).then(
  (set) => (dictWords = set),
  (e) => { dictPromise = null; throw e; },
));
const getDict = async () => makeIsWord(await getWords());

/** Shown when today's prompts or the dictionary can't load (usually offline). */
function loadError(onRetry, { canGoHome = true } = {}) {
  show(S.errorScreen({ offline: navigator.onLine === false, onRetry, onHome: canGoHome ? home : null }));
}

const today = () => dateKey(new Date());
const save = () => store.save(data);

function applyCosmetics() {
  const root = document.documentElement;
  root.dataset.tiles = data.equipped.tiles;
  root.dataset.accent = data.equipped.accent;
  setPack(data.equipped.sound);
  setMuted(data.settings.muted);
}

function show(node) {
  stopLoop();
  app.replaceChildren(node);
  window.scrollTo(0, 0);
}

function stopLoop() {
  if (loop) cancelAnimationFrame(loop);
  loop = null;
  if (keyHandler) document.removeEventListener('keydown', keyHandler);
  keyHandler = null;
}

function runTimer(timer, totalMs, getLeft, onEnd) {
  let lastSec = null;
  const frame = () => {
    const left = getLeft();
    const s = timer.update(left, totalMs);
    if (left <= 10000 && s !== lastSec && left > 0) sfx.tick();
    lastSec = s;
    if (left <= 0) { loop = null; onEnd(); return; }
    loop = requestAnimationFrame(frame);
  };
  frame();
}

/* ---------- Home ---------- */

let countdownTimer = null;
function nextMidnightCountdown(el) {
  clearInterval(countdownTimer);
  const tick = () => {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const s = Math.max(0, Math.floor((next - now) / 1000));
    el.textContent = `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m`;
    if (s === 0) { clearInterval(countdownTimer); home(); }
  };
  tick();
  countdownTimer = setInterval(tick, 15000);
}

function home() {
  const key = today();
  const played = data.days[key];
  const countdown = h('span');
  show(S.homeScreen({
    data,
    number: puzzleNumber(key),
    todayKey: key,
    played,
    stats: stats(data, key),
    countdown,
    onPlay: () => (Object.keys(data.days).length ? startGame() : howTo(true)),
    onUnlimited: startUnlimited,
    onReceipt: () => receipt(key),
    onShop: shop,
    onStats: statement,
    onHowTo: () => howTo(false),
    onMute: () => { data.settings.muted = !data.settings.muted; save(); applyCosmetics(); home(); },
  }));
  if (played) nextMidnightCountdown(countdown);
}

function howTo(thenPlay) {
  show(S.howToScreen({ onBack: home, onPlay: thenPlay ? startGame : null }));
}

/* ---------- Bank phase ---------- */

// Set while a round is loading, so a double tap on Play can't start it twice.
let starting = false;

async function startGame() {
  if (starting) return;
  const key = today();
  if (data.days[key]) return home();
  starting = true;
  try {
    // Load the dictionary up front too, so a round never starts that can't be cashed in.
    const [puzzle] = await Promise.all([loadDailyPuzzle(key, fetchJson), getWords()]);
    if (data.days[key]) return home();
    unlimitedRound = false;
    roundId++;
    const bank = createBank(puzzle, Date.now());
    data.inProgress = { dateKey: key, phase: 'bank', bank, cash: null };
    save();
    bankPhase(bank);
  } catch {
    loadError(startGame);
  } finally {
    starting = false;
  }
}

async function startUnlimited() {
  if (starting) return; // ignore a double tap while the prompts load
  starting = true;
  try {
    const [puzzle] = await Promise.all([loadRandomPuzzle(today(), fetchJson), getWords()]);
    unlimitedRound = true;
    roundId++;
    bankPhase(createBank(puzzle, Date.now()));
  } catch {
    loadError(startUnlimited);
  } finally {
    starting = false;
  }
}

function bankPhase(bank) {
  const timer = S.timerEl();
  const skipLabel = () => `Skip (−${nextSkipCost(bank)}s)`;
  const ui = S.bankScreen({
    number: bank.number,
    timer,
    prompt: currentPrompt(bank)?.text ?? '',
    tiles: bank.tiles,
    skipLabel: skipLabel(),
    onMenu: unlimitedRound ? quitUnlimited : null,
    bonusWord: bank.bonusWord,
    onSubmit: (value) => {
      if (!value.trim()) return;
      const res = submit(bank, value, Date.now());
      if (res.ok) {
        const t = tile(res.letter);
        // Keep the tray sorted: vowels first, then consonants, A to Z.
        const after = [...ui.tray.children].find((el) => compareTiles(el.textContent, res.letter) > 0);
        ui.tray.insertBefore(t, after ?? null);
        flyTile(ui.input, t);
        sfx.bank(bank.tiles.length);
        ui.count.textContent = S.tileCount(bank.tiles.length);
        ui.hint.className = 'hint good';
        ui.hint.textContent = res.corrected
          ? `Did you mean ${res.spelled}? Banked ${res.letter}`
          : `Banked ${res.letter} for ${res.answer}`;
        ui.input.value = '';
        ui.paint();
        nextPrompt();
      } else if (res.reason !== 'over') {
        shake(ui.input);
        sfx.miss();
        ui.hint.className = 'hint bad';
        ui.hint.textContent = res.reason === 'used' ? `You already banked that answer ${unlimitedRound ? 'this round' : 'today'}` : 'Not on the list. Try another answer';
      }
      save();
      if (isOver(bank, Date.now())) endBank(bank);
    },
    onSkip: () => {
      const r = skip(bank, Date.now());
      save();
      if (r.over) return endBank(bank);
      ui.hint.className = 'hint';
      ui.hint.textContent = `Skipped, −${r.costSec}s`;
      ui.skipBtn.textContent = skipLabel();
      ui.input.value = '';
      ui.paint();
      nextPrompt();
    },
  });
  function nextPrompt() {
    const p = currentPrompt(bank);
    if (!p) return;
    ui.promptText.textContent = p.text;
    ui.promptText.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
    ui.input.focus();
  }
  show(ui.root);
  // Tab skips on keyboards (set after show(), which clears the previous screen's handler).
  keyHandler = (e) => {
    if (e.key !== 'Tab' || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    ui.skipBtn.click();
  };
  document.addEventListener('keydown', keyHandler);
  ui.input.focus();
  runTimer(timer, BANK_SECONDS * 1000, () => timeLeftMs(bank, Date.now()), () => endBank(bank));
}

let ending = false;
async function endBank(bank) {
  if (ending) return;
  ending = true;
  const id = roundId;
  stopLoop();
  bank.done = true;
  if (!bank.tiles.length) {
    ending = false;
    return finish(bank, null);
  }
  let isWord;
  try {
    isWord = await getDict();
  } catch {
    // The round is saved, so retrying (or reloading) picks up from here.
    ending = false;
    return loadError(() => endBank(bank), { canGoHome: false });
  }
  const n = bank.tiles.length;
  if (id !== roundId) return;
  const reveal = await phaseCard('Market open', `${n} ${n === 1 ? 'tile' : 'tiles'} banked. You have ${cashSeconds(n)} seconds to spell words.`);
  if (id !== roundId) { await reveal(); return; }
  const cash = createCashIn(bank.tiles, isWord, Date.now(), bank.bonusWord ?? null);
  if (!unlimitedRound) {
    data.inProgress = { ...data.inProgress, phase: 'cash', bank, cash };
    save();
  }
  cashPhase(bank, cash, true);
  await reveal();
  ending = false;
}

/* ---------- Cash-in phase ---------- */

function cashPhase(bank, cash, entering) {
  const timer = S.timerEl();
  let picked = []; // tile ids in the slot
  const ui = S.cashScreen({
    timer,
    onCash: () => doCash(),
    onClear: () => { picked = []; render(); },
    onClose: () => endCash(),
    onMenu: unlimitedRound ? quitUnlimited : null,
    bonusWord: cash.bonusWord ?? null,
  });
  const tileEls = new Map();
  for (const t of cash.tiles) {
    const el = tile(t.ch, { button: true, onclick: () => togglePick(t.id) });
    tileEls.set(t.id, el);
  }

  function togglePick(id) {
    const el = tileEls.get(id);
    const before = el.getBoundingClientRect();
    if (picked.includes(id)) picked = picked.filter((x) => x !== id);
    else picked.push(id);
    render();
    flip(el, before);
  }

  function render() {
    const free = available(cash).filter((t) => !picked.includes(t.id))
      .sort((a, b) => compareTiles(a.ch, b.ch) || a.id - b.id);
    ui.slot.replaceChildren(...picked.map((id) => tileEls.get(id)));
    ui.tray.replaceChildren(...free.map((t) => tileEls.get(t.id)));
    const len = picked.length;
    ui.slotValue.textContent = len >= 3 ? `${len} letters pays ${money(wordValue(len))}` : len ? 'Words need at least 3 letters' : '';
    ui.cashBtn.disabled = len < 3;
  }

  function renderLedger(newIndex = -1) {
    ui.ledger.replaceChildren(...cash.words.map((w, i) => {
      const row = S.ledgerRow(w, () => {
        const back = refund(cash, i);
        save();
        toast(`Returned the tiles from ${back.word.toUpperCase()}`);
        render();
        renderLedger();
      });
      if (i === newIndex) stamp(row);
      return row;
    }).reverse());
    ui.bonus?.update(cash.words.some((w) => w.bonus));
    countUp(ui.total, cashedTotal(cash), money, 400);
  }

  function doCash() {
    if (picked.length < 3) return;
    const res = tryCash(cash, picked);
    if (res.ok) {
      sfx.cash();
      picked = [];
      render();
      renderLedger(cash.words.length - 1);
      if (res.bonus) toast(`Word of the day! +${money(BONUS_WORD_VALUE)}`, 2400);
      save();
    } else {
      wobble(ui.slot);
      sfx.miss();
      ui.slotValue.textContent = res.reason === 'dupe' ? 'You already cashed that word' : res.reason === 'notword' ? 'Not in the dictionary' : 'Words need at least 3 letters';
      const ids = picked;
      picked = [];
      setTimeout(() => {
        const rects = new Map(ids.map((id) => [id, tileEls.get(id).getBoundingClientRect()]));
        render();
        ui.slotValue.textContent = res.reason === 'notword' ? 'Not in the dictionary' : ui.slotValue.textContent;
        ids.forEach((id) => flip(tileEls.get(id), rects.get(id)));
      }, 380);
    }
  }

  const onKey = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Enter') { e.preventDefault(); doCash(); return; }
    if (e.key === 'Backspace') { e.preventDefault(); if (picked.length) togglePick(picked[picked.length - 1]); return; }
    if (e.key === 'Escape') { picked = []; render(); return; }
    if (/^[a-z]$/i.test(e.key)) {
      const t = available(cash).find((x) => x.ch === e.key.toUpperCase() && !picked.includes(x.id));
      if (t) togglePick(t.id);
      else wobble(ui.tray);
    }
  };

  show(ui.root);
  keyHandler = onKey; // set after show(), which clears the previous screen's handler
  document.addEventListener('keydown', keyHandler);
  render();
  renderLedger();
  if (entering) trayRise(ui.tray);
  runTimer(timer, cashTotalMs(cash), () => cashTimeLeftMs(cash, Date.now()), () => endCash());

  let closed = false;
  function endCash() {
    if (closed) return;
    closed = true;
    stopLoop();
    cash.done = true;
    finish(bank, cash);
  }
}

/* ---------- Finish & receipt ---------- */

/** Could these tiles spell the word? (each tile once) */
function canSpell(word, tiles) {
  const left = tiles.map((t) => t.toUpperCase());
  return [...word.toUpperCase()].every((ch) => {
    const i = left.indexOf(ch);
    if (i < 0) return false;
    left.splice(i, 1);
    return true;
  });
}

function finish(bank, cash) {
  const words = cash ? cash.words.map((w) => w.word) : [];
  const bonusWord = bank.bonusWord ?? null;
  const { interest, total, bonusFound } = dayTotal({ words, tilesBanked: bank.tiles.length, bonusWord });
  const longest = [...words].sort((a, b) => b.length - a.length)[0] ?? null;
  const detail = {
    number: bank.number,
    tilesBanked: bank.tiles.length,
    interest,
    wordValues: cash ? cash.words.map(({ word, value }) => ({ word, value })) : [],
    banked: bank.banked,
    // The longest word the banked tiles could spell, for the receipt.
    longestPossible: bank.tiles.length && dictWords ? longestPossible(bank.tiles, dictWords) : null,
    // The word of the day, shown on the receipt whether it was found or not.
    bonusWord,
    bonusFound,
    bonusPossible: !!bonusWord && canSpell(bonusWord, bank.tiles),
  };
  if (unlimitedRound) {
    unlimitedRound = false;
    const prevBest = data.unlimited?.best ?? 0;
    data = recordUnlimited(data, total);
    save();
    const record = { ...data.unlimited, newBest: total > prevBest && total > 0 };
    return receipt(bank.dateKey, true, { total, words, tilesBanked: bank.tiles.length, longest, detail, record });
  }
  data = recordDay(data, bank.dateKey, { total, words, tilesBanked: bank.tiles.length, longest, detail });
  save();
  receipt(bank.dateKey, true);
}

function receipt(key, fresh = false, unlimitedDay = null) {
  const day = unlimitedDay ?? data.days[key];
  if (!day) return home();
  const number = day.detail?.number ?? puzzleNumber(key);
  const ui = S.receiptScreen({
    number,
    unlimited: unlimitedDay?.record ?? null,
    dateKey: key,
    detail: { ...day.detail, tilesBanked: day.tilesBanked },
    longest: longestSummary(day.longest, day.detail?.longestPossible),
    playerLongest: day.longest,
    total: day.total,
    balance: data.balance,
    payout: unlimitedDay ? null : { bonusPct: day.bonusPct ?? 0, bonus: day.bonus ?? 0, deposit: day.deposit ?? day.total },
    onShare: () => share(number, day),
    onPlayAgain: unlimitedDay ? startUnlimited : null,
    onHome: home,
  });
  show(ui.root);
  if (fresh) {
    printReceipt(ui.receipt).then(() => { sfx.total(); countUp(ui.totalEl, day.total, money, 1100); });
  } else {
    ui.totalEl.textContent = money(day.total);
  }
}

async function share(number, day) {
  const url = `${location.host}${location.pathname}`.replace(/\/$/, '');
  const bonusFound = day.detail?.bonusWord ? !!day.detail.bonusFound : null;
  const text = shareText({ number, total: day.total, tilesBanked: day.tilesBanked, words: day.words, longest: day.longest, bonusFound, url });
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ text });
      return;
    }
    await navigator.clipboard.writeText(text);
    toast('Copied your result');
  } catch (e) {
    if (e?.name !== 'AbortError') toast('Could not share. Try again');
  }
}

/* ---------- Shop & statement ---------- */

function shop() {
  show(S.shopScreen({
    data,
    onBack: home,
    onBuy: (id) => {
      const r = buy(data, id);
      if (r.ok) {
        equip(data, id);
        save();
        applyCosmetics();
        sfx.cash();
        toast(`Bought ${itemById(id).name}`);
      } else if (r.reason === 'funds') toast('Not enough cash yet');
      shop();
    },
    onEquip: (id) => {
      equip(data, id);
      save();
      applyCosmetics();
      if (itemById(id).kind === 'sound') sfx.cash();
      shop();
    },
    onPreview: (id, btn) => {
      previewPack(id);
      btn?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
    },
  }));
}

function statement() {
  show(S.statsScreen({ data, stats: stats(data, today()), onBack: home }));
}

/* ---------- Boot & resume ---------- */

function resume() {
  const ip = data.inProgress;
  if (!ip) return false;
  if (data.days[ip.dateKey]) { data.inProgress = null; save(); return false; }
  const now = Date.now();
  if (ip.phase === 'bank') {
    if (isOver(ip.bank, now)) endBank(ip.bank);
    else bankPhase(ip.bank);
    return true;
  }
  if (ip.phase === 'cash' && ip.cash) {
    getDict().then((isWord) => {
      attachDictionary(ip.cash, isWord);
      if (cashTimeLeftMs(ip.cash, Date.now()) <= 0) finish(ip.bank, ip.cash);
      else cashPhase(ip.bank, ip.cash, false);
    }, () => loadError(() => { if (!resume()) home(); }, { canGoHome: false }));
    return true;
  }
  return false;
}

let shownKey = today();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && today() !== shownKey && !data.inProgress) {
    shownKey = today();
    home();
  }
});

applyCosmetics();
if (!resume()) home();
if (badgeRefund) toast(`Badges are gone from the shop. ${money(badgeRefund)} refunded`, 3200);
