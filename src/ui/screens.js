import { h, tile } from './dom.js';
import { cashStack } from './cash.js';
import { money } from '../core/share.js';
import { wordValue } from '../core/score.js';
import { BONUS_WORD_VALUE, bonusPaid } from '../core/bonus.js';
import { SHOP_ITEMS, portfolioBonus } from '../core/shop.js';
import { sortTiles, bankedIndex } from '../core/tiles.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const tileCount = (n) => plural(n, 'tile');

const SVG_NS = 'http://www.w3.org/2000/svg';
/** A small inline icon drawn in the current text color, so it follows the theme. */
function icon(paths, viewBox = '0 0 24 24') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'icon');
  for (const d of paths) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}
const SPEAKER = 'M4 9h3.5L12 5v14l-4.5-4H4z';
const soundIcon = (muted) => icon(muted
  ? [SPEAKER, 'M16 9.5l5 5M21 9.5l-5 5']
  : [SPEAKER, 'M15.5 9a4 4 0 0 1 0 6', 'M18 6.5a7.5 7.5 0 0 1 0 11']);
const playIcon = () => icon(['M8 5.5v13l10.5-6.5z']);
const settingsIcon = () => icon(['M4 21v-7', 'M4 10V3', 'M12 21v-9', 'M12 8V3', 'M20 21v-5', 'M20 12V3', 'M1 14h6', 'M9 8h6', 'M17 16h6']);

const longDate = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
};

export function logo() {
  return h('h1.logo', { 'aria-label': 'Bankroll' }, [...'BANKROLL'].map((c) => tile(c, { label: '' })));
}

/**
 * Home. On wide screens (see .home-wide in base.css) `side.left` and `side.right`
 * (the Friends and Shop panels) sit beside it; on phones they're hidden and the
 * links below do the same job.
 */
export function homeScreen({ data, number, todayKey, played, stats, onPlay, onReceipt, onShop, onStats, onHowTo, onMute, onSettings, onUnlimited, onMultiplayer, onFriends, countdown, side = null }) {
  const main = h('main.screen.home',
    h('div.topbar',
      h('div.topbar-left', h('span.muted', { style: 'font-weight:700' }, `#${number}`), h('span.beta-tag', 'Open beta')),
      h('div.topbar-right',
        h('button.icon-btn', { onclick: onMute, 'aria-label': data.settings.muted ? 'Turn sound on' : 'Turn sound off' }, soundIcon(data.settings.muted)),
        h('button.icon-btn', { onclick: onSettings, 'aria-label': 'Settings' }, settingsIcon()),
      ),
    ),
    h('section.home-hero',
      logo(),
      h('p.muted', { style: 'font-weight:600' }, longDate(todayKey)),
      h('div.balance',
        h('span.money', { 'data-value': data.balance }, money(data.balance)),
        h('span.muted', 'in your bankroll'),
        h('span.small.muted.all-time', `${money(stats?.allTime ?? 0)} all-time earnings, no bonuses`),
      ),
    ),
    h('div.home-cash', cashStack(data.balance)),
    h('div.home-actions',
      played
        ? [
          h('p', { style: 'text-align:center;font-weight:700' }, `Today you earned ${money(played.total)}`),
          h('button.btn.big', { onclick: onReceipt }, "See today's receipt"),
          h('p.muted.small', { style: 'text-align:center' }, 'Next game in ', countdown),
        ]
        : h('button.btn.big', { onclick: onPlay }, "Play today's game"),
      h('div.mode-btns',
        h('button.btn.ghost', { onclick: onUnlimited }, 'Unlimited', h('span.soon', 'Won\u2019t add to your bankroll')),
        h('button.btn.ghost', { onclick: onMultiplayer }, 'Multiplayer', h('span.soon', 'Wager your bankroll')),
      ),
      h('div.home-links',
        h('button.link', { onclick: onHowTo }, 'How to play'),
        h('button.link', { onclick: onShop, class: side ? 'wide-dup' : null }, 'Shop'),
        h('button.link', { onclick: onStats }, 'Statement'),
        h('button.link', { onclick: onFriends, class: side ? 'wide-dup' : null }, 'Friends'),
      ),
    ),
  );
  if (!side) return main;
  return h('div.home-wide', side.left, main, side.right);
}

/** Settings: your name (what friends and opponents see), sound, and your friend code. */
export function settingsScreen({ data, friendCode, onBack, onName, onMute, onShareCode }) {
  const nameInput = h('input.answer.plain', { type: 'text', maxlength: 20, autocomplete: 'nickname', placeholder: 'Your name', value: data.settings.name ?? '', 'aria-label': 'Your name' });
  const saveBtn = h('button.btn', { type: 'submit' }, 'Save');
  return h('main.screen.settings',
    h('div.topbar', h('button.link', { onclick: onBack }, 'Back'), h('span')),
    h('h2', 'Settings'),
    h('section.set-group',
      h('h3', 'Your name'),
      h('p.small.muted', 'Friends and other players in a match see this name.'),
      h('form.answer-row', {
        onsubmit: (e) => {
          e.preventDefault();
          const n = nameInput.value.trim();
          if (!n) { nameInput.focus(); nameInput.classList.add('need'); return; }
          onName(n);
        },
      }, h('div.answer-field', nameInput), saveBtn),
    ),
    h('section.set-group',
      h('h3', 'Sound'),
      h('label.set-toggle',
        h('span', 'Sound effects'),
        h('input', { type: 'checkbox', role: 'switch', checked: !data.settings.muted, onchange: (e) => onMute(!e.currentTarget.checked) }),
      ),
    ),
    friendCode && h('section.set-group',
      h('h3', 'Friend code'),
      h('div.set-row', h('strong.code-text', friendCode), h('button.btn.ghost.small', { onclick: onShareCode }, 'Copy invite link')),
    ),
  );
}

export function howToScreen({ onBack, onPlay }) {
  const rows = [3, 4, 5, 6, 7, 8].map((n) => [h('span', n === 8 ? '8+ letters' : `${n} letters`), h('span.money', n === 8 ? '$950 and up' : money(wordValue(n)))]);
  return h('main.screen.howto',
    h('div.topbar', h('button.link', { onclick: onBack }, 'Back'), h('span')),
    h('h2', 'How to play'),
    h('div.howto-body',
    h('ol',
      h('li', h('strong', 'Bank letters (2 min). '), 'Answer trivia. Each answer banks its first letter as a tile, so pick answers for the letters you want. Skipping (or Tab) costs 2s, then 4s, then 8s, doubling each time.'),
      h('li', h('strong', 'Cash in (1 min, plus 2s per tile). '), 'Spell words of 3+ letters. Each tile works once, and every tile you bank buys you more time.'),
      h('li', h('strong', 'Get paid. '), 'Longer words pay more, plus $25 per tile banked.',
        h('span.howto-extra', `Word of the day: +${money(BONUS_WORD_VALUE)}`)),
    ),
    // On wide screens the pay table and Start sit beside the steps so the page fits without scrolling.
    h('div.howto-side',
      h('div.pay-table', rows),
      h('p.muted', 'One game a day, the same for everyone.'),
      onPlay && h('button.btn.big.howto-start', { onclick: onPlay }, 'Start the game'),
    )),
  );
}

export function timerEl() {
  const fill = h('div.timer-fill');
  const num = h('span.timer-num', '');
  const root = h('div.timer', { role: 'timer' }, h('div.timer-track', fill), num);
  return {
    root,
    update(msLeft, totalMs) {
      fill.style.transform = `scaleX(${Math.max(0, msLeft / totalMs)})`;
      const s = Math.ceil(msLeft / 1000);
      num.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      root.classList.toggle('low', msLeft <= 10000);
      return s;
    },
  };
}

// In Unlimited, a "Menu" button beside the phase name leaves the round for the home screen.
// In a head-to-head match the same button forfeits instead (menuLabel).
const phaseLabel = (name, onMenu, menuLabel = '‹ Menu') => (onMenu
  ? h('div.topbar-left', h('button.link.menu-btn', { type: 'button', onclick: onMenu }, menuLabel), h('span.phase-name', name))
  : h('span.phase-name', name));

/** The word of the day, spelled out. The border turns solid once it's cashed. */
export function bonusStrip(word) {
  const shown = word.toUpperCase();
  const root = h('section.bonus-strip', { 'aria-label': `Word of the day, ${shown}, pays ${money(BONUS_WORD_VALUE)} more` },
    h('div.bonus-head', h('span', `Word of the day (+${money(BONUS_WORD_VALUE)})`)),
    h('div.bonus-tiles', [...shown].map((c) => tile(c, { small: true, label: '' }))),
  );
  const update = (found) => root.classList.toggle('found', found);
  // Light up each letter of the word the player has banked, counting repeats (two E's need two E tiles).
  const letters = [...root.querySelector('.bonus-tiles').children];
  const mark = (banked) => {
    const left = banked.map((c) => c.toUpperCase());
    for (const el of letters) {
      const i = left.indexOf(el.textContent);
      const got = i >= 0;
      if (got) left.splice(i, 1);
      if (got && !el.classList.contains('got') && root.isConnected) {
        el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' });
      }
      el.classList.toggle('got', got);
    }
  };
  return { root, update, mark };
}

export function bankScreen({ number, label, menuLabel, timer, prompt, tiles, skipLabel, onSubmit, onSkip, onMenu, bonusWord = null }) {
  const input = h('input.answer', {
    type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false',
    enterkeyhint: 'go', 'aria-label': 'Your answer', placeholder: 'Type an answer',
  });
  // The input's own text is transparent; this mirror draws it, with the banked letter in gold.
  const mirrorText = h('span');
  const mirror = h('div.answer-mirror', { 'aria-hidden': 'true' }, mirrorText);
  const paint = () => {
    const v = input.value;
    const i = bankedIndex(v);
    mirrorText.replaceChildren(...(i < 0 ? [v] : [v.slice(0, i), h('span.bank-letter', v[i]), v.slice(i + 1)]));
    mirrorText.style.transform = `translateX(${-input.scrollLeft}px)`;
  };
  for (const ev of ['input', 'scroll', 'keyup', 'select', 'focus']) input.addEventListener(ev, paint);
  const field = h('div.answer-field', mirror, input);
  const bonus = bonusWord ? bonusStrip(bonusWord) : null;
  const promptText = h('p.prompt-text', { 'aria-live': 'polite' }, prompt);
  const hint = h('p.hint', { 'aria-live': 'polite' });
  const tray = h('div.tray', { 'aria-label': 'Banked letters' }, sortTiles(tiles).map((c) => tile(c)));
  const skipBtn = h('button.btn.ghost.small', { type: 'button', onclick: onSkip }, skipLabel);
  const count = h('span', tileCount(tiles.length));
  const form = h('form.answer-row', {
    onsubmit: (e) => { e.preventDefault(); onSubmit(input.value); },
  }, field, h('button.btn', { type: 'submit' }, 'Bank'));
  const root = h('main.screen.bank',
    h('div.topbar', phaseLabel(label ?? (number ? `Bank #${number}` : 'Unlimited'), onMenu, menuLabel), skipBtn),
    timer.root,
    h('section.prompt-card', promptText, form, hint),
    h('section.tray-wrap', h('div.tray-head', h('span', 'Your bank'), count), tray),
    bonus?.root,
  );
  bonus?.mark(tiles);
  return { root, input, paint, promptText, hint, tray, skipBtn, count, bonus };
}

export function cashScreen({ timer, onCash, onClear, onClose, onMenu, menuLabel, bonusWord = null, banked = [] }) {
  const slot = h('div.slot', { 'aria-label': 'Word you are spelling' });
  const slotValue = h('p.slot-value');
  const tray = h('div.tray', { 'aria-label': 'Your tiles' });
  const ledger = h('div.ledger');
  const total = h('span.money', '$0');
  const cashBtn = h('button.btn', { onclick: onCash }, 'Cash in');
  const bonus = bonusWord ? bonusStrip(bonusWord) : null;
  bonus?.mark(banked);
  const root = h('main.screen.cash',
    h('div.topbar', phaseLabel('Cash in', onMenu, menuLabel), h('button.btn.ghost.small', { onclick: onClose }, 'Close market')),
    timer.root,
    // Two columns on laptops (spelling left, word of the day and ledger right) so the page doesn't scroll.
    h('div.cash-body',
      h('div.cash-main',
        slot,
        slotValue,
        h('div.cash-actions', h('button.btn.ghost', { onclick: onClear }, 'Clear'), cashBtn),
        h('section.tray-wrap', h('div.tray-head', h('span', 'Your tiles'), h('span.small', 'Type or tap')), tray),
      ),
      h('div.cash-side',
        bonus?.root,
        h('section.ledger-wrap',
          ledger,
          h('div.ledger-total', h('span.muted', 'Cashed so far'), total),
        ),
      ),
    ),
  );
  return { root, slot, slotValue, tray, ledger, total, cashBtn, bonus };
}

export function ledgerRow({ word, value, bonus = 0 }, onRefund) {
  const pays = value + bonus;
  return h(`button.ledger-row${bonus ? '.bonus-row' : ''}`, { onclick: onRefund, 'aria-label': `${word}, ${money(pays)}${bonus ? ', word of the day' : ''}. Tap to return its tiles` },
    h('span.w', word.toUpperCase(), bonus ? h('span.bonus-tag', 'Word of the day') : null),
    h('span.money', money(pays)),
  );
}

export function receiptScreen({ number, unlimited = null, dateKey, detail, total, balance, payout = null, longest, playerLongest, onShare, onPlayAgain, onHome }) {
  const words = detail?.wordValues ?? [];
  const totalEl = h('span.money', { 'data-value': 0 }, money(0));
  const receipt = h('section.receipt', { 'aria-label': 'Receipt', 'data-tiles': 'ivory' },
    h('h2', unlimited ? 'Unlimited' : `Bankroll #${number}`),
    unlimited && h('p.sub', `Round ${unlimited.played}`),
    h('p.sub', longDate(dateKey)),
    h('hr'),
    words.length
      ? words.map((w) => h('div.r-row', h('span.w', w.word.toUpperCase()), h('span', money(w.value))))
      : h('p.r-empty', 'No words cashed'),
    h('div.r-row', h('span', `Interest, ${tileCount(detail?.tilesBanked ?? 0)} × $25`), h('span', money(detail?.interest ?? 0))),
    detail?.bonusFound ? h('div.r-row', h('span', 'Word of the day bonus'), h('span', money(bonusPaid(detail)))) : null,
    h('hr'),
    h('div.r-row.r-total', h('strong', 'Total'), totalEl),
    unlimited
      ? [
        h('div.r-row', h('span', unlimited.newBest ? 'New best round' : 'Best round'), h('span', money(unlimited.best))),
        h('p.r-note', "Practice only. Unlimited rounds don't change your bankroll or streak."),
      ]
      : [
        payout?.bonusPct ? [
          h('div.r-row', h('span', `Portfolio bonus +${payout.bonusPct}%`), h('span', `+${money(payout.bonus)}`)),
          h('div.r-row', h('span', 'Deposited'), h('span', money(payout.deposit))),
        ] : null,
        h('div.r-row', h('span', 'New bankroll'), h('span', money(balance))),
      ],
    detail?.bonusWord && !detail.bonusFound ? [h('hr'), bonusMissedLine(detail)] : null,
    longest ? [h('hr'), longestLine(longest, playerLongest)] : null,
    detail?.banked?.length ? [
      h('hr'),
      h('p.r-head', 'Your answers'),
      h('div.answers-list', detail.banked.map((b) => h('div.a-row',
        tile(b.letter, { small: true, label: b.letter }),
        h('div', h('strong', b.answer), h('span.small', b.prompt)),
      ))),
    ] : null,
  );
  const root = h('main.screen.receipt-screen',
    receipt,
    onPlayAgain ? h('button.btn.big', { onclick: onPlayAgain }, 'Play again') : h('button.btn.big', { onclick: onShare }, 'Share result'),
    h('button.link', { onclick: onHome, style: 'align-self:center' }, 'Back to home'),
  );
  return { root, receipt, totalEl, total };
}

const SECTION_NAMES = { tiles: 'Tile skins', accent: 'Accent colors', sound: 'Sounds' };
const ACCENT_HEX = { mint: '#2e6b4a', cobalt: '#2f5da8', ruby: '#b23a48', saffron: '#b87c0c', pinstripe: '#3d4a5c', violet: '#6b4fa0' };

export function shopScreen({ data, onBack, onBuy, onEquip, onPreview }) {
  return h('main.screen.shop',
    h('div.topbar', h('button.link', { onclick: onBack }, 'Back'), h('span.money', money(data.balance))),
    h('h2', 'Shop'),
    h('div.portfolio',
      h('span.muted.small', 'Portfolio bonus'),
      h('strong', `+${portfolioBonus(data.owned)}%`),
      h('span.muted.small', "Tile skins you own add to each day's bankroll deposit, equipped or not. Diamond, accent colors and sounds are cosmetic only. Your score and share stay the same."),
    ),
    shopSections({ data, onBuy, onEquip, onPreview }),
  );
}

/** The shop's three sections of item cards, shared by the Shop screen and the home panel. */
// Which shop categories are expanded. Kept across re-renders (buying, equipping) for this visit.
const openShopKinds = new Set();

/** The small picture of the equipped item shown on a collapsed category row. */
function equippedPeek(kind, id) {
  if (kind === 'tiles') return h('div.peek', { 'data-tiles': id }, tile('Q', { small: true }), tile('$', { small: true }));
  if (kind === 'accent') return h('div.peek', h('div.swatch', { style: `background:${ACCENT_HEX[id]}` }));
  return h('div.peek', h('span.play-btn', { 'aria-hidden': 'true' }, playIcon()));
}

function shopSections({ data, onBuy, onEquip, onPreview }) {
  const kinds = ['tiles', 'accent', 'sound'];
  return kinds.map((kind) => {
    const items = SHOP_ITEMS.filter((i) => i.kind === kind);
    const ownedCount = items.filter((i) => !i.price || data.owned.includes(i.id)).length;
    const equippedItem = items.find((i) => i.id === data.equipped[kind]) ?? items[0];
    const sec = h('details.shop-section', { open: openShopKinds.has(kind) },
      h('summary.shop-sum',
        equippedPeek(kind, equippedItem.id),
        h('span.sum-text', h('strong', SECTION_NAMES[kind]), h('span.small.muted', `${equippedItem.name} · ${ownedCount} of ${items.length} owned`)),
        h('span.chev', { 'aria-hidden': 'true' }),
      ),
      h('div.shop-grid', items.map((item) => {
        const owned = data.owned.includes(item.id);
        const equipped = data.equipped[kind] === item.id;
        let preview = null;
        if (kind === 'tiles') preview = h('div', { 'data-tiles': item.id, style: 'display:flex;gap:4px' }, tile('Q', { small: true }), tile('$', { small: true }));
        if (kind === 'accent') preview = h('div.swatch', { style: `background:${ACCENT_HEX[item.id]}` });
        if (kind === 'sound') preview = h('button.play-btn', { type: 'button', 'aria-label': `Hear ${item.name}`, onclick: (e) => { e.stopPropagation(); onPreview(item.id, e.currentTarget); } }, playIcon());
        const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
        const btn = equipped
          ? h('button.btn.small.equipped-btn', { disabled: true }, 'Equipped')
          : owned
            ? h('button.btn.ghost.small', { onclick: stop(() => onEquip(item.id)) }, 'Equip')
            : h('button.btn.small', { onclick: stop(() => onBuy(item.id)), disabled: data.balance < item.price, 'aria-label': `Buy ${item.name} for ${money(item.price)}` }, money(item.price));
        const card = h(`div.shop-item${equipped ? '.equipped' : ''}`, preview, h('span.name', item.name), item.bonus ? h('span.bonus', `+${item.bonus}% bankroll`) : item.price ? h('span.bonus.cosmetic', 'Cosmetic only') : null, btn);
        // Tapping anywhere on a sound card plays a preview of it.
        if (kind === 'sound') {
          card.classList.add('listen');
          card.addEventListener('click', () => onPreview(item.id, preview));
        }
        return card;
      })),
    );
    sec.addEventListener('toggle', () => { if (sec.open) openShopKinds.add(kind); else openShopKinds.delete(kind); });
    return sec;
  });
}

/** The Shop panel beside the home screen on wide screens. */
export function shopPanel({ data, onOpen, onBuy, onEquip, onPreview }) {
  return h('aside.side-panel.side-shop', { 'aria-label': 'Shop' },
    h('div.panel-head', h('h3', 'Shop'), h('span.money', money(data.balance))),
    h('p.small.muted.panel-sub', `Portfolio bonus +${portfolioBonus(data.owned)}% on each day's deposit`),
    h('div.panel-body', shopSections({ data, onBuy, onEquip, onPreview })),
  );
}

/** "Steph's Statement", "James' Statement", or just "Statement" with no name set. */
export function statementTitle(name) {
  const n = (name ?? '').trim();
  if (!n) return 'Statement';
  return `${n}${/s$/i.test(n) ? "'" : "'s"} Statement`;
}

export function statsScreen({ data, stats, duels, onBack }) {
  // Laid out like a bank statement: labelled lines with the figure on the right.
  const line = (label, value, cls = '') => h(`div.st-row${cls}`, h('span', label), h('span.money', value));
  return h('main.screen.stats',
    h('div.topbar', h('button.link', { onclick: onBack }, 'Back'), h('span')),
    h('h2', statementTitle(data.settings.name)),
    h('section.statement', { 'aria-label': 'Your statement' },
      h('div.st-balance', h('span.muted.small', 'Bankroll'), h('span.money', money(data.balance))),
      h('hr'),
      line('Total earned', money(stats.totalEarned)),
      line('All-time earnings, no bonuses', money(stats.allTime)),
      line('Best day', money(stats.bestDay)),
      h('hr'),
      line('Days played', String(stats.played)),
      line('Current streak', plural(stats.streak, 'day')),
      line('Best streak', plural(stats.bestStreak, 'day')),
      duels?.played ? [
        h('hr'),
        line('Multiplayer', `${duels.won} won, ${duels.lost} lost`),
        line('Net from wagers', `${duels.net < 0 ? '−' : '+'}${money(Math.abs(duels.net))}`),
      ] : null,
      h('hr'),
      line('Longest word', stats.longestWord ? stats.longestWord.toUpperCase() : 'None yet', stats.longestWord ? '.st-word' : ''),
    ),
  );
}

const letters = (n) => `${n} letters`;

/** Receipt line when the word of the day wasn't cashed: reveal it, and say if the tiles had it. */
function bonusMissedLine({ bonusWord, bonusPossible }) {
  return h('div.r-best',
    h('div.r-row', h('span', 'Word of the day'), h('span.w', bonusWord.toUpperCase())),
    h('p.r-note', bonusPossible
      ? `Your tiles could spell it. That was another ${money(BONUS_WORD_VALUE)}.`
      : `Bank its letters next time for ${money(BONUS_WORD_VALUE)} more.`),
  );
}

/** Receipt line: the longest word the banked tiles could spell, and whether the player found it. */
function longestLine({ word, length, found }, playerLongest) {
  return h(`div.r-best${found ? '.found' : ''}`,
    h('div.r-row', h('span', 'Longest word possible'), h('span.w', word.toUpperCase())),
    found
      ? h('p.r-note', `You found it! ${letters(length)}, the longest your tiles could spell.`)
      : h('p.r-note', playerLongest
        ? `Your longest was ${playerLongest.toUpperCase()} (${letters(playerLongest.length)}). ${word.toUpperCase()} would have paid ${money(wordValue(length))}.`
        : `${word.toUpperCase()} would have paid ${money(wordValue(length))}. Spot it next time.`),
  );
}

export function errorScreen({ offline, onRetry, onHome }) {
  return h('main.screen.load-error',
    h('div.load-error-card',
      h('div.load-error-tiles', { 'aria-hidden': 'true' }, [...(offline ? 'OFFLINE' : 'CLOSED')].map((c) => tile(c, { small: true, label: '' }))),
      h('h2', offline ? "You're offline" : "The market didn't open"),
      h('p.muted', offline
        ? "Bankroll needs a connection to load today's prompts and dictionary. Check your connection and try again."
        : "We couldn't load today's prompts or the dictionary. It's usually a blip, so try again in a moment."),
      h('p.muted.small', 'Your bankroll and streak are safe on this device.'),
    ),
    h('button.btn.big', { onclick: onRetry }, 'Try again'),
    onHome && h('button.link', { onclick: onHome, style: 'align-self:center' }, 'Back to home'),
  );
}
