# Bankroll

A free daily trivia and word game with a finance theme.

1. **Bank (2 minutes):** answer trivia prompts that have many right answers. Each correct answer banks its first letter as a tile, so pick answers that give you letters you want. Skips cost 2 seconds, then 4, 8, 16 and so on.
2. **Cash in (1 minute):** spell words with your tiles. Each tile can be used once. Longer words pay more: 3 letters $150, 4 $250, 5 $400, 6 $550, 7 $750, and +$200 for every letter after that. Every banked tile also earns $25 interest.
3. **Get paid:** your cash builds up day after day in your bankroll. Spend it on tile skins, colors and sounds. Every item you own boosts each day's bankroll deposit (up to +300% with the full set); your score and share stay the same.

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
- **Topics:** each prompt's topic (shown in the admin filter) comes from `scripts/topics.py`. Add new prompt ids there.
- **Hand-written days:** see `content/days/README.md`.
- **Dictionary:** `content/words.txt` is built from the hunspell en_US dictionary by `python3 scripts/build_dict.py`.
- **Launch date:** puzzle #1 is `LAUNCH_DATE` in `src/core/config.js`.

## Deploy

Bankroll is a static site, so it deploys to any static host. For a private GitHub repo:

- **Vercel:** New Project → import `Bankroll` → Framework preset "Other", no build command, output directory `.` (the repo root).
- **Cloudflare Pages:** Create → connect `Bankroll` → no build command, output directory `/`.

Every push to `main` then goes live automatically.

## Layout

```
index.html            page shell
styles/               base.css (layout, screens), tiles.css (tiles and skins)
src/core/             game logic with no DOM, unit tested
src/ui/               screens, animation (fx.js), sound (audio.js)
src/main.js           wires screens to the game and saves progress
content/              prompts.json, words.txt, days/
scripts/              content builders and the screenshot script
docs/superpowers/     design and implementation plan
```

All progress is saved in the browser's localStorage through `src/core/store.js`, the one place to swap in a backend later.
