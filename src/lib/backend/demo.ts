import { addDays, dateKeyFor } from "../daily";
import { computeMetrics } from "../metrics";
import { hashString, mulberry32 } from "../random";
import type { AdminError, AdminReport, Backend, FunnelStep, LeaveRow, LoggedError, LoggedEvent, Profile, RecentEvent, RemoteDay, Session, ShareStats } from "./types";
import { looksLikeEmail, normalizeUsername, passwordProblem, usernameProblem } from "./validate";

/**
 * A pretend account server that lives in this browser's localStorage, used
 * until Supabase is set up. Sign-in "emails" a link you click on screen,
 * and a few demo friends with made-up scores make the leaderboards look real.
 * Passwords work too (stored as a hash in this browser; it's only a demo).
 * Every signed-in demo account can open the admin page.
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
  reports: { placeId?: string; message: string; page: string; at: string; userId?: string | null; resolved?: boolean }[];
  events?: (LoggedEvent & { at: string; userId: string | null })[];
  errors?: (LoggedError & { at: string; userId?: string | null; resolved?: boolean })[];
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
type DemoEvent = NonNullable<DemoDb["events"]>[number];
const recentEvents = (db: DemoDb, days: number) => {
  const from = addDays(dateKeyFor(new Date()), -days + 1);
  return (db.events ?? []).filter((e) => dateKeyFor(new Date(e.at)) >= from);
};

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
      db.reports.push({ ...r, at: new Date().toISOString(), userId: db.session, resolved: false });
      save(db);
      return true;
    },

    async deleteAccount() {
      await wait();
      const db = load();
      const id = db.session;
      if (!id) return "Sign in first.";
      delete db.users[id];
      delete db.scores[id];
      db.friendships = db.friendships.filter(([a, b]) => a !== id && b !== id);
      for (const r of db.reports) if (r.userId === id) r.userId = null;
      for (const e of db.events ?? []) if (e.userId === id) e.userId = null;
      db.session = null;
      save(db);
      notify();
      return null;
    },
    async exportAccount() {
      const db = load();
      const id = db.session;
      if (!id) return null;
      const u = db.users[id];
      const friendIds = db.friendships.filter(([a]) => a === id).map(([, b]) => b);
      return {
        email: u.email,
        profile: profileOf(u),
        friends: friendIds.filter((f) => db.users[f]).map((f) => ({ display_name: db.users[f].display_name, username: db.users[f].username ?? null })),
        scores: Object.values(db.scores[id] ?? {}).map((d) => ({ date_key: d.dateKey, puzzle_number: 0, total: d.total, results: d.results, created_at: "" })),
        reports: db.reports.filter((r) => r.userId === id).map((r) => ({ created_at: r.at, place_id: r.placeId ?? null, page: r.page, message: r.message })),
        events: (db.events ?? []).filter((e) => e.userId === id).map((e) => ({ created_at: e.at, client_at: e.client_at, name: e.name, props: e.props, path: e.path })),
      };
    },

    async logEvents(events) {
      const db = load();
      const at = new Date().toISOString();
      db.events = [...(db.events ?? []), ...events.map((e) => ({ ...e, at, userId: db.session }))].slice(-1000);
      save(db);
    },
    async logError(e) {
      const db = load();
      db.errors = [...(db.errors ?? []), { ...e, at: new Date().toISOString(), userId: db.session, resolved: false }].slice(-200);
      save(db);
    },
    async claimEvents(anonId) {
      const db = load();
      if (!db.session) return;
      for (const e of db.events ?? []) if (e.anon_id === anonId && !e.userId) e.userId = db.session;
      for (const e of db.errors ?? []) if (e.anon_id === anonId && !e.userId) e.userId = db.session;
      save(db);
    },
    async adminFunnel(days) {
      const ev = recentEvents(load(), days).filter((e) => e.props.archive !== true);
      const who = (e: DemoEvent) => `${e.userId ?? e.anon_id}|${dateKeyFor(new Date(e.at))}`;
      const set = (name: string) => new Set(ev.filter((e) => e.name === name).map(who));
      const maxRound = new Map<string, number>();
      for (const e of ev.filter((x) => x.name === "round_complete")) maxRound.set(who(e), Math.max(maxRound.get(who(e)) ?? 0, Number(e.props.round)));
      const steps: FunnelStep[] = [
        { step: 0, label: "Visited the site", players: set("page_view").size },
        { step: 1, label: "Opened the puzzle", players: set("puzzle_view").size },
      ];
      for (let g = 1; g <= 5; g++) steps.push({ step: 1 + g, label: `Finished round ${g}`, players: [...maxRound.values()].filter((r) => r >= g).length });
      steps.push({ step: 7, label: "Shared their result", players: set("share").size });
      return steps;
    },
    async adminLeaves(days) {
      const ev = recentEvents(load(), days).filter((e) => e.name === "puzzle_leave" && e.props.archive !== true);
      const byRound = new Map<number, DemoEvent[]>();
      for (const e of ev) byRound.set(Number(e.props.round), [...(byRound.get(Number(e.props.round)) ?? []), e]);
      return [...byRound.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([round, list]): LeaveRow => ({
          round,
          leaves: list.length,
          players: new Set(list.map((e) => e.userId ?? e.anon_id)).size,
          avg_seconds: Math.round(list.reduce((s, e) => s + Number(e.props.seconds_on_round ?? 0), 0) / list.length),
        }));
    },
    async adminShares(days) {
      const db = load();
      const ev = recentEvents(db, days);
      const shares = ev.filter((e) => (e.name === "share" || e.name === "invite_copy") && e.props.share_id);
      const sharerOf = new Map(shares.map((e) => [String(e.props.share_id), e]));
      const opens = new Map<string, DemoEvent>();
      for (const e of ev.filter((x) => x.name === "share_open")) {
        const sharer = sharerOf.get(String(e.props.share_id));
        if (sharer && sharer.anon_id !== e.anon_id && !opens.has(`${e.props.share_id}|${e.anon_id}`)) opens.set(`${e.props.share_id}|${e.anon_id}`, e);
      }
      const conv = (name: string) =>
        new Set(ev.filter((e) => e.name === name && e.props.via && opens.has(`${e.props.via}|${e.anon_id}`)).map((e) => `${e.props.via}|${e.anon_id}`)).size;
      const top = new Map<string, ShareStats["top"][number] & { ids: Set<string> }>();
      for (const s of shares) {
        const key = s.anon_id;
        const t = top.get(key) ?? { username: s.userId ? db.users[s.userId]?.username ?? null : null, sharer_anon: s.anon_id, shares: 0, opens: 0, new_visitors: 0, ids: new Set<string>() };
        t.shares++;
        t.ids.add(String(s.props.share_id));
        top.set(key, t);
      }
      for (const o of opens.values()) {
        const t = top.get(sharerOf.get(String(o.props.share_id))!.anon_id)!;
        t.opens++;
        if (o.props.first_visit) t.new_visitors++;
      }
      return {
        shares: shares.filter((e) => e.name === "share").length,
        invites: shares.filter((e) => e.name === "invite_copy").length,
        opens: opens.size,
        new_visitors: [...opens.values()].filter((o) => o.props.first_visit).length,
        played: conv("puzzle_start"),
        finished: conv("puzzle_complete"),
        signed_up: conv("sign_up"),
        top: [...top.values()].map((t) => ({ username: t.username, sharer_anon: t.sharer_anon, shares: t.shares, opens: t.opens, new_visitors: t.new_visitors })).sort((a, b) => b.opens - a.opens || b.shares - a.shares).slice(0, 20),
      };
    },
    async adminMetrics(days) {
      const db = load();
      return computeMetrics(
        (db.events ?? []).map((e) => ({ who: e.userId ?? e.anon_id, at: new Date(e.at), name: e.name, props: e.props })),
        days,
      );
    },
    async adminRecentEvents(limit) {
      const db = load();
      return (db.events ?? [])
        .slice(-limit)
        .reverse()
        .map((e): RecentEvent => ({
          created_at: e.at,
          client_at: e.client_at ?? null,
          user_id: e.userId,
          username: e.userId ? db.users[e.userId]?.username ?? null : null,
          anon_id: e.anon_id,
          name: e.name,
          props: e.props,
          path: e.path,
        }));
    },

    async isAdmin() {
      return !!load().session;
    },
    async adminOverview() {
      const db = load();
      const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
      const dayAgo = new Date(Date.now() - 864e5).toISOString();
      const today = dateKeyFor(new Date());
      return {
        accounts: Object.keys(db.users).length,
        accounts_7d: Object.keys(db.users).filter((u) => !u.startsWith("demo-") || u.startsWith("demo-user-")).length,
        scores_today: Object.values(db.scores).filter((days) => days[today]).length,
        open_reports: db.reports.filter((r) => !r.resolved).length,
        errors_24h: (db.errors ?? []).filter((e) => e.at >= dayAgo).length,
        visitors_7d: new Set((db.events ?? []).filter((e) => e.at >= weekAgo).map((e) => e.anon_id)).size,
      };
    },
    async adminEngagement(days) {
      const db = load();
      const from = addDays(dateKeyFor(new Date()), -days + 1);
      const groups = new Map<string, { d: string; event: string; n: number; ids: Set<string> }>();
      for (const e of db.events ?? []) {
        const d = dateKeyFor(new Date(e.at));
        if (d < from) continue;
        const g = groups.get(`${d}|${e.name}`) ?? { d, event: e.name, n: 0, ids: new Set<string>() };
        g.n++;
        g.ids.add(e.anon_id);
        groups.set(`${d}|${e.name}`, g);
      }
      return [...groups.values()]
        .map((g) => ({ d: g.d, event: g.event, n: g.n, visitors: g.ids.size }))
        .sort((a, b) => b.d.localeCompare(a.d) || a.event.localeCompare(b.event));
    },
    async adminReports() {
      return load()
        .reports.map((r, i): AdminReport => ({ id: i, created_at: r.at, place_id: r.placeId ?? null, page: r.page, message: r.message, resolved: !!r.resolved }))
        .sort((a, b) => Number(a.resolved) - Number(b.resolved) || b.created_at.localeCompare(a.created_at));
    },
    async setReportResolved(id, resolved) {
      const db = load();
      if (db.reports[id]) db.reports[id].resolved = resolved;
      save(db);
    },
    async adminErrors() {
      return (load().errors ?? [])
        .map((e, i): AdminError => ({ id: i, created_at: e.at, message: e.message, stack: e.stack, path: e.path, user_agent: e.user_agent, source: e.source, resolved: !!e.resolved }))
        .sort((a, b) => Number(a.resolved) - Number(b.resolved) || b.created_at.localeCompare(a.created_at));
    },
    async setErrorResolved(id, resolved) {
      const db = load();
      const e = db.errors?.[id];
      if (e) e.resolved = resolved;
      save(db);
    },
  };
}

/** Wipes the demo server (accounts, friends, scores) back to its seed. */
export function resetDemo() {
  window.localStorage.removeItem(KEY);
  notify();
}
