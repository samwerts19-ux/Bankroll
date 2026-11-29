import { BANK_SECONDS } from './config.js';
import { matchAnswer } from './match.js';

export const skipCost = (n) => 2 * 2 ** n;

export function createBank(puzzle, startMs) {
  return {
    dateKey: puzzle.key,
    number: puzzle.number,
    prompts: puzzle.prompts,
    bonusWord: puzzle.bonusWord ?? null, // the day's 8-letter word of the day (daily only)
    index: 0,
    tiles: [],
    banked: [], // {prompt, answer, letter}
    usedAnswers: [],
    skips: 0,
    skipped: [],
    penaltyMs: 0,
    startMs,
    done: false,
  };
}

export function timeLeftMs(s, nowMs) {
  return Math.max(0, BANK_SECONDS * 1000 - (nowMs - s.startMs) - s.penaltyMs);
}

export function isOver(s, nowMs) {
  if (s.done || s.index >= s.prompts.length || timeLeftMs(s, nowMs) <= 0) s.done = true;
  return s.done;
}

export function currentPrompt(s) {
  return s.prompts[s.index] ?? null;
}

export function submit(s, input, nowMs) {
  if (isOver(s, nowMs)) return { ok: false, reason: 'over' };
  const prompt = s.prompts[s.index];
  const hit = matchAnswer(input, prompt);
  if (!hit) return { ok: false, reason: 'wrong' };
  if (s.usedAnswers.includes(hit.answer)) return { ok: false, reason: 'used' };
  s.usedAnswers.push(hit.answer);
  s.tiles.push(hit.letter);
  s.banked.push({ prompt: prompt.text, answer: hit.answer, letter: hit.letter });
  s.index += 1;
  isOver(s, nowMs);
  return { ok: true, ...hit };
}

export function nextSkipCost(s) {
  return skipCost(s.skips);
}

export function skip(s, nowMs) {
  if (isOver(s, nowMs)) return { costSec: 0, over: true };
  const costSec = skipCost(s.skips);
  s.skips += 1;
  s.skipped.push(s.prompts[s.index].text);
  s.penaltyMs += costSec * 1000;
  s.index += 1;
  return { costSec, over: isOver(s, nowMs) };
}
