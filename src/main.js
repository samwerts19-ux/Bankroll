import { BANK_SECONDS } from './core/config.js';
import { dateKey, loadDailyPuzzle, loadRandomPuzzle, puzzleNumber } from './core/daily.js';
import { createBank, submit, skip, timeLeftMs, isOver, currentPrompt, nextSkipCost } from './core/bank.js';
import { createCashIn, attachDictionary, tryCash, refund, available, cashTimeLeftMs, cashTotalMs, cashSeconds, cashedTotal } from './core/cashin.js';
import { BONUS_WORD_VALUE } from './core/bonus.js';
import { longestPossible, longestSummary } from './core/longest.js';
import { wordValue, dayTotal } from './core/score.js';
import { loadDictionary, makeIsWord } from './core/dict.js';
import { createStore, recordDay, recordUnlimited, stats, escrowDuel, settleDuel, unsettledDuels, duelRecord } from './core/store.js';
import { buy, equip, itemById, retireItems } from './core/shop.js';
import { compareTiles } from './core/tiles.js';
import { shareText, money } from './core/share.js';
import { h, tile, toast } from './ui/dom.js';
import { shake, wobble, flyTile, flip, stamp, countUp, printReceipt, phaseCard, trayRise } from './ui/fx.js';
import { sfx, setMuted, setPack, previewPack } from './ui/audio.js';
import * as S from './ui/screens.js';
import * as D from './ui/duel-screens.js';
import { DuelClient, duelServer, fetchResult } from './duel/client.js';
import { randomCode, isRoomCode, payout, outcomeFor, CARD_MS, MAX_PLAYERS } from './duel/rules.js';
import { friendsScreen, friendsPanel } from './ui/friends-screens.js';
import { friendsCall, friendLink, friendError } from './friends/client.js';
import { friendProfile } from './friends/profile.js';
import { normalizeCode, isFriendCode } from './friends/book.js';

const app = document.getElementById('app');
const store = createStore();
let data = store.load();
// Items that left the shop (badges, Marble) are refunded and unequipped.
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
// Multiplayer: set while this device is in a head-to-head room (see "Multiplayer" below).
let duel = null;
// True while a head-to-head match is being played on this screen.
let duelRound = false;
// Friends: the friends UI on screen now (the Friends screen or the home panel), the last list seen,
// and the pending push of this device's numbers (see "Friends" below).
let friendsView = null;
let friendsCache = null;
let friendSyncTimer = 0;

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
const save = () => { store.save(data); queueFriendSync(); };

function applyCosmetics() {
  const root = document.documentElement;
  root.dataset.tiles = data.equipped.tiles;
  root.dataset.accent = data.equipped.accent;
  setPack(data.equipped.sound);
  setMuted(data.settings.muted);
}

function show(node) {
  stopLoop();
  friendsView = null;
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

const WIDE = '(min-width: 1100px)';
// Re-render home when the window crosses the wide-screen line, so the side panels come and go.
try { matchMedia(WIDE).addEventListener('change', () => { if (app.querySelector('.screen.home')) home(); }); } catch { /* old browser */ }

function home() {
  const key = today();
  const played = data.days[key];
  const countdown = h('span');
  const wide = matchMedia(WIDE).matches;
  const cached = data.settings.friendCode && friendsCache?.me.code === data.settings.friendCode ? friendsCache : null;
  const fPanel = wide && friendsPanel({
    me: data.settings.friendCode ? (cached?.me ?? { ...friendProfileNow(), code: data.settings.friendCode, name: data.settings.name || 'You' }) : null,
    friends: cached?.friends ?? [],
    state: 'loading',
    todayKey: key,
    onOpen: () => friends(),
    onInvite: inviteFriend,
    onShare: () => shareFriendCode(data.settings.friendCode),
  });
  show(S.homeScreen({
    side: wide ? { left: fPanel, right: S.shopPanel({ data, onOpen: shop, ...shopActions(home) }) } : null,
    onSettings: settings,
    data,
    number: puzzleNumber(key),
    todayKey: key,
    played,
    stats: stats(data, key),
    countdown,
    onPlay: () => (Object.keys(data.days).length ? startGame() : howTo(true)),
    onUnlimited: startUnlimited,
    onMultiplayer: () => duelMenu(),
    onReceipt: () => receipt(key),
    onShop: shop,
    onStats: statement,
    onFriends: () => friends(),
    onHowTo: () => howTo(false),
    onMute: () => { data.settings.muted = !data.settings.muted; save(); applyCosmetics(); home(); },
  }));
  if (played) nextMidnightCountdown(countdown);
  settlePending();
  if (fPanel && data.settings.friendCode) {
    friendsView = { update: fPanel.update, reset: home };
    friendsTick();
  }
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
  if (duelRound) duel.bank = bank;
  const ui = S.bankScreen({
    number: bank.number,
    label: duelRound ? 'Multiplayer' : undefined,
    menuLabel: duelRound ? 'Forfeit' : undefined,
    timer,
    prompt: currentPrompt(bank)?.text ?? '',
    tiles: bank.tiles,
    skipLabel: skipLabel(),
    onMenu: duelRound ? forfeitTap : unlimitedRound ? quitUnlimited : null,
    bonusWord: bank.bonusWord,
    onSubmit: (value) => {
      if (!value.trim()) return;
      const res = submit(bank, value, Date.now());
      // The match server checks the same answer against its own copy; its totals decide the match.
      if (duelRound && res.ok) duelAsk({ t: 'answer', text: value });
      if (res.ok) {
        const t = tile(res.letter);
        // Keep the tray sorted: vowels first, then consonants, A to Z.
        const after = [...ui.tray.children].find((el) => compareTiles(el.textContent, res.letter) > 0);
        ui.tray.insertBefore(t, after ?? null);
        flyTile(ui.input, t);
        sfx.bank(bank.tiles.length);
        ui.count.textContent = S.tileCount(bank.tiles.length);
        ui.bonus?.mark(bank.tiles);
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
        ui.hint.textContent = res.reason === 'used' ? `You already banked that answer ${duelRound ? 'this match' : unlimitedRound ? 'this round' : 'today'}` : 'Not on the list. Try another answer';
      }
      save();
      if (isOver(bank, Date.now())) endBank(bank);
    },
    onSkip: () => {
      const r = skip(bank, Date.now());
      if (duelRound && r.costSec) duelAsk({ t: 'skip' });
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
  if (duelRound) attachDuelBar(ui.root);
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
  if (duelRound) return duelEndBank(bank);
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
  if (duelRound) { duel.bank = bank; duel.cash = cash; }
  let picked = []; // tile ids in the slot
  const ui = S.cashScreen({
    timer,
    onCash: () => doCash(),
    onClear: () => { picked = []; render(); },
    onClose: () => endCash(),
    onMenu: duelRound ? forfeitTap : unlimitedRound ? quitUnlimited : null,
    menuLabel: duelRound ? 'Forfeit' : undefined,
    bonusWord: cash.bonusWord ?? null,
    banked: bank.tiles,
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
        if (duelRound) duelAsk({ t: 'refund', index: i });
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
    const ids = [...picked];
    const res = tryCash(cash, picked);
    if (res.ok && duelRound) duelAsk({ t: 'cash', tiles: ids });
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
  if (duelRound) attachDuelBar(ui.root);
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
  if (duelRound) {
    duel.client.send({ t: 'close' });
    return duelFinished();
  }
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
    bonusValue: bonusFound ? BONUS_WORD_VALUE : 0,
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

/** Buying, equipping and previewing, for the Shop screen and the home panel; `again` redraws. */
function shopActions(again) {
  return {
    onBuy: (id) => {
      const r = buy(data, id);
      if (r.ok) {
        equip(data, id);
        save();
        applyCosmetics();
        sfx.cash();
        toast(`Bought ${itemById(id).name}`);
      } else if (r.reason === 'funds') toast('Not enough cash yet');
      again();
    },
    onEquip: (id) => {
      equip(data, id);
      save();
      applyCosmetics();
      if (itemById(id).kind === 'sound') sfx.cash();
      again();
    },
    onPreview: (id, btn) => {
      previewPack(id);
      btn?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
    },
  };
}

function shop() {
  show(S.shopScreen({ data, onBack: home, ...shopActions(shop) }));
}

/* ---------- Settings ---------- */

function settings() {
  show(S.settingsScreen({
    data,
    friendCode: data.settings.friendCode ?? null,
    onBack: home,
    onName: (name) => {
      rememberName(name); // saving pushes the new name to friends
      toast('Name saved');
      settings();
    },
    onMute: (muted) => { data.settings.muted = muted; save(); applyCosmetics(); },
    onShareCode: () => shareFriendCode(data.settings.friendCode),
  }));
}

function statement() {
  show(S.statsScreen({ data, stats: stats(data, today()), duels: duelRecord(data), onBack: home }));
}

/* ---------- Friends ---------- */
//
// Friends see each other's bankroll and lifetime earnings. The match server keeps
// each player's latest numbers (server/index.js → Players); this device pushes its
// own a moment after every save, once it has a friend code, and the Friends screen
// pulls everyone's every 20 seconds while it's open.

// While the page is open and visible it checks in every 20 seconds: that keeps this
// player "online" for friends, refreshes whichever friends list is on screen, and
// picks up match invites.
const FRIENDS_REFRESH_MS = 20000;
const friendProfileNow = () => friendProfile(data, today());

function queueFriendSync() {
  if (!data.settings.friendCode) return;
  clearTimeout(friendSyncTimer);
  friendSyncTimer = setTimeout(friendsTick, 1500);
}

let ticking = false;
async function friendsTick() {
  if (!data.settings.friendCode || document.visibilityState === 'hidden' || ticking) return;
  ticking = true;
  clearTimeout(friendSyncTimer);
  const view = friendsView;
  let r;
  try { r = await friendsCall(view ? 'list' : 'sync', { profile: friendProfileNow() }); } finally { ticking = false; }
  if (r?.error === 'name') {
    // The server has no record of this device any more: start again with a name.
    delete data.settings.friendCode;
    store.save(data);
    if (view && view === friendsView) view.reset();
    return;
  }
  if (r && !r.error) {
    takeFriends(r);
    if (r.invites) showInvites(r.invites);
  }
  if (view && view === friendsView) view.update(r && !r.error ? { me: r.me, friends: r.friends, state: 'ok' } : { state: 'offline' });
}
setInterval(friendsTick, FRIENDS_REFRESH_MS);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') friendsTick(); });

/* Match invites from friends: a banner with Join, held back while a round is being played. */
const invitesSeen = new Set();
let inviteBanner = null;

function showInvites(list) {
  if (inviteBanner?.isConnected) return;
  const busy = data.inProgress || duelRound || duel || unlimitedRound;
  const inv = list.find((i) => !invitesSeen.has(`${i.from}:${i.at}`));
  if (!inv || busy) return;
  invitesSeen.add(`${inv.from}:${inv.at}`);
  const close = () => { inviteBanner?.remove(); inviteBanner = null; friendsCall('dismiss', { profile: friendProfileNow(), code: inv.from }); };
  inviteBanner = h('div.invite-banner', { role: 'status' },
    h('span', h('strong', inv.name), ' invited you to a match'),
    h('button.btn.small', { onclick: () => { close(); startDuel(inv.room, false); } }, 'Join'),
    h('button.link.small', { onclick: close, 'aria-label': 'Dismiss invite' }, 'Not now'),
  );
  document.body.append(inviteBanner);
}

/** Invite an online friend: open a fresh match room and send them its code. */
async function inviteFriend(f) {
  const room = randomCode();
  const r = await friendsCall('invite', { profile: friendProfileNow(), code: f.code, room });
  if (!r || r.error) { toast(friendError(r)); return; }
  startDuel(room, true);
  toast(`Invited ${f.name}. They'll see it within 20 seconds`, 3000);
}

const OFFLINE = "Can't reach the server. Try again in a moment";

/** A server answer for this device: remember its code, or forget a code the server no longer knows. */
function takeFriends(r) {
  if (r?.me) {
    friendsCache = { me: r.me, friends: r.friends };
    if (data.settings.friendCode !== r.me.code) { data.settings.friendCode = r.me.code; store.save(data); }
  }
  return r;
}

function friends(pendingCode = null) {
  const hasCode = Boolean(data.settings.friendCode);
  const cached = hasCode && friendsCache?.me.code === data.settings.friendCode ? friendsCache : null;
  const me = hasCode ? (cached?.me ?? { ...friendProfileNow(), code: data.settings.friendCode, name: data.settings.name || 'You' }) : null;
  const ui = friendsScreen({
    name: data.settings.name ?? '',
    me,
    friends: cached?.friends ?? [],
    state: 'loading',
    todayKey: today(),
    pendingCode,
    onBack: home,
    onShare: () => shareFriendCode(data.settings.friendCode),
    onInvite: inviteFriend,
    onJoin: async (name) => {
      rememberName(name);
      const r = takeFriends(await friendsCall('list', { profile: friendProfileNow() }));
      if (!ui.isConnected) return;
      if (!r || r.error) { toast(friendError(r)); return; }
      if (pendingCode) {
        const a = takeFriends(await friendsCall('add', { profile: friendProfileNow(), code: pendingCode }));
        if (!ui.isConnected) return;
        toast(a?.added ? `Added ${a.added.name}` : friendError(a));
      }
      friends();
    },
    onAdd: async (code) => {
      const r = takeFriends(await friendsCall('add', { profile: friendProfileNow(), code }));
      if (!ui.isConnected) return false;
      if (!r) { toast(OFFLINE); return false; }
      if (r.error) { toast(friendError(r)); return false; }
      ui.update({ me: r.me, friends: r.friends, state: 'ok' });
      toast(r.already ? `${r.added.name} is already a friend` : `Added ${r.added.name}`);
      return true;
    },
    onRemove: async (code) => {
      const r = takeFriends(await friendsCall('remove', { profile: friendProfileNow(), code }));
      if (!ui.isConnected) return;
      if (!r || r.error) { toast(friendError(r)); return; }
      ui.update({ me: r.me, friends: r.friends, state: 'ok' });
    },
  });
  show(ui);
  if (!hasCode) return;
  friendsView = { update: ui.update, reset: () => friends(pendingCode) };
  friendsTick();
}

async function shareFriendCode(code) {
  const url = friendLink(code);
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ text: `Add me on Bankroll. My friend code is ${code}`, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    toast('Copied your friend link');
  } catch (e) {
    if (e?.name !== 'AbortError') toast(`Send your friend the code ${code}`);
  }
}

/** On load: a friend's link (?friend=CODE). With a friend code already, they're added straight away. */
function resumeFriendLink() {
  const code = normalizeCode(new URLSearchParams(location.search).get('friend'));
  if (!isFriendCode(code)) return false;
  try { history.replaceState(null, '', location.pathname); } catch { /* sandboxed */ }
  if (data.inProgress) return false; // finish today's round first
  if (code === data.settings.friendCode) { friends(); return true; }
  if (!data.settings.friendCode) { friends(code); return true; }
  friends();
  friendsCall('add', { profile: friendProfileNow(), code }).then((r) => {
    takeFriends(r);
    if (!r) toast(OFFLINE);
    else if (r.error) toast(friendError(r));
    else { toast(r.already ? `${r.added.name} is already a friend` : `Added ${r.added.name}`); friends(); }
  });
  return true;
}

/* ---------- Multiplayer: head to head ---------- */
//
// Two players in a room on the match server (server/, a Cloudflare Worker) play the
// same 30 prompts at the same time. The page plays each phase exactly as a normal
// round and sends every action to the server, which replays it with the same game
// code; the server's totals decide the match and the wager. Bankrolls stay on each
// device: a match's stake leaves the bankroll when it starts, and the pot (or the
// stake, on a tie) comes back once when the server says how it ended.

const sleep = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
const inviteUrl = (code) => `${location.origin}${location.pathname}?duel=${code}`;
const opponentsOf = (room) => room?.players.filter((p) => p.id !== duel?.you) ?? [];
const names = (list) => (list.length <= 2 ? list.join(' and ') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`);

function setDuelUrl(code) {
  try { history.replaceState(null, '', code ? `?duel=${code}` : location.pathname); } catch { /* sandboxed */ }
}

function duelMenu(code = '') {
  show(D.duelMenuScreen({
    name: data.settings.name ?? '',
    code,
    onBack: home,
    onCreate: (name) => { rememberName(name); startDuel(randomCode(), true); },
    onJoin: (name, c) => {
      rememberName(name);
      if (!isRoomCode(c)) return toast('That code isn’t right. Codes are 4 letters');
      startDuel(c, false);
    },
  }));
}

function rememberName(name) {
  data.settings.name = name.slice(0, 20);
  save();
}

/** Open a room: create it (a fresh code) or join or rejoin one. */
function startDuel(code, create, tries = 0) {
  duel?.client.close();
  duel = { code, you: null, room: null, lastDone: null, phase: 'connecting', conn: 'connecting', matchId: null, prompts: null, promptsFor: null, bar: null, bank: null, cash: null, forfeitArmed: 0, rematchAsked: false };
  const self = duel;
  data.duelActive = { code };
  save();
  setDuelUrl(code);
  show(D.connectingScreen({ code, onBack: duelLeave }));
  duel.client = new DuelClient(duelServer(), code, { name: data.settings.name || 'Player', balance: () => data.balance, create }, {
    welcome: (you) => { if (duel === self) duel.you = you; },
    state: (room) => { if (duel === self) onDuelState(room); },
    status: (st) => {
      if (duel !== self) return;
      duel.conn = st;
      if (st === 'reconnecting' && duel.phase === 'connecting' && self.client.tries >= 3) {
        show(D.connectingScreen({ code, text: 'Can’t reach the match server. Still trying…', onBack: duelLeave }));
      }
      if (duel.phase === 'lobby' && duel.room) renderLobby();
      if (st === 'reconnecting' && ['bank', 'cash'].includes(duel.phase)) duel.bar?.update(`Reconnecting…`, null);
    },
    notice: (c) => toast(c === 'funds' ? 'Your bankroll can’t cover that stake' : 'That’s more than one of you has in the bank'),
    error: (c) => {
      if (duel !== self) return;
      if (c === 'taken' && tries < 4) return startDuel(randomCode(), true, tries + 1);
      const msg = {
        missing: `There’s no match with code ${code}. It may have ended`,
        full: 'That match already has two players',
        started: 'That match has already started',
        taken: 'Couldn’t make a match. Try again',
      }[c] ?? 'Couldn’t join that match';
      endDuelSession();
      toast(msg, 2800);
      duelMenu();
    },
  });
}

/** Forget the room on this device (the server may still hold it). */
function endDuelSession() {
  duel?.client.close();
  duel = null;
  duelRound = false;
  roundId++;
  ending = false;
  delete data.duelActive;
  save();
  setDuelUrl(null);
}

function duelLeave() {
  duel?.client.send({ t: 'leave' });
  endDuelSession();
  home();
}

/** Every change on the server lands here. */
function onDuelState(room) {
  duel.room = room;
  const m = room.match;
  if (m && m.id !== duel.matchId) {
    duel.matchId = m.id;
    duel.rematchAsked = false;
    // The stake leaves the bankroll as the match starts (once per match, even after a reload).
    data = escrowDuel(data, { matchId: m.id, code: room.code, stake: m.stake, opponent: names(opponentsOf(room).map((p) => p.name)), you: duel.you });
    save();
  }
  if (room.status === 'done' && m?.result) {
    settleFromResult(m.id, m.result, duel.you);
    duel.lastDone = room;
  }

  switch (duel.phase) {
    case 'connecting':
    case 'lobby':
      if (room.status === 'lobby') { duel.phase = 'lobby'; return renderLobby(); }
      if (room.status === 'playing') return enterMatch();
      return showDuelResult();
    case 'loading':
      return;
    case 'countdown':
    case 'bank':
    case 'cash':
      if (room.status === 'done') { stopLoop(); return showDuelResult(); }
      updateDuelBar();
      return checkSync();
    case 'waiting':
      if (room.status === 'done') return showDuelResult();
      return updateDuelBar();
    case 'result':
      if (room.status === 'lobby') {
        // Someone pressed Rematch, or left.
        const gone = opponentsOf(duel.lastDone).filter((p) => !room.players.some((q) => q.id === p.id));
        for (const p of gone) if (!duel.gone?.has(p.id)) toast(`${p.name} left the match`);
        duel.gone = new Set(gone.map((p) => p.id));
        duel.rematchAsked = opponentsOf(room).length > 0;
        return showDuelResult();
      }
      if (room.status === 'playing') return enterMatch();
  }
}

function settleFromResult(matchId, result, you) {
  const paid = payout(result, you);
  const outcome = outcomeFor(result, you);
  const best = Math.max(...Object.entries(result.totals).filter(([id]) => id !== you).map(([, t]) => t));
  data = settleDuel(data, matchId, { paid, outcome, total: result.totals[you] ?? null, opponentTotal: Number.isFinite(best) ? best : null });
  save();
}

/** Wagers from matches that ended while this device was away (or left early). */
let settling = false;
async function settlePending() {
  if (settling) return;
  const open = unsettledDuels(data).filter((d) => d.matchId !== duel?.matchId);
  if (!open.length) return;
  settling = true;
  try {
    for (const d of open) {
      const r = await fetchResult(d.code, d.matchId);
      if (r?.status === 'done') {
        settleFromResult(d.matchId, r.result, d.you);
      } else if (r?.status === 'gone') {
        // The room was forgotten before this device heard the result: give the stake back.
        data = settleDuel(data, d.matchId, { paid: d.stake, outcome: 'void' });
        save();
      }
    }
  } finally {
    settling = false;
  }
}

function renderLobby() {
  const room = duel.room;
  const prev = app.querySelector('.lobby input');
  const typed = prev?.value ?? '';
  const focused = prev && document.activeElement === prev;
  const ui = D.lobbyScreen({
    room,
    you: duel.you,
    conn: duel.conn,
    maxPlayers: MAX_PLAYERS,
    onLeave: duelLeave,
    onStart: () => {
      if (room.stake > data.balance) return toast('Your bankroll can\u2019t cover that stake');
      duel.client.send({ t: 'start', balance: data.balance });
    },
    onInvite: () => shareInvite(room.code),
    onStake: (n) => {
      if (n > room.maxStake) return toast(`The most you can wager is ${money(room.maxStake)}`);
      duel.client.send({ t: 'stake', amount: n });
    },
    onReady: (ready) => {
      if (ready && room.stake > data.balance) return toast('Your bankroll can’t cover that stake');
      duel.client.send({ t: 'ready', ready, balance: data.balance });
    },
  });
  show(ui.root);
  ui.custom.value = typed;
  if (focused) ui.custom.focus();
}

async function shareInvite(code) {
  const url = inviteUrl(code);
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ text: `Play me in Bankroll. Code ${code}`, url });
      return;
    }
    await navigator.clipboard.writeText(url);
    toast('Copied the invite link');
  } catch (e) {
    if (e?.name !== 'AbortError') toast(`Send your friend the code ${code}`);
  }
}

/** The prompts for this match, from the same library file the page already uses. */
async function duelPrompts(ids) {
  if (duel.promptsFor === ids.join()) return duel.prompts;
  const lib = await fetchJson('content/prompts.json');
  const byId = new Map((lib?.prompts ?? []).map((p) => [p.id, p]));
  const prompts = ids.map((id) => byId.get(id));
  if (prompts.some((p) => !p)) throw new Error('This page is behind the match server');
  duel.prompts = prompts;
  duel.promptsFor = ids.join();
  return prompts;
}

async function enterMatch() {
  duel.phase = 'loading';
  const id = ++roundId;
  duelRound = true;
  unlimitedRound = false;
  ending = false;
  try {
    await Promise.all([duelPrompts(duel.room.match.promptIds), getWords()]);
  } catch {
    duel.phase = 'connecting';
    return loadError(() => enterMatch(), { canGoHome: false });
  }
  if (id !== roundId || !duel) return;
  const room = duel.room;
  if (room.status !== 'playing') { duel.phase = 'connecting'; return onDuelState(room); }
  const startLocal = duel.client.local(room.match.startAt);
  if (Date.now() < startLocal) return duelCountdown(startLocal);
  resumeRun();
}

function duelCountdown(startLocal) {
  duel.phase = 'countdown';
  const room = duel.room;
  const ui = D.countdownScreen({ opponent: names(opponentsOf(room).map((p) => p.name)) || 'your friends', stake: room.match.stake, players: room.players.length });
  show(ui.root);
  let last = null;
  const frame = () => {
    const left = startLocal - Date.now();
    if (left <= 0) { loop = null; return resumeRun(); }
    const n = Math.ceil(left / 1000);
    if (n !== last) {
      last = n;
      ui.num.textContent = n > 3 ? 'Ready' : String(n);
      ui.num.animate([{ transform: 'scale(1.3)', opacity: 0.4 }, { transform: 'scale(1)', opacity: 1 }], { duration: 300, easing: 'ease-out' });
      if (n <= 3) sfx.tick();
    }
    loop = requestAnimationFrame(frame);
  };
  frame();
}

/** Pick the match up wherever the server says this player is: bank, cash in or done. */
function resumeRun() {
  const m = duel.room.match;
  const you = m.you;
  roundId++;
  ending = false;
  duelRound = true;
  if (!you || you.endedAt != null) return duelFinished();
  const bank = {
    dateKey: 'duel', number: 0, prompts: duel.prompts,
    index: you.index, tiles: [...you.tiles], banked: you.banked.map((b) => ({ ...b })), usedAnswers: [...you.usedAnswers],
    skips: you.skips, skipped: [...you.skipped], penaltyMs: you.penaltyMs,
    startMs: duel.client.local(m.startAt), done: false,
  };
  duel.cash = null;
  if (you.bankEnd == null) {
    duel.phase = 'bank';
    return bankPhase(bank);
  }
  bank.done = true;
  const cash = attachDictionary({
    tiles: you.cash.tiles.map((t) => ({ ...t })),
    words: you.cash.words.map((w) => ({ ...w, tileIds: [...w.tileIds] })),
    startMs: duel.client.local(you.cash.startMs),
    done: false,
  }, makeIsWord(dictWords));
  duel.phase = 'cash';
  cashPhase(bank, cash, false);
}

/**
 * The page and the server play the same rules, so they agree. If they ever don't
 * (an action lost while offline, an answer that landed after the buzzer), the
 * server's copy wins and the screen picks up from it.
 */
function checkSync() {
  const you = duel.room.match?.you;
  if (!you || ending || duel.client.pending.size) return;
  if (duel.phase === 'bank' && duel.bank && you.bankEnd == null) {
    const b = duel.bank;
    if (b.index !== you.index || b.tiles.length !== you.tiles.length || b.penaltyMs !== you.penaltyMs) resync();
  } else if (duel.phase === 'cash' && duel.cash && you.cash) {
    const mine = duel.cash.words.map((w) => w.word).join();
    if (mine !== you.cash.words.map((w) => w.word).join()) resync();
  }
}

function resync() {
  stopLoop();
  toast('Caught up with the match server');
  resumeRun();
}

function duelAsk(msg) {
  const self = duel;
  self.client.ask(msg).then((res) => {
    if (duel !== self || !res || res.ok) return;
    // The server turned down something this page accepted: catch up with it.
    if (duel.room?.status === 'playing' && ['bank', 'cash'].includes(duel.phase) && !ending) resync();
  });
}

function forfeitTap() {
  const now = Date.now();
  if (now - duel.forfeitArmed > 3000) {
    duel.forfeitArmed = now;
    toast(duel.room?.match?.stake ? `Tap Forfeit again to give up the match and your ${money(duel.room.match.stake)} stake` : 'Tap Forfeit again to give up the match', 2600);
    return;
  }
  duel.client.send({ t: 'forfeit' });
  stopLoop();
  roundId++;
  ending = false;
  duelFinished();
}

function attachDuelBar(root) {
  duel.bar = D.opponentBar();
  const timer = root.querySelector('.timer');
  timer?.after(duel.bar.root);
  updateDuelBar();
}

function updateDuelBar() {
  const room = duel?.room;
  if (!duel.bar || !room?.match) return;
  duel.bar.update(opponentsOf(room).map((p) => ({ name: p.name, prog: room.match.progress[p.id], connected: p.connected })));
}

async function duelEndBank(bank) {
  if (ending) return;
  ending = true;
  const id = roundId;
  stopLoop();
  bank.done = true;
  const bankEnd = Math.min(Date.now(), bank.startMs + BANK_SECONDS * 1000 - bank.penaltyMs);
  if (!bank.tiles.length) {
    ending = false;
    return duelFinished();
  }
  const isWord = makeIsWord(dictWords);
  const n = bank.tiles.length;
  const reveal = await phaseCard('Market open', `${n} ${n === 1 ? 'tile' : 'tiles'} banked. You have ${cashSeconds(n)} seconds to spell words.`);
  // Cash-in time starts once the card has gone, at the same moment on the server.
  const cashStart = bankEnd + CARD_MS;
  await sleep(cashStart - Date.now());
  if (id !== roundId || !duel) { await reveal(); return; }
  const cash = createCashIn(bank.tiles, isWord, cashStart);
  duel.phase = 'cash';
  cashPhase(bank, cash, true);
  await reveal();
  ending = false;
}

function duelFinished() {
  stopLoop();
  duel.phase = 'waiting';
  duel.bank = null;
  duel.cash = null;
  const room = duel.room;
  if (room?.status === 'done') return showDuelResult();
  const mine = room?.match?.progress?.[duel.you];
  duel.bar = D.opponentBar();
  const still = opponentsOf(room).filter((p) => !room.match?.progress[p.id]?.ended).map((p) => p.name);
  show(D.waitingScreen({ total: mine?.total ?? 0, waitingOn: names(still) || 'everyone', bar: duel.bar }));
  updateDuelBar();
}

function showDuelResult() {
  stopLoop();
  duelRound = false;
  const room = duel.lastDone;
  if (!room?.match?.result) { duel.phase = 'lobby'; return renderLobby(); }
  const fresh = duel.phase !== 'result';
  duel.phase = 'result';
  const res = room.match.result;
  const outcome = outcomeFor(res, duel.you);
  const screen = D.duelReceiptScreen({
    room,
    you: duel.you,
    outcome,
    paid: payout(res, duel.you),
    balance: data.balance,
    rematchAsked: duel.rematchAsked,
    opponentsHere: opponentsOf(duel.room).length > 0,
    onRematch: () => {
      if (duel.room.status === 'done') duel.client.send({ t: 'rematch' });
      duel.phase = 'lobby';
      if (duel.room.status === 'lobby') renderLobby();
    },
    onHome: duelLeave,
  });
  show(screen);
  if (fresh) {
    const receiptEl = screen.querySelector('.receipt');
    printReceipt(receiptEl).then(() => { if (outcome === 'won') sfx.total(); });
  }
}

/** On load: back into a room this device was in, or a friend's invite link. */
function resumeDuel() {
  const param = new URLSearchParams(location.search).get('duel')?.toUpperCase();
  const active = data.duelActive?.code;
  if (active && (!param || param === active)) {
    startDuel(active, false);
    return true;
  }
  if (param && isRoomCode(param)) {
    if (data.inProgress) return false; // finish today's round first; the link still works after
    if (data.settings.name) startDuel(param, false);
    else duelMenu(param);
    return true;
  }
  return false;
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
if (!resumeDuel() && !resume() && !resumeFriendLink()) home();
queueFriendSync();
if (badgeRefund) toast(`Retired shop items refunded: ${money(badgeRefund)}`, 3200);
