import { stats } from '../core/store.js';

/**
 * What this device shares with its friends: name, bankroll, all-time earnings
 * (what the daily games earned, before any bonuses), streak and the latest day played.
 */
export function friendProfile(data, todayKey) {
  const st = stats(data, todayKey);
  const day = Object.keys(data.days).sort().at(-1) ?? null;
  return {
    name: data.settings.name ?? '',
    balance: data.balance,
    earned: st.allTime,
    streak: st.streak,
    day,
    dayTotal: day ? data.days[day].total : null,
  };
}
