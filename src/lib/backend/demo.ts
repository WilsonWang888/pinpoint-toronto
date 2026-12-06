import { addDays, dateKeyFor } from "../daily";
import { hashString, mulberry32 } from "../random";
import type { Backend, Profile, RemoteDay, Session } from "./types";
import { looksLikeEmail, normalizeUsername, passwordProblem, usernameProblem } from "./validate";

/**
 * A pretend account server that lives in this browser's localStorage, used
 * until Supabase is set up. Sign-in "emails" a link you click on screen,
 * and a few demo friends with made-up scores make the leaderboards look real.
 * Passwords work too (stored as a hash in this browser; it's only a demo).
 */

const KEY = "pinpoint-toronto:demo-backend";
const EVENT = "pinpoint-demo-auth";

interface DemoUser extends Profile {
  email: string;
  passwordHash?: string;
}

interface DemoDb {
  users: Record<string, DemoUser>;
  session: string | null;
  pendingEmail: string | null;
  pendingReset?: string | null;
  friendships: [string, string][];
  scores: Record<string, Record<string, RemoteDay>>;
  reports: { placeId?: string; message: string; page: string; at: string }[];
}

/** Demo friends. The first three are added when you first sign in; add Samir with his code. */
export const DEMO_FRIENDS = [
  { id: "demo-maya", display_name: "Maya", username: "maya", friend_code: "MAYA42", featured_badge: "streak-7", skill: 0.85, playRate: 0.95, autoAdd: true },
  { id: "demo-jordan", display_name: "Jordan", username: "jordan", friend_code: "JORDN7", featured_badge: "bullseye", skill: 0.6, playRate: 0.8, autoAdd: true },
  { id: "demo-priya", display_name: "Priya", username: "priya", friend_code: "PRIYA3", featured_badge: "eats-pro", skill: 0.72, playRate: 0.9, autoAdd: true },
  { id: "demo-samir", display_name: "Samir", username: "samir", friend_code: "SAMTO1", featured_badge: null, skill: 0.5, playRate: 0.6, autoAdd: false },
];

function seed(): DemoDb {
  const db: DemoDb = { users: {}, session: null, pendingEmail: null, friendships: [], scores: {}, reports: [] };
  const today = dateKeyFor(new Date());
  for (const f of DEMO_FRIENDS) {
    db.users[f.id] = { id: f.id, email: `${f.id}@example.com`, display_name: f.display_name, username: f.username, friend_code: f.friend_code, featured_badge: f.featured_badge };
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
    if (raw) {
      const db = JSON.parse(raw) as DemoDb;
      // Demo data saved before usernames existed.
      for (const u of Object.values(db.users)) u.username ??= freeUsername(db, u.display_name || u.email.split("@")[0]);
      return db;
    }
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
const profileOf = (u: DemoUser): Profile => ({
  id: u.id,
  display_name: u.display_name,
  friend_code: u.friend_code,
  featured_badge: u.featured_badge,
  username: u.username ?? null,
});
const pwHash = (email: string, password: string) => hashString(`pw:${email}:${password}`).toString(36);
const userByEmail = (db: DemoDb, email: string) => Object.values(db.users).find((u) => u.email === email.trim().toLowerCase());
const usernameTaken = (db: DemoDb, name: string) => Object.values(db.users).some((u) => u.username === name);

/** Same idea as suggest_username() in 0003_usernames.sql. */
function freeUsername(db: DemoDb, seed: string): string {
  let base = seed.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 14);
  if (base.length < 3) base = "player";
  let name = base;
  for (let i = 2; usernameTaken(db, name); i++) name = `${base}${i}`;
  return name;
}

/** Creates an account (with the three auto-added demo friends) and returns its id. */
function createUser(db: DemoDb, email: string, extra: Partial<DemoUser> = {}): string {
  const id = `demo-user-${hashString(email).toString(36)}`;
  if (db.users[id]) return id;
  const code = hashString(`code:${email}`).toString(36).toUpperCase().padStart(6, "X").slice(0, 6);
  const username = extra.username ?? freeUsername(db, email.split("@")[0]);
  db.users[id] = { id, email, display_name: username, username, friend_code: code, featured_badge: null, ...extra };
  db.scores[id] = {};
  for (const f of DEMO_FRIENDS.filter((x) => x.autoAdd)) db.friendships.push([id, f.id], [f.id, id]);
  return id;
}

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
      if (!looksLikeEmail(clean)) return "That doesn't look like an email address.";
      const db = load();
      db.pendingEmail = clean;
      save(db);
      return null;
    },
    async completeDemoSignIn() {
      const db = load();
      const email = db.pendingEmail;
      if (!email) return;
      db.session = createUser(db, email);
      db.pendingEmail = null;
      save(db);
      notify();
    },
    async signUpWithPassword(email, password, username) {
      await wait();
      const clean = email.trim().toLowerCase();
      const name = normalizeUsername(username);
      if (!looksLikeEmail(clean)) return { error: "That doesn't look like an email address.", needsConfirm: false };
      const problem = usernameProblem(name) ?? passwordProblem(password);
      if (problem) return { error: problem, needsConfirm: false };
      const db = load();
      if (userByEmail(db, clean))
        return { error: "There's already an account with that email. Sign in, or reset your password.", needsConfirm: false };
      if (usernameTaken(db, name)) return { error: "That username is taken.", needsConfirm: false };
      db.session = createUser(db, clean, { username: name, display_name: name, passwordHash: pwHash(clean, password) });
      save(db);
      notify();
      return { error: null, needsConfirm: false };
    },
    async signInWithPassword(email, password) {
      await wait();
      const db = load();
      const u = userByEmail(db, email);
      if (!u || u.passwordHash !== pwHash(u.email, password)) return "Wrong email or password.";
      db.session = u.id;
      save(db);
      notify();
      return null;
    },
    async sendPasswordReset(email) {
      await wait();
      if (!looksLikeEmail(email)) return "That doesn't look like an email address.";
      const db = load();
      db.pendingReset = email.trim().toLowerCase();
      save(db);
      return null;
    },
    async completeDemoReset() {
      const db = load();
      const u = db.pendingReset ? userByEmail(db, db.pendingReset) : undefined;
      db.pendingReset = null;
      if (u) db.session = u.id;
      save(db);
      notify();
    },
    async updatePassword(password) {
      await wait();
      const problem = passwordProblem(password);
      if (problem) return problem;
      const db = load();
      if (!db.session) return "This reset link has expired. Ask for a new one.";
      const u = db.users[db.session];
      u.passwordHash = pwHash(u.email, password);
      save(db);
      return null;
    },
    async signInWithGoogle() {
      await wait();
      const db = load();
      db.session = createUser(db, "you@gmail.example", { display_name: "Demo" });
      save(db);
      notify();
      return null;
    },
    async usernameAvailable(name) {
      const n = normalizeUsername(name);
      return !usernameProblem(n) && !usernameTaken(load(), n);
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
      if (!db.session) return "Sign in first.";
      if (patch.username !== undefined) {
        const name = normalizeUsername(patch.username ?? "");
        const problem = usernameProblem(name);
        if (problem) return problem;
        if (name !== db.users[db.session].username && usernameTaken(db, name)) return "That username is taken.";
        patch = { ...patch, username: name };
      }
      Object.assign(db.users[db.session], patch);
      save(db);
      return null;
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
      const q = code.trim();
      const other =
        (!q.startsWith("@") && Object.values(db.users).find((u) => u.friend_code === q.toUpperCase())) ||
        Object.values(db.users).find((u) => u.username === normalizeUsername(q));
      if (!other) return "No one has that friend code or username.";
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
