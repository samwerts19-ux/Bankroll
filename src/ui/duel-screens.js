import { h, tile } from './dom.js';
import { money } from '../core/share.js';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** Multiplayer's first screen: your name, then make a match or join one with a code. */
export function duelMenuScreen({ name, code = '', onCreate, onJoin, onBack }) {
  const nameInput = h('input.answer.plain', { type: 'text', maxlength: 20, autocomplete: 'nickname', placeholder: 'Your name', value: name, 'aria-label': 'Your name' });
  const codeInput = h('input.answer.plain.code-input', {
    type: 'text', maxlength: 4, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false',
    placeholder: 'CODE', value: code, 'aria-label': 'Match code',
  });
  codeInput.addEventListener('input', () => { codeInput.value = codeInput.value.toUpperCase().replace(/[^A-Z]/g, ''); });
  const getName = () => nameInput.value.trim();
  const need = () => {
    if (getName()) return true;
    nameInput.focus();
    nameInput.classList.add('need');
    return false;
  };
  return h('main.screen.duel-menu',
    h('div.topbar', h('button.link', { onclick: onBack }, 'Back'), h('span')),
    h('h2', 'Head to head'),
    h('p.muted', 'Play the same prompts as a friend at the same time. Put up some of your bankroll if you like: the higher total takes the pot.'),
    h('label.field', h('span.small.muted', 'Your name'), nameInput),
    h('button.btn.big', { onclick: () => need() && onCreate(getName()) }, 'Start a match'),
    h('div.or', h('span', 'or join a friend')),
    h('form.answer-row', { onsubmit: (e) => { e.preventDefault(); if (need() && codeInput.value.length === 4) onJoin(getName(), codeInput.value); else if (getName()) codeInput.focus(); } },
      h('div.answer-field', codeInput),
      h('button.btn', { type: 'submit' }, 'Join'),
    ),
  );
}

export function connectingScreen({ code, text = 'Connecting…', onBack }) {
  return h('main.screen.duel-wait',
    h('div.topbar', h('button.link', { onclick: onBack }, '‹ Leave'), h('span.phase-name', code ? `Match ${code}` : '')),
    h('div.wait-center', h('p.wait-dots', { 'aria-hidden': 'true' }, h('span'), h('span'), h('span')), h('p.muted', { style: 'font-weight:700' }, text)),
  );
}

const STAKE_CHIPS = [500, 1000, 2500, 5000, 10000, 25000];

/**
 * The lobby: the invite, both players, the wager and Ready. Both players must
 * accept the same stake; changing it clears both. `room` is the server's view.
 */
export function lobbyScreen({ room, you, conn, onInvite, onStake, onReady, onLeave }) {
  const me = room.players.find((p) => p.id === you);
  const them = room.players.find((p) => p.id !== you);
  const max = room.maxStake;
  const stake = room.stake;
  const custom = h('input.answer.plain', { type: 'text', inputmode: 'numeric', placeholder: 'Other amount', 'aria-label': 'Stake amount' });
  custom.addEventListener('input', () => { custom.value = custom.value.replace(/[^0-9]/g, ''); });
  const chips = [0, ...STAKE_CHIPS.filter((n) => n < max)];
  if (max > 0) chips.push(max);
  const chip = (n) => h(`button.chip${n === stake ? '.on' : ''}`, { type: 'button', onclick: () => onStake(n) },
    n === 0 ? 'No wager' : n === max ? `All in · ${money(n)}` : money(n));
  const playerRow = (p, label) => h(`div.player-row${p?.ready ? '.ready' : ''}`,
    p
      ? [
        h('div', h('strong', p.name, label ? h('span.muted.small', ` ${label}`) : null), h('span.small.muted', `${money(p.balance)} bankroll${p.connected ? '' : ' · offline'}`)),
        h('span.ready-mark', p.ready ? (stake ? `Accepted ${money(stake)}` : 'Ready') : 'Not ready'),
      ]
      : [h('div', h('strong.muted', 'Waiting for a friend…'), h('span.small.muted', 'Send them the invite')), h('span.ready-mark', '')],
  );
  const by = room.stakeBy && room.players.find((p) => p.id === room.stakeBy);
  const readyLabel = me?.ready
    ? `Waiting for ${them?.name ?? 'a friend'}… (tap to cancel)`
    : stake ? `Accept ${money(stake)} and ready` : 'Ready (no wager)';
  const root = h('main.screen.lobby',
    h('div.topbar', h('button.link', { onclick: onLeave }, '‹ Leave'), h('span.phase-name', conn === 'open' ? `Match ${room.code}` : 'Reconnecting…')),
    h('section.invite',
      h('p.small.muted', 'Match code'),
      h('div.code-tiles', { 'aria-label': `Match code ${room.code}` }, [...room.code].map((c) => tile(c, { label: '' }))),
      !them && h('button.btn.ghost.small', { onclick: onInvite }, 'Send invite link'),
    ),
    h('section.players', playerRow(me, '(you)'), playerRow(them)),
    h('section.wager',
      h('div.wager-head',
        h('strong', 'Wager'),
        h('span.muted.small', stake ? `${money(stake)} each · winner takes ${money(stake * 2)}` : 'Just for bragging rights'),
      ),
      by && stake ? h('p.small.muted', `${by.id === you ? 'You' : by.name} proposed ${money(stake)}.`) : null,
      h('div.chips', chips.map(chip)),
      h('form.answer-row.small-row', { onsubmit: (e) => { e.preventDefault(); const n = Number(custom.value); if (Number.isFinite(n) && custom.value) onStake(Math.floor(n)); } },
        h('div.answer-field', custom), h('button.btn.ghost.small', { type: 'submit' }, 'Propose')),
      h('p.small.muted', them
        ? `Up to ${money(max)}, the smaller bankroll. Both of you must accept, and any change clears both.`
        : 'The most you can wager is the smaller of your two bankrolls.'),
    ),
    h('button.btn.big', { onclick: () => onReady(!me?.ready), disabled: !them || conn !== 'open' }, readyLabel),
  );
  return { root, custom };
}

/** The 3-2-1 before the bank opens. */
export function countdownScreen({ opponent, stake }) {
  const num = h('div.count-num', '3');
  const root = h('main.screen.countdown',
    h('div.wait-center',
      h('p.muted', { style: 'font-weight:700' }, `You vs ${opponent}`),
      num,
      h('p.muted', stake ? `${money(stake * 2)} pot` : 'No wager'),
    ),
  );
  return { root, num };
}

/** A line under the timer showing the opponent's progress, live. */
export function opponentBar() {
  const text = h('span');
  const root = h('div.duel-bar', { 'aria-live': 'off' }, h('span.vs', 'vs'), text);
  return {
    root,
    update(name, prog, connected) {
      if (!prog) { text.textContent = name; return; }
      let s;
      if (prog.forfeit) s = `${name} forfeited`;
      else if (prog.ended) s = `${name} is done · ${money(prog.total)}`;
      else if (prog.bankDone) s = `${name} is cashing in · ${money(prog.cashed)} from ${plural(prog.words, 'word')}`;
      else s = `${name} is banking · ${plural(prog.tiles, 'tile')}`;
      text.textContent = connected === false && !prog.ended ? `${s} · offline` : s;
    },
  };
}

export function waitingScreen({ total, opponent, bar }) {
  return h('main.screen.duel-wait',
    h('div.topbar', h('span.phase-name', 'Market closed'), h('span')),
    h('div.wait-center',
      h('p.muted', { style: 'font-weight:700' }, 'Your total'),
      h('span.money.big-money', money(total)),
      bar.root,
      h('p.muted.small', `Waiting for ${opponent} to close their market`),
      h('p.wait-dots', { 'aria-hidden': 'true' }, h('span'), h('span'), h('span')),
    ),
  );
}

/** The match receipt: both statements side by side, the winner and the pot. */
export function duelReceiptScreen({ room, you, outcome, paid, balance, rematchAsked, opponentHere, onRematch, onHome }) {
  const m = room.match;
  const res = m.result;
  const themId = Object.keys(res.names).find((id) => id !== you);
  const them = { id: themId, name: res.names[themId] };
  const col = (id, name) => {
    const st = m.statements[id];
    return h(`div.duel-col${res.winner === id ? '.winner' : ''}`,
      h('p.r-head', name, res.winner === id ? h('span.win-tag', 'Winner') : null),
      st.forfeit ? h('p.r-empty', 'Forfeited') : null,
      st.words.length ? st.words.map((w) => h('div.r-row', h('span.w', w.word.toUpperCase()), h('span', money(w.value)))) : st.forfeit ? null : h('p.r-empty', 'No words'),
      h('div.r-row', h('span', `Interest ×${st.tiles.length}`), h('span', money(st.interest))),
      h('hr'),
      h('div.r-row.r-total', h('strong', 'Total'), h('span.money', money(st.total))),
    );
  };
  const headline = { won: 'You won!', lost: `${them.name} won`, tie: 'It’s a tie' }[outcome] ?? 'Match over';
  const stakeLine = !res.stake ? 'No wager'
    : outcome === 'won' ? `You take the ${money(res.pot)} pot`
      : outcome === 'tie' ? `Stakes of ${money(res.stake)} returned`
        : `You lost your ${money(res.stake)} stake`;
  const receipt = h('section.receipt.duel-receipt', { 'aria-label': 'Match receipt', 'data-tiles': 'ivory' },
    h('h2', headline),
    h('p.sub', `Head to head · Match ${room.code}`),
    h('hr'),
    h('div.duel-cols', col(you, 'You'), col(them.id, them.name)),
    h('hr'),
    h('div.r-row', h('span', 'Wager'), h('span', res.stake ? `${money(res.stake)} each` : 'None')),
    h('div.r-row', h('strong', stakeLine), h('span', paid ? `+${money(paid)}` : '')),
    h('div.r-row', h('span', 'New bankroll'), h('span', money(balance))),
    h('p.r-note', 'Match totals don’t go into your bankroll. Only the wager moves.'),
  );
  return h('main.screen.receipt-screen',
    receipt,
    h('button.btn.big', { onclick: onRematch, disabled: !opponentHere }, !opponentHere ? `${them.name} left` : rematchAsked ? `${them.name} wants a rematch` : 'Rematch'),
    h('button.link', { onclick: onHome, style: 'align-self:center' }, 'Leave match'),
  );
}
