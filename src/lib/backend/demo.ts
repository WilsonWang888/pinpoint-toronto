import { addDays, dateKeyFor } from "../daily";
import { hashString, mulberry32 } from "../random";
import type { Backend, Profile, RemoteDay, Session } from "./types";

/**
 * A pretend account server that lives in this browser's localStorage, used
 * until Supabase is set up. Sign-in "emails" a link you click on screen,
 * and a few demo friends with made-up scores make the leaderboards look real.
 */

const KEY = "pinpoint-toronto:demo-backend";
const EVENT = "pinpoint-demo-auth";

interface DemoUser extends Profile {
  email: string;
}

interface DemoDb {
  users: Record<string, DemoUser>;
  session: string | null;
  pendingEmail: string | null;
  friendships: [string, string][];
  scores: Record<string, Record<string, RemoteDay>>;
  reports: { placeId?: string; message: string; page: string; at: string }[];
}

/** Demo friends. The first three are added when you first sign in; add Samir with his code. */
export const DEMO_FRIENDS = [
  { id: "demo-maya", display_name: "Maya", friend_code: "MAYA42", featured_badge: "streak-7", skill: 0.85, playRate: 0.95, autoAdd: true },
  { id: "demo-jordan", display_name: "Jordan", friend_code: "JORDN7", featured_badge: "bullseye", skill: 0.6, playRate: 0.8, autoAdd: true },
  { id: "demo-priya", display_name: "Priya", friend_code: "PRIYA3", featured_badge: "eats-pro", skill: 0.72, playRate: 0.9, autoAdd: true },
  { id: "demo-samir", display_name: "Samir", friend_code: "SAMTO1", featured_badge: null, skill: 0.5, playRate: 0.6, autoAdd: false },
];

function seed(): DemoDb {
  const db: DemoDb = { users: {}, session: null, pendingEmail: null, friendships: [], scores: {}, reports: [] };
  const today = dateKeyFor(new Date());
  for (const f of DEMO_FRIENDS) {
    db.users[f.id] = { id: f.id, email: `${f.id}@example.com`, display_name: f.display_name, friend_code: f.friend_code, featured_badge: f.featured_badge };
    db.scores[f.id] = {};
    for (let i = 0; i < 40; i++) {
      const day = addDays(today, -i);
      const rand = mulberry32(hashString(`${f.id}:${day}`));
      // Jordan hasn't played today yet; everyone else might have.
      if ((i === 0 && f.id === "demo-jordan") || rand() > f.playRate) continue;
      const results = Array.from({ length: 5 }, (_, r) => {
        const score = Math.max(0, Math.min(100, Math.round(f.skill * 100 + (rand() - 0.5) * 70)));
        return { placeId: `demo-${r}`, score, distanceM: Math.round((100 - score) * 40) };
      });
      db.scores[f.id][day] = { dateKey: day, total: results.reduce((s, x) => s + x.score, 0), results };
    }
  }
  return db;
}

function load(): DemoDb {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as DemoDb;
  } catch {
    /* fall through */
  }
  const db = seed();
  save(db);
  return db;
}

function save(db: DemoDb) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    /* ignore */
  }
}

const sessionOf = (db: DemoDb): Session | null =>
  db.session && db.users[db.session] ? { userId: db.session, email: db.users[db.session].email } : null;

const notify = () => window.dispatchEvent(new Event(EVENT));
const wait = (ms = 150) => new Promise((r) => setTimeout(r, ms));
const profileOf = (u: DemoUser): Profile => ({ id: u.id, display_name: u.display_name, friend_code: u.friend_code, featured_badge: u.featured_badge });

export function demoBackend(): Backend {
  return {
    mode: "demo",
    async getSession() {
      return sessionOf(load());
    },
    onAuthChange(cb) {
      const handler = () => cb(sessionOf(load()));
      window.addEventListener(EVENT, handler);
      return () => window.removeEventListener(EVENT, handler);
    },
    async sendMagicLink(email) {
      await wait();
      const clean = email.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)) return "That doesn't look like an email address.";
      const db = load();
      db.pendingEmail = clean;
      save(db);
      return null;
    },
    async completeDemoSignIn() {
      const db = load();
      const email = db.pendingEmail;
      if (!email) return;
      const id = `demo-user-${hashString(email).toString(36)}`;
      if (!db.users[id]) {
        const code = hashString(`code:${email}`).toString(36).toUpperCase().padStart(6, "X").slice(0, 6);
        db.users[id] = { id, email, display_name: email.split("@")[0].slice(0, 30), friend_code: code, featured_badge: null };
        db.scores[id] = {};
        for (const f of DEMO_FRIENDS.filter((x) => x.autoAdd)) db.friendships.push([id, f.id], [f.id, id]);
      }
      db.session = id;
      db.pendingEmail = null;
      save(db);
      notify();
    },
    async signOut() {
      const db = load();
      db.session = null;
      save(db);
      notify();
    },

    async getProfile() {
      const db = load();
      return db.session ? profileOf(db.users[db.session]) : null;
    },
    async updateProfile(patch) {
      const db = load();
      if (!db.session) return;
      Object.assign(db.users[db.session], patch);
      save(db);
    },

    async downloadDays() {
      const db = load();
      return db.session ? Object.values(db.scores[db.session] ?? {}) : [];
    },
    async uploadDays(days) {
      const db = load();
      if (!db.session) return;
      const mine = (db.scores[db.session] ??= {});
      for (const d of days) mine[d.dateKey] ??= d;
      save(db);
    },

    async friendIds() {
      const db = load();
      return db.friendships.filter(([a]) => a === db.session).map(([, b]) => b);
    },
    async profiles(ids) {
      const db = load();
      return ids.filter((id) => db.users[id]).map((id) => profileOf(db.users[id]));
    },
    async scores(ids, fromKey, toKey) {
      const db = load();
      return ids.flatMap((id) =>
        Object.values(db.scores[id] ?? {})
          .filter((d) => d.dateKey >= fromKey && d.dateKey <= toKey)
          .map((d) => ({ userId: id, dateKey: d.dateKey, total: d.total })),
      );
    },
    async addFriend(code) {
      await wait();
      const db = load();
      if (!db.session) return "Sign in first.";
      const other = Object.values(db.users).find((u) => u.friend_code === code.trim().toUpperCase());
      if (!other) return "No one has that friend code.";
      if (other.id === db.session) return "That's your own code!";
      if (!db.friendships.some(([a, b]) => a === db.session && b === other.id)) {
        db.friendships.push([db.session, other.id], [other.id, db.session]);
        save(db);
      }
      return null;
    },
    async removeFriend(id) {
      const db = load();
      db.friendships = db.friendships.filter(([a, b]) => !((a === db.session && b === id) || (a === id && b === db.session)));
      save(db);
    },

    async submitReport(r) {
      const db = load();
      db.reports.push({ ...r, at: new Date().toISOString() });
      save(db);
      return true;
    },
  };
}

/** Wipes the demo server (accounts, friends, scores) back to its seed. */
export function resetDemo() {
  window.localStorage.removeItem(KEY);
  notify();
}
