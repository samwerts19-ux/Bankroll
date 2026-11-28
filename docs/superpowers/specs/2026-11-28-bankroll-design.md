# Bankroll — Design

**Date:** 2026-11-28
**Owner:** Sam
**Status:** Approved by Sam, 2026-11-28

## 1. What it is, and why

Bankroll is a free daily browser game with a finance theme. It has two phases:

1. **Bank (120 s).** Tricky trivia prompts with many valid answers ("Name a landlocked country"). Each correct answer **banks its first letter** as a tile. Picking the answer means picking the letter, and that choice is the core strategy.
2. **Cash in (60 s).** Spend the banked tiles on real English words. Each tile can be used once. Longer words pay much more.

Points are **cash**. Cash builds up across days in the player's **bankroll**, and players spend it on **cosmetics**.

**Why:** Sam wants a game that can **grow**, a daily habit people share the way they share Wordle or Krillion. That means the same puzzle for everyone each day, a result card worth posting, a mobile-first layout, and a game that feels great to play. It should **look really good**, with the polish coming from animation rather than busy backgrounds.

## 2. Goals, non-goals, anti-goals

**Goals (v1)**
- The full daily loop: bank → cash in → result receipt → share.
- Everyone gets the same puzzle each day, numbered (Bankroll #N).
- A persistent bankroll, a cosmetics shop, streaks and stats, all stored on the device.
- Polished, satisfying animation on phones and desktop.
- Enough content to run every day without Sam writing anything, plus a way for Sam to hand-write a day.

**Non-goals (v1, possible later)**
- Accounts, cross-device sync, global leaderboards, rarity scoring based on other players' answers.
- Practice or unlimited mode, power-ups, real-money purchases or ads.
- An admin UI for content (content lives in files).

**Anti-goals (a failure even if it works)**
- An unfair daily puzzle: anything you can buy that helps you score.
- Answer checking that feels wrong: rejecting obvious answers or small typos.
- Busy or decorative backgrounds that compete with the tiles.
- Janky motion or layout on phones.

## 3. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Static site with all progress stored in the browser (localStorage) | Free and simple, nothing to maintain. Progress stays on one device, and cash can be edited by a determined cheater. |
| B | Static front end plus a hosted backend (e.g. Supabase) with accounts | Sync and real global stats, but setup, keys and upkeep before the game has shown it works. |
| C | A full framework app (e.g. Next.js) with server rendering | Overkill for a single-screen game. It also needs packages we can't install in this workspace. |

**Chosen: A.** Sam agreed. All saving goes through one storage module, so a backend can replace it later without a rewrite.

## 4. Decided by Sam

- Name: **Bankroll**. Finance theme, and points are cash.
- Prompts have **many valid answers** (option B), and they are **somewhat tricky**.
- Bank phase **120 s**. Cash-in phase **60 s**.
- **Skips cost time, doubling each time:** 2 s, 4 s, 8 s, 16 s and so on.
- **Multiple words** can be built, and longer words are worth more.
- **Tiles are spent.** Each banked tile can go into only one word. Repeated letters must be banked repeatedly: two E's are needed to use two E's.
- Cash is spent on **cosmetics only**.
- Look: quiet, plain backgrounds, with the energy in the animation.

## 5. Builder's calls (proposed by Claude, open to Sam's correction)

### 5.1 Daily puzzle
- A new puzzle at **local midnight**. Puzzle number = days since launch day (#1 = launch).
- The day's puzzle is chosen **deterministically** from the date: a seeded shuffle of the prompt library, so every player gets the same prompts in the same order with no server. A puzzle Sam hand-writes for a date (`content/days/YYYY-MM-DD.json`) overrides the generated one.
- Each day has **30 prompts** (more than anyone can get through in 120 s). Prompts aren't reused within a 30-day window.
- One scored play per day. A replay shows the receipt again.

### 5.2 Bank phase
- One prompt at a time, with a text input. The player presses **Enter / Bank** to submit.
- **Matching:** case-insensitive. Accents, punctuation and a leading "the" are ignored. Each answer can have **aliases** ("USA", "United States"). Typos are tolerated: an edit distance of 1 for answers of 5+ characters, 2 for 9+. Typo tolerance never changes the first letter.
- **The letter banked** is the first letter of the canonical answer, ignoring a leading "The".
- **A correct answer** banks the letter (fly-to-tray animation) and moves to the next prompt.
- **A wrong answer** shakes the input. There's no penalty, and the player can retry or skip.
- **An answer can be used only once per day**, even if it fits another prompt. A reused answer is rejected with a "Already banked" hint.
- **Skip:** costs 2·2ⁿ seconds (n = earlier skips today). If the cost is more than the time left, the phase ends.
- A phase ends at 0 s or when the prompts run out.
- After the phase, the receipt can show each prompt's answer count or some example answers, as a light reveal.

### 5.3 Cash-in phase
- The tray shows the banked tiles. Players tap tiles (or type on a keyboard) to build a word in the slot, then **Cash in**.
- **Valid:** 3+ letters, in the dictionary, not already cashed today, and uses only available tiles.
- **Invalid:** the word wobbles and the tiles return to the tray. No penalty.
- **Cashed words** go to a ledger list. During the phase, tapping a cashed word **refunds** it: the tiles return and its cash comes off. This lets players rearrange as they go.
- The phase ends at 0 s, or early if the player taps **Close market**.

### 5.4 Scoring (shown as dollars)
| Word length | 3 | 4 | 5 | 6 | 7 | 8+ |
|---|---|---|---|---|---|---|
| Pays | $100 | $200 | $400 | $700 | $1,100 | +$500 per extra letter |

- **No reward for spending every tile** (Sam's call). Leftover tiles cost nothing.
- **Interest:** +$25 per tile banked, so strong trivia play counts even with awkward letters.
- That day's total is added to the bankroll.

### 5.5 Result and share
- The result is a receipt-style statement: a line for each word, the bonuses, the total, the new bankroll balance and the streak.
- **Share text** (Web Share API on phones, copy to clipboard on desktop):
  ```
  Bankroll #12 💵 $3,450
  🏦 14 tiles · 4 words
  Longest: STRANGE (7)
  bankroll.<domain>
  ```
  Words are hidden except the longest, so the share card doesn't spoil other players' words.

### 5.6 Shop and cosmetics
- Categories: **tile skins** (Ivory default, Mint Note, Gold Bullion, Marble, Neon Ticker, Obsidian), **accent colors**, **sound packs** (Cha-ching default, Typewriter, Arcade) and **profile badges**.
- Prices range from $5k to $60k, so a steady player can buy something every few days. Owned and equipped items are saved on the device.
- No purchase affects scoring.

### 5.7 Stats
- Current and best streak, days played, total earned, best day, and longest word ever. Shown on a "Statement" screen.

### 5.8 Look and motion
- Plain off-white background, with a near-black dark mode that follows the system setting.
- Chunky, slightly 3D letter tiles are the hero. Numbers use a ticker-style tabular font. A display font with character is used for the logo and headings, loaded at runtime from Google Fonts.
- Motion: letters lift from the answer and fly into the tray; the input shakes on a miss; the timer bar pulses in the last 10 s; between phases the prompt area falls away and the tray rises; tiles slide into the word slot; a cashed word stamps into the ledger with a coin "cha-ching"; the receipt prints in, and the total counts up. Reduced motion is respected.
- Sounds are made in the browser (Web Audio), so there are no audio files. There's a mute toggle.

### 5.9 Content
- `content/prompts.json`: a library of about **120+ prompts**, each with a full list of accepted answers and their aliases. They're drawn from categories that can be listed exhaustively and checked: countries by property, US states by property, chemical elements, Greek and Roman gods, moons of planets, NFL/NBA teams, Best Picture winners, Shakespeare plays and others. Answer lists have to be complete, because a correct answer being rejected is an anti-goal.
- Each prompt has some answers starting with vowels where possible, so players can steer away from all-consonant banks.
- **Dictionary:** built from the system's hunspell en_US dictionary, expanded with its suffix rules. It keeps lowercase alphabetic words of 3–15 letters, drops proper nouns and abbreviations, and is shipped as one text file the game loads in the background before the cash-in phase.

### 5.10 Tech
- Plain HTML, CSS and JavaScript (ES modules), with **no build step and no dependencies**. Packages can't be installed in this workspace, and this keeps the site tiny and fast.
- Modules: `daily` (date → puzzle), `match` (answer normalizing and checking), `bank` and `cashin` (phase logic), `score`, `store` (the one storage layer), `share`, `shop`, `ui/*` (screens and animation), `audio`.
- Game logic is kept separate from the screens, and tested with Node's built-in test runner. Layout and animation are checked with Playwright screenshots at phone and desktop sizes.
- Hosting: Vercel or Cloudflare Pages, connected once by Sam to the private **Bankroll** repo. Each push goes live automatically.

## 6. Left to the builder
Exact fonts, colors, easing curves and sound design, as long as they follow 5.8. The exact prompt wording. The file layout inside the modules. Cosmetic names and prices within the ranges above.

## 7. Open risks
- **Answer completeness:** typo tolerance and aliases reduce missed answers, but prompt lists need careful checking.
- **Dictionary quality:** hunspell includes some odd words and misses some slang. That's acceptable for v1 and can be swapped later.
- **Client-side answers:** answer lists ship to the browser, so a curious player could look them up. This is acceptable for a free daily game.
