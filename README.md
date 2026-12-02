# Bankroll

A free daily trivia and word game with a finance theme.

1. **Bank (2 minutes):** answer trivia prompts that have many right answers. Each correct answer banks its first letter as a tile, so pick answers that give you letters you want. Skips cost 2 seconds, then 4, 8, 16 and so on.
2. **Cash in (1 minute):** spell words with your tiles. Each tile can be used once. Longer words pay more: 3 letters $150, 4 $250, 5 $400, 6 $550, 7 $750, and +$200 for every letter after that. Every banked tile also earns $25 interest.
3. **Get paid:** your cash builds up day after day in your bankroll. Spend it on tile skins, colors and sounds. Every tile skin you own boosts each day's bankroll deposit (up to +95% with every skin); Diamond, accent colors and sounds are cosmetic only; your score and share stay the same.

Everyone gets the same game each day, and each player gets one scored play.

## Run it locally

There's no build step and there are no dependencies. Any static file server works:

```bash
python3 -m http.server 8080
# open http://localhost:8080
```

## Dev mode

Open the game with `?dev=1` (for example `localhost:8080/?dev=1`). The home screen gets a **Dev: play random prompts** button that plays a round of 30 random library prompts. Dev rounds can be replayed any time and are never saved, so they don't touch the bankroll, streak, stats or today's real game.

## Tests

```bash
npm test                 # game logic, dictionary and content checks (Node 20+)
node scripts/shots.mjs   # plays a scripted round in Chrome and saves screenshots to shots/
```

## Content

- **Prompt library:** edit `scripts/prompts_*.py`, then run `python3 scripts/build_prompts.py` and `npm test`. The content tests check that every prompt has at least 6 answers, starts with at least 3 different letters and has no duplicate names.
- **Removing prompts:** use the admin page at `/admin/` (not linked from the game). It lists every prompt with its answers, searches and filters by topic, and publishes removals by committing `content/removed.json` to `main` with a GitHub token you paste in (kept only in your browser). Removals start the next day unless you tick "also pull from today's puzzle"; earlier days keep their prompts, so saved rounds aren't affected. Never edit `content/prompts.json` by hand; `build_prompts.py` doesn't touch `removed.json`, so removals survive rebuilds.
- **Admin sign-in:** everything under `/admin/` is gated on Vercel's servers by `middleware.js` (rule in `src/admin/auth.js` and `src/admin/gate.js`). Signing in needs a GitHub token that belongs to `samwerts19-ux` and can push to this repo; it sets an HttpOnly cookie for 30 days. The match server's `/admin/scores` uses the same rule. Locally (`python3 -m http.server`) there is no middleware, so the admin pages are open on your own machine.
- **Topics:** each prompt's topic (shown in the admin filter) comes from `scripts/topics.py`. Add new prompt ids there.
- **Hand-written days:** see `content/days/README.md`.
- **Dictionary:** `content/words.txt` is built from the hunspell en_US dictionary by `python3 scripts/build_dict.py`.
- **Launch date:** puzzle #1 is `LAUNCH_DATE` in `src/core/config.js`.

## Deploy

Bankroll is a static site, so it deploys to any static host. For a private GitHub repo:

- **Vercel:** New Project → import `Bankroll` → Framework preset "Other", no build command, output directory `.` (the repo root).
- **Cloudflare Pages:** Create → connect `Bankroll` → no build command, output directory `/`.

Every push to `main` then goes live automatically.

## Multiplayer

**Multiplayer** on the home screen lets 2 to 4 players play the same 30 prompts at the same time. One player taps **Start a match** and gets a 4-letter code and an invite link (`?duel=ABCD`); friends open the link or type the code. Anyone can propose a **wager**, from nothing up to the smallest bankroll in the room. Everyone puts that same amount in the pot by tapping Ready, and any change clears every Ready. The host taps **Start** once everyone else is ready. Then a 3-2-1, the usual Bank (120s) and Cash in (60s + 2s per tile), each player on their own clock, with everyone's progress shown live. The top total takes the whole pot; players tied for the top split it; if everyone forfeits, everyone gets their stake back. Forfeiting, or being disconnected for more than a minute, loses. Match totals never go into the bankroll: only the wager moves.

**How it's built** (the same way as Topple's race server): a **Cloudflare Worker** with one **Durable Object** per room (`server/`), using the pure room logic in `src/duel/rules.js` (tested in `tests/duel.test.js`). The page plays each phase with its usual code and sends every answer, skip and word to the server, which replays it with the same game code against its own copy of `content/` (the prompts, removals and dictionary are bundled into the worker). The server's totals decide the match. A reloaded or reconnected player gets their seat back and picks up where the server says they are. Rooms in the lobby are forgotten after 30 minutes; rooms with finished matches are kept 7 days so a device that was away can still settle its wager (`GET /result/<code>/<match>`).

**Wagers and bankrolls.** Bankrolls still live on each device (`src/core/store.js`): `escrowDuel` takes the stake out once when a match starts, and `settleDuel` pays back once when the server says how it ended. That's honest between friends, but someone who edits their browser's storage could fake a bigger bankroll; accounts would close that gap later.

**Locally** (no Cloudflare account needed):

```bash
cp server/.dev.vars.example server/.dev.vars
npm run server:dev            # the match server on :8787 (localhost pages connect to it on their own)
python3 -m http.server 8080   # in a second terminal; open localhost:8080 in two browser windows
```

**Going live:**
1. Use the same free Cloudflare account as Topple. Run `npx wrangler login`, then `npm run server:deploy`. It prints the address, `https://bankroll-duel.<your-subdomain>.workers.dev`.
2. The page connects to `LIVE_SERVER` in `src/duel/client.js` (`wss://bankroll-duel.toppletop.workers.dev`). If the printed address differs, change it there.
3. **Keep it up to date on its own (recommended).** The server keeps its own copy of the prompts, so it must be redeployed when content changes. `.github/workflows/match-server.yml` does that on every push to `main` (admin removals included) once the repo has two secrets (GitHub → Settings → Secrets and variables → Actions): `CLOUDFLARE_API_TOKEN` (Cloudflare → My Profile → API Tokens → **Edit Cloudflare Workers** template; Topple's token works) and `CLOUDFLARE_ACCOUNT_ID`.

Which sites may connect is set by `ALLOWED_ORIGINS` in `server/wrangler.jsonc` (bankrolldaily.com, www.bankrolldaily.com, bankroll-ecru.vercel.app and the Vercel previews). Add any new domain there, or Multiplayer and Friends can't reach the server from it.

## Friends

**Friends** on the home screen shows each friend's live bankroll and lifetime earnings (everything their daily games have deposited), their streak and whether they've played today, richest first, with you in the list too. The first visit asks for a name and gives the device a 6-character friend code (no I, O, 0 or 1). Share the code or the link (`?friend=K7QM2P`); whoever opens it and taps Add is friends with you straight away, on both sides. Either side can remove the other.

There are no accounts. A device is known by the same random secret Multiplayer uses to rejoin rooms (`duelSecret()` in `src/duel/client.js`), and the server stores only its SHA-256 hash. Clearing the browser's storage loses the friend code along with the bankroll.

**How it's built:** the match server gains a second Durable Object, `Players` (one SQLite object for everyone), behind `POST /friends/<sync|list|add|remove>`. The rules are in `src/friends/book.js` (tested in `tests/friends.test.js` against an in-memory db). The page pushes its numbers 1.5s after any save once it has a friend code (`src/friends/profile.js`), and the Friends screen refreshes every 20 seconds while it's open. Numbers are self-reported by each device, the same trust as wagers. It deploys with the match server: nothing extra to set up.

## Layout

```
index.html            page shell
styles/               base.css (layout, screens), tiles.css (tiles and skins)
src/core/             game logic with no DOM, unit tested
src/ui/               screens, animation (fx.js), sound (audio.js)
src/duel/             Multiplayer: room rules, protocol, server content, client
src/friends/          Friends: rules (book.js), shared numbers, client
src/main.js           wires screens to the game and saves progress
server/               the match server for Multiplayer and Friends (Cloudflare Worker)
content/              prompts.json, words.txt, days/
scripts/              content builders and the screenshot script
docs/superpowers/     design and implementation plan
```

All progress is saved in the browser's localStorage through `src/core/store.js`, the one place to swap in a backend later.
