import { ROUND_ORDER } from "./config";
import type { Category } from "./types";
import type { SavedState } from "./storage";
import { currentStreak, longestStreak } from "./storage";
import { placeById } from "@/data/places";

export interface Badge {
  id: string;
  name: string;
  emoji: string;
  description: string;
}

export const BADGES: Badge[] = [
  { id: "first-day", name: "First Stop", emoji: "🚏", description: "Finish your first daily puzzle." },
  { id: "bullseye", name: "Bullseye", emoji: "🎯", description: "Score 100 in a round." },
  { id: "hat-trick", name: "Hat Trick", emoji: "🏒", description: "Score 90+ in three rounds of one puzzle." },
  { id: "400-club", name: "400 Club", emoji: "🏙️", description: "Score 400 or more in a day." },
  { id: "perfect-day", name: "Perfect Day", emoji: "🌟", description: "Score 470 or more in a day." },
  { id: "streak-3", name: "Regular Rider", emoji: "🚋", description: "Play 3 days in a row." },
  { id: "streak-7", name: "Weekly Pass", emoji: "🎫", description: "Play 7 days in a row." },
  { id: "streak-30", name: "Monthly Metropass", emoji: "🪪", description: "Play 30 days in a row." },
  { id: "ten-days", name: "Local", emoji: "🍁", description: "Finish 10 daily puzzles." },
  { id: "neighbourhood-pro", name: "Block Captain", emoji: "🏘️", description: "Average 80+ on neighbourhoods over 5 plays." },
  { id: "landmark-pro", name: "Tour Guide", emoji: "🗼", description: "Average 80+ on landmarks over 5 plays." },
  { id: "park-pro", name: "Ravine Ranger", emoji: "🌳", description: "Average 80+ on parks over 5 plays." },
  { id: "eats-pro", name: "Foodie", emoji: "🥪", description: "Average 80+ on eats & drinks over 5 plays." },
  { id: "intersection-pro", name: "Grid Master", emoji: "🚦", description: "Average 80+ on cross streets over 5 plays." },
];

export const badgeById = (id: string) => BADGES.find((b) => b.id === id);

export function earnedBadges(state: SavedState, todayKey: string): Set<string> {
  const days = Object.values(state.days).filter((d) => d.completed);
  const earned = new Set<string>();
  if (days.length >= 1) earned.add("first-day");
  if (days.length >= 10) earned.add("ten-days");

  const byCat: Record<Category, number[]> = {
    neighbourhood: [], landmark: [], park: [], eats: [], intersection: [],
  };
  for (const d of days) {
    if (d.results.some((r) => r.score === 100)) earned.add("bullseye");
    if (d.results.filter((r) => r.score >= 90).length >= 3) earned.add("hat-trick");
    if (d.total >= 400) earned.add("400-club");
    if (d.total >= 470) earned.add("perfect-day");
    d.results.forEach((r, i) => {
      const cat = placeById(r.placeId)?.category ?? ROUND_ORDER[i];
      byCat[cat]?.push(r.score);
    });
  }
  for (const cat of ROUND_ORDER) {
    const s = byCat[cat];
    if (s.length >= 5 && s.reduce((a, b) => a + b, 0) / s.length >= 80) earned.add(`${cat}-pro`);
  }

  const best = Math.max(longestStreak(state), currentStreak(state, todayKey));
  if (best >= 3) earned.add("streak-3");
  if (best >= 7) earned.add("streak-7");
  if (best >= 30) earned.add("streak-30");
  return earned;
}
