import { h, tile } from './dom.js';
import { money } from '../core/share.js';
import { normalizeCode, CODE_LEN } from '../friends/book.js';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const shortDate = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

/** "Played today · $1,200 · 3-day streak", from the viewer's own date. */
function activity(p, todayKey, { compact = false } = {}) {
  const parts = [];
  if (p.online && !compact) parts.push('Online');
  if (p.day === todayKey) parts.push(`Played today · ${money(p.dayTotal ?? 0)}`);
  else if (p.day) parts.push(`Last played ${shortDate(p.day)}`);
  else parts.push("Hasn't played yet");
  if (p.streak > 1 && !compact) parts.push(`${p.streak}-day streak`);
  return parts.join(' · ');
}

/**
 * Friends: your code to send, a box for theirs, and everyone's bankroll and
 * lifetime earnings, richest first. With no friend code yet, it asks for a name.
 * The returned root has update({ me, friends, state }) so a refresh doesn't wipe
 * what's being typed.
 */
/** The green "online now" dot, or a hollow one. Its meaning is also in the text beside it. */
const presenceDot = (p) => h(`span.dot${p.online ? '.on' : ''}`, { 'aria-hidden': 'true' });

/** "Invite" for an online friend: starts a match room and sends them its code. */
const inviteBtn = (p, onInvite) => (p.online && onInvite
  ? h('button.btn.small.f-invite', { type: 'button', 'aria-label': `Invite ${p.name} to a match`, onclick: (e) => { e.currentTarget.disabled = true; onInvite(p); } }, 'Invite')
  : null);

/** Two lines: "Bankroll $X" and "All-time, no bonuses $Y", each label beside its figure. */
const figures = (p, allTimeLabel = 'All-time, no bonuses') => [
  h('span.f-fig', h('span.small.muted', 'Bankroll'), h('span.money', money(p.balance))),
  h('span.f-fig', h('span.small.muted', allTimeLabel), h('span.f-alltime', money(p.earned ?? 0))),
];

/** Online friends first, then richest first. */
const byPresence = (a, b) => Number(b.online) - Number(a.online) || b.balance - a.balance;

export function friendsScreen({ name, me, friends, state, todayKey, pendingCode, onBack, onJoin, onAdd, onRemove, onShare, onInvite }) {
  const top = h('div.topbar', h('button.link', { onclick: onBack }, 'Back'), h('span'));

  if (!me) {
    const nameInput = h('input.answer.plain', { type: 'text', maxlength: 20, autocomplete: 'nickname', placeholder: 'Your name', value: name, 'aria-label': 'Your name' });
    const go = h('button.btn.big', { type: 'submit' }, pendingCode ? 'Add friend' : 'Get my friend code');
    const root = h('main.screen.friends',
      top,
      h('h2', 'Friends'),
      h('p.muted', pendingCode
        ? `Add ${pendingCode} and see each other's bankrolls as you play. Pick the name they'll see.`
        : "See your friends' bankrolls and all-time earnings as they play. Pick the name they'll see."),
      h('form.friends-join', {
        onsubmit: (e) => {
          e.preventDefault();
          const n = nameInput.value.trim();
          if (!n) { nameInput.focus(); nameInput.classList.add('need'); return; }
          go.disabled = true;
          Promise.resolve(onJoin(n)).finally(() => { go.disabled = false; });
        },
      },
      h('label.field', h('span.small.muted', 'Your name'), nameInput),
      go),
      state === 'offline' && h('p.small.muted', "Can't reach the server. Check your connection and try again."),
    );
    root.update = () => {};
    return root;
  }

  const codeInput = h('input.answer.plain.code-input', {
    type: 'text', maxlength: CODE_LEN + 2, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false',
    placeholder: 'CODE', 'aria-label': 'Friend code',
  });
  codeInput.addEventListener('input', () => { codeInput.value = normalizeCode(codeInput.value); });
  const addBtn = h('button.btn', { type: 'submit' }, 'Add');
  const list = h('section.friend-list', { 'aria-label': 'Bankrolls', 'aria-live': 'polite' });
  const note = h('p.small.muted.friends-note');

  const row = (p, you) => {
    const remove = !you && h('button.link.small.f-remove', {
      type: 'button',
      'aria-label': `Remove ${p.name}`,
      onclick: () => {
        if (remove.dataset.armed) { onRemove(p.code); return; }
        remove.dataset.armed = '1';
        remove.textContent = 'Tap again to remove';
        setTimeout(() => { if (remove.isConnected) { delete remove.dataset.armed; remove.textContent = 'Remove'; } }, 3000);
      },
    }, 'Remove');
    return h(`div.f-row${you ? '.you' : ''}`,
      h('div.f-who',
        h('strong', you ? null : presenceDot(p), p.name, you ? h('span.muted.small', ' (you)') : null),
        h('span.small.muted', activity(you ? { ...p, online: false } : p, todayKey)),
        remove,
      ),
      h('div.f-money',
        figures(p),
        you ? null : inviteBtn(p, onInvite),
      ),
    );
  };

  function fill({ me: m, friends: fs, state: st }) {
    const everyone = [...fs.map((f) => ({ f, you: false })), { f: m, you: true }]
      .sort((a, b) => b.f.balance - a.f.balance || (a.you ? -1 : 1));
    list.replaceChildren(...everyone.map(({ f, you }) => row(f, you)));
    if (!fs.length) list.append(h('p.muted.small.f-empty', 'No friends yet. Send your code to someone, or add theirs above.'));
    note.textContent = st === 'offline'
      ? "Can't reach the server right now. These are the last numbers seen."
      : st === 'loading' ? 'Updating…' : `${plural(fs.length, 'friend')} · ${fs.filter((f) => f.online).length} online · updates every 20 seconds`;
  }

  const root = h('main.screen.friends',
    top,
    h('h2', 'Friends'),
    h('section.invite',
      h('p.small.muted', 'Your friend code'),
      h('div.code-tiles.six', { 'aria-label': `Your friend code ${me.code}` }, [...me.code].map((c) => tile(c, { label: '' }))),
      h('button.btn.ghost.small', { onclick: onShare }, 'Send invite link'),
    ),
    h('form.answer-row', {
      onsubmit: async (e) => {
        e.preventDefault();
        if (codeInput.value.length !== CODE_LEN) { codeInput.focus(); return; }
        addBtn.disabled = true;
        const ok = await onAdd(codeInput.value);
        addBtn.disabled = false;
        if (ok) codeInput.value = '';
      },
    },
    h('div.answer-field', codeInput),
    addBtn),
    list,
    note,
  );
  let current = { me, friends, state };
  fill(current);
  root.update = (next) => { current = { ...current, ...next }; fill(current); };
  return root;
}

/**
 * The Friends panel beside the home screen on wide screens: who's online (with
 * Invite), everyone's bankroll, and a way in for a player with no friend code yet.
 * update({ me, friends, state }) refreshes it in place.
 */
export function friendsPanel({ me, friends, state, todayKey, onOpen, onInvite, onShare }) {
  const body = h('div.panel-body');
  const root = h('aside.side-panel.side-friends', { 'aria-label': 'Friends' },
    h('div.panel-head', h('h3', 'Friends'), h('button.link.small', { onclick: onOpen }, me ? 'Manage' : 'Open')),
    body,
  );
  const fill = ({ me: m, friends: fs, state: st }) => {
    if (!m) {
      body.replaceChildren(
        h('p.small.muted', "See your friends' bankrolls, who's online, and invite them to a match."),
        h('button.btn.small', { onclick: onOpen }, 'Get my friend code'),
      );
      return;
    }
    const sorted = [...fs].sort(byPresence);
    const online = fs.filter((f) => f.online).length;
    body.replaceChildren(...[
      h('p.small.muted.panel-sub', fs.length ? `${online} of ${plural(fs.length, 'friend')} online · All-time is without bonuses` : 'No friends yet'),
      sorted.length
        ? h('ul.p-list', sorted.map((f) => h('li.p-row',
          h('div.p-who',
            // Compact for the narrow panel: the dot says online, the streak sits by the name.
            h('strong', { 'aria-label': `${f.name}${f.online ? ', online' : ''}` }, presenceDot(f), f.name, f.streak > 1 ? h('span.small.muted.p-streak', ` · ${f.streak}-day streak`) : null),
            h('span.small.muted', activity(f, todayKey, { compact: true }))),
          h('div.p-right', figures(f, 'All-time'), inviteBtn(f, onInvite)),
        )))
        : h('p.small.muted', 'Send your code to a friend, or add theirs.'),
      h('div.p-code', h('span.small.muted', 'Your code'), h('strong.code-text', m.code), h('button.link.small', { onclick: onShare }, 'Copy link')),
      st === 'offline' ? h('p.small.muted', "Can't reach the server right now.") : null,
    ].filter(Boolean));
  };
  let current = { me, friends, state };
  fill(current);
  root.update = (next) => { current = { ...current, ...next }; fill(current); };
  return root;
}
