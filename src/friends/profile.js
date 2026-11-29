import { stats } from '../core/store.js';

/**
 * What this device shares with its friends: name, bankroll, lifetime earnings
 * (everything the daily games have deposited), streak and the latest day played.
 */
export function friendProfile(data, todayKey) {
  const st = stats(data, todayKey);
  const day = Object.keys(data.days).sort().at(-1) ?? null;
  return {
    name: data.settings.name ?? '',
    balance: data.balance,
    earned: st.totalEarned,
    streak: st.streak,
    day,
    dayTotal: day ? data.days[day].total : null,
  };
}
