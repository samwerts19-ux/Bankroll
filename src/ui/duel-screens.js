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
    h('h2', 'Multiplayer'),
    h('p.muted', 'Play the same prompts as up to three friends at the same time. Everyone can put the same stake in the pot, and the top total takes all of it.'),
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
 * The lobby: the invite, the players (2–4), the wager and Ready. Everyone must
 * accept the same stake; changing it clears every Ready. The host starts the match.
 */
export function lobbyScreen({ room, you, conn, maxPlayers, onInvite, onStake, onReady, onStart, onLeave }) {
  const me = room.players.find((p) => p.id === you);
  const others = room.players.filter((p) => p.id !== you);
  const isHost = room.host === you;
  const max = room.maxStake;
  const stake = room.stake;
  const n = room.players.length;
  const custom = h('input.answer.plain', { type: 'text', inputmode: 'numeric', placeholder: 'Other amount', 'aria-label': 'Stake amount' });
  custom.addEventListener('input', () => { custom.value = custom.value.replace(/[^0-9]/g, ''); });
  const chips = [0, ...STAKE_CHIPS.filter((x) => x < max)];
  if (max > 0) chips.push(max);
  const chip = (x) => h(`button.chip${x === stake ? '.on' : ''}`, { type: 'button', onclick: () => onStake(x) },
    x === 0 ? 'No wager' : x === max ? `All in \u00b7 ${money(x)}` : money(x));
  const playerRow = (p) => {
    const host = p.id === room.host;
    const ready = p.ready || host;
    return h(`div.player-row${ready ? '.ready' : ''}`,
      h('div',
        h('strong', p.name, p.id === you ? h('span.muted.small', ' (you)') : null),
        h('span.small.muted', `${money(p.balance)} bankroll${p.connected ? '' : ' \u00b7 offline'}`)),
      h('span.ready-mark', host ? 'Host' : p.ready ? (stake ? `In for ${money(stake)}` : 'Ready') : 'Not ready'),
    );
  };
  const waitingOn = others.filter((p) => !p.ready && p.id !== room.host);
  const canStart = n >= 2 && waitingOn.length === 0 && others.every((p) => p.connected);
  let action;
  if (isHost) {
    const label = n < 2 ? 'Waiting for friends to join\u2026'
      : !canStart ? `Waiting for ${waitingOn.map((p) => p.name).join(', ') || 'everyone'}\u2026`
        : stake ? `Start \u00b7 ${money(stake * n)} pot` : 'Start the match';
    action = h('button.btn.big', { onclick: onStart, disabled: !canStart || conn !== 'open' }, label);
  } else {
    const host = room.players.find((p) => p.id === room.host);
    const label = me?.ready ? `Waiting for ${host?.name ?? 'the host'} to start\u2026 (tap to cancel)`
      : stake ? `Put in ${money(stake)} and ready` : 'Ready (no wager)';
    action = h('button.btn.big', { onclick: () => onReady(!me?.ready), disabled: conn !== 'open' }, label);
  }
  const by = room.stakeBy && room.players.find((p) => p.id === room.stakeBy);
  const root = h('main.screen.lobby',
    h('div.topbar', h('button.link', { onclick: onLeave }, '\u2039 Leave'), h('span.phase-name', conn === 'open' ? `Match ${room.code}` : 'Reconnecting\u2026')),
    h('section.invite',
      h('p.small.muted', 'Match code'),
      h('div.code-tiles', { 'aria-label': `Match code ${room.code}` }, [...room.code].map((c) => tile(c, { label: '' }))),
      n < maxPlayers && h('button.btn.ghost.small', { onclick: onInvite }, n < 2 ? 'Send invite link' : 'Invite one more'),
    ),
    h('section.players',
      room.players.map(playerRow),
      n < 2 && h('div.player-row', h('div', h('strong.muted', 'Waiting for friends\u2026'), h('span.small.muted', `Up to ${maxPlayers} players. Send them the invite`)), h('span.ready-mark', '')),
    ),
    h('section.wager',
      h('div.wager-head',
        h('strong', 'Wager'),
        h('span.muted.small', stake ? `${money(stake)} each \u00b7 winner takes ${money(stake * Math.max(n, 2))}` : 'Just for bragging rights'),
      ),
      by && stake ? h('p.small.muted', `${by.id === you ? 'You' : by.name} proposed ${money(stake)}.`) : null,
      h('div.chips', chips.map(chip)),
      h('form.answer-row.small-row', { onsubmit: (e) => { e.preventDefault(); const x = Number(custom.value); if (Number.isFinite(x) && custom.value) onStake(Math.floor(x)); } },
        h('div.answer-field', custom), h('button.btn.ghost.small', { type: 'submit' }, 'Propose')),
      h('p.small.muted', 'Everyone puts the same amount in the pot, up to the smallest bankroll here. The top total takes it all; a tie for the top splits it. Any change clears everyone\u2019s Ready.'),
    ),
    action,
  );
  return { root, custom };
}

/** The 3-2-1 before the bank opens. */
export function countdownScreen({ opponent, stake, players = 2 }) {
  const num = h('div.count-num', '3');
  const root = h('main.screen.countdown',
    h('div.wait-center',
      h('p.muted', { style: 'font-weight:700' }, `You vs ${opponent}`),
      num,
      h('p.muted', stake ? `${money(stake * players)} pot` : 'No wager'),
    ),
  );
  return { root, num };
}

/** Lines under the timer showing each opponent's progress, live. */
export function opponentBar() {
  const root = h('div.duel-bar-list', { 'aria-live': 'off' });
  const line = (name, prog, connected) => {
    let s;
    if (!prog) s = name;
    else if (prog.forfeit) s = `${name} forfeited`;
    else if (prog.ended) s = `${name} is done \u00b7 ${money(prog.total)}`;
    else if (prog.bankDone) s = `${name} is cashing in \u00b7 ${money(prog.cashed)} from ${plural(prog.words, 'word')}`;
    else s = `${name} is banking \u00b7 ${plural(prog.tiles, 'tile')}`;
    if (prog && connected === false && !prog.ended) s += ' \u00b7 offline';
    return h('div.duel-bar', h('span.vs', 'vs'), h('span', s));
  };
  return {
    root,
    /** rows: [{ name, prog, connected }] */
    update(rows) { root.replaceChildren(...rows.map((r) => line(r.name, r.prog, r.connected))); },
  };
}

export function waitingScreen({ total, waitingOn, bar }) {
  return h('main.screen.duel-wait',
    h('div.topbar', h('span.phase-name', 'Market closed'), h('span')),
    h('div.wait-center',
      h('p.muted', { style: 'font-weight:700' }, 'Your total'),
      h('span.money.big-money', money(total)),
      bar.root,
      h('p.muted.small', `Waiting for ${waitingOn} to finish`),
      h('p.wait-dots', { 'aria-hidden': 'true' }, h('span'), h('span'), h('span')),
    ),
  );
}

/** The match receipt: every player's statement, the winner and the pot. */
export function duelReceiptScreen({ room, you, outcome, paid, balance, rematchAsked, opponentsHere, onRematch, onHome }) {
  const m = room.match;
  const res = m.result;
  const winners = res.winners ?? (res.winner ? [res.winner] : []);
  const ids = Object.keys(res.totals).sort((x, y) => (x === you ? -1 : y === you ? 1 : 0) || res.totals[y] - res.totals[x]);
  const name = (id) => (id === you ? 'You' : res.names[id] ?? 'Player');
  const col = (id) => {
    const st = m.statements[id];
    return h(`div.duel-col${winners.includes(id) ? '.winner' : ''}`,
      h('p.r-head', name(id), winners.includes(id) ? h('span.win-tag', winners.length > 1 ? 'Split' : 'Winner') : null),
      st.forfeit ? h('p.r-empty', 'Forfeited') : null,
      st.words.length ? st.words.map((w) => h('div.r-row', h('span.w', w.word.toUpperCase()), h('span', money(w.value)))) : st.forfeit ? null : h('p.r-empty', 'No words'),
      h('div.r-row', h('span', `Interest \u00d7${st.tiles.length}`), h('span', money(st.interest))),
      h('hr'),
      h('div.r-row.r-total', h('strong', 'Total'), h('span.money', money(st.total))),
    );
  };
  const others = winners.filter((id) => id !== you).map((id) => res.names[id]);
  const headline = {
    won: 'You won!',
    split: 'You tied for the top',
    refund: 'No winner',
    lost: others.length === 1 ? `${others[0]} won` : `${others.join(' and ')} tied`,
  }[outcome] ?? 'Match over';
  const stakeLine = !res.stake ? 'No wager'
    : outcome === 'won' ? `You take the ${money(res.pot)} pot`
      : outcome === 'split' ? `You split the ${money(res.pot)} pot`
        : outcome === 'refund' ? `Your ${money(res.stake)} stake came back`
          : `You lost your ${money(res.stake)} stake`;
  const receipt = h('section.receipt.duel-receipt', { 'aria-label': 'Match receipt', 'data-tiles': 'ivory' },
    h('h2', headline),
    h('p.sub', `Multiplayer \u00b7 Match ${room.code}`),
    h('hr'),
    h(`div.duel-cols${ids.length > 2 ? '.many' : ''}`, ids.map(col)),
    h('hr'),
    h('div.r-row', h('span', 'Wager'), h('span', res.stake ? `${money(res.stake)} each, ${money(res.pot)} pot` : 'None')),
    h('div.r-row', h('strong', stakeLine), h('span', paid ? `+${money(paid)}` : '')),
    h('div.r-row', h('span', 'New bankroll'), h('span', money(balance))),
    h('p.r-note', 'Match totals don\u2019t go into your bankroll. Only the wager moves.'),
  );
  return h('main.screen.receipt-screen',
    receipt,
    h('button.btn.big', { onclick: onRematch, disabled: !opponentsHere }, !opponentsHere ? 'Everyone else left' : rematchAsked ? 'Join the rematch' : 'Rematch'),
    h('button.link', { onclick: onHome, style: 'align-self:center' }, 'Leave match'),
  );
}
