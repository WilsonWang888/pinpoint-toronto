/** What any account backend (Supabase, or the local demo) has to provide. */

export interface Session {
  userId: string;
  email: string;
}

export interface Profile {
  id: string;
  display_name: string;
  friend_code: string;
  featured_badge: string | null;
  /** Public handle, lowercase a-z 0-9 _, 3-20 characters. */
  username: string | null;
}

export type ProfilePatch = Partial<Pick<Profile, "display_name" | "featured_badge" | "username">>;

export interface SignUpResult {
  error: string | null;
  /** True when the account exists but the email address still has to be confirmed. */
  needsConfirm: boolean;
}

/** A finished day as stored on the server (no archive games). */
export interface RemoteDay {
  dateKey: string;
  total: number;
  results: { placeId: string; score: number; distanceM: number; lat?: number; lng?: number }[];
}

export interface RemoteScore {
  userId: string;
  dateKey: string;
  total: number;
}

export interface AccountExport {
  email: string;
  profile: Profile | null;
  friends: { display_name: string; username: string | null }[];
  scores: { date_key: string; puzzle_number: number; total: number; results: unknown; created_at: string }[];
  reports: { created_at: string; place_id: string | null; page: string | null; message: string }[];
  events: { created_at: string; client_at: string | null; name: string; props: unknown; path: string | null }[];
}

export interface AdminReport {
  id: number;
  created_at: string;
  place_id: string | null;
  page: string | null;
  message: string;
  resolved: boolean;
}

export interface AdminError {
  id: number;
  created_at: string;
  message: string;
  stack: string | null;
  path: string | null;
  user_agent: string | null;
  source: string | null;
  resolved: boolean;
}

export interface AdminOverview {
  accounts: number;
  accounts_7d: number;
  scores_today: number;
  open_reports: number;
  errors_24h: number;
  visitors_7d: number;
}

/** One row of admin_recent_events(). */
export interface RecentEvent {
  created_at: string;
  client_at: string | null;
  user_id: string | null;
  username: string | null;
  anon_id: string;
  name: string;
  props: Record<string, unknown>;
  path: string | null;
}

export interface FunnelStep {
  step: number;
  label: string;
  players: number;
}

export interface LeaveRow {
  round: number;
  leaves: number;
  players: number;
  avg_seconds: number | null;
}

export interface ShareStats {
  shares: number;
  invites: number;
  opens: number;
  new_visitors: number;
  played: number;
  finished: number;
  signed_up: number;
  top: { username: string | null; sharer_anon: string; shares: number; opens: number; new_visitors: number }[];
}

/** admin_metrics(): the /admin Metrics tab (see supabase/migrations/0006_admin_metrics.sql). */
export interface MetricsTotals {
  visitors: number;
  players: number;
  new_players: number;
  plays: number;
  completions: number;
  /** % of daily puzzles started that were finished (null with no plays). */
  completion_rate: number | null;
  avg_score: number | null;
  sign_ups: number;
  shares: number;
  share_opens: number;
}

export interface MetricsDay {
  d: string;
  visitors: number;
  players: number;
  completions: number;
  avg_score: number | null;
  sign_ups: number;
  shares: number;
  share_opens: number;
}

export interface ReturnRate {
  /** Player-days in the cohort. */
  players: number;
  returned: number;
  rate: number | null;
}

export interface PlaceDifficulty {
  place: string;
  category: string | null;
  rounds: number;
  avg_score: number;
  median_m: number | null;
  avg_m: number | null;
}

export interface AdminMetrics {
  days: number;
  from: string;
  to: string;
  totals: MetricsTotals;
  daily: MetricsDay[];
  returns: { next_day: ReturnRate; next_week: ReturnRate };
  /** Hardest (lowest average score) first. */
  places: PlaceDifficulty[];
}

/** One row of admin_engagement(): events per day and name. */
export interface EngagementRow {
  d: string;
  event: string;
  n: number;
  visitors: number;
}

export interface LoggedEvent {
  anon_id: string;
  /** When it happened in the browser (ISO). The server also records when it arrived. */
  client_at: string;
  name: string;
  props: Record<string, string | number | boolean | null>;
  path: string;
}

export interface LoggedError {
  anon_id: string;
  client_at: string;
  message: string;
  stack: string | null;
  path: string;
  user_agent: string;
  source: string;
}

export interface Backend {
  mode: "supabase" | "demo";
  getSession(): Promise<Session | null>;
  onAuthChange(cb: (s: Session | null) => void): () => void;
  /** Sends a sign-in link. Returns an error message, or null on success. */
  sendMagicLink(email: string): Promise<string | null>;
  /** Demo only: pretend the emailed link was clicked. */
  completeDemoSignIn?(): Promise<void>;
  signUpWithPassword(email: string, password: string, username: string): Promise<SignUpResult>;
  /** Returns an error message, or null on success. */
  signInWithPassword(email: string, password: string): Promise<string | null>;
  /** Emails a link to /reset-password. Returns an error message, or null. */
  sendPasswordReset(email: string): Promise<string | null>;
  /** Demo only: pretend the emailed reset link was clicked (signs in for the reset). */
  completeDemoReset?(): Promise<void>;
  /** Sets a new password for the signed-in user. Returns an error message, or null. */
  updatePassword(password: string): Promise<string | null>;
  /** Redirects to Google. Returns an error message if it couldn't start. */
  signInWithGoogle(): Promise<string | null>;
  usernameAvailable(name: string): Promise<boolean>;
  signOut(): Promise<void>;

  getProfile(): Promise<Profile | null>;
  /** Returns an error message (e.g. username taken), or null on success. */
  updateProfile(patch: ProfilePatch): Promise<string | null>;

  /** Your finished days on the server. */
  downloadDays(): Promise<RemoteDay[]>;
  /** Insert days not yet on the server (existing days are never overwritten). */
  uploadDays(days: RemoteDay[]): Promise<void>;

  friendIds(): Promise<string[]>;
  profiles(ids: string[]): Promise<Profile[]>;
  scores(ids: string[], fromKey: string, toKey: string): Promise<RemoteScore[]>;
  /** Friend code or @username. Returns an error message, or null on success. */
  addFriend(code: string): Promise<string | null>;
  removeFriend(id: string): Promise<void>;

  submitReport(r: { placeId?: string; message: string; page: string }): Promise<boolean>;

  /** Permanently deletes the signed-in account and its server data. Returns an error message, or null. */
  deleteAccount(): Promise<string | null>;
  /** Everything the server holds about the signed-in player. */
  exportAccount(): Promise<AccountExport | null>;

  /** Fire-and-forget; works signed out too. */
  logEvents(events: LoggedEvent[]): Promise<void>;
  logError(e: LoggedError): Promise<void>;
  /** After sign-in: link this browser's earlier anonymous events to the account. */
  claimEvents(anonId: string): Promise<void>;

  isAdmin(): Promise<boolean>;
  adminOverview(): Promise<AdminOverview | null>;
  adminEngagement(days: number): Promise<EngagementRow[]>;
  adminRecentEvents(limit: number): Promise<RecentEvent[]>;
  /** Daily-puzzle drop-off: visited → opened → rounds 1-5 → shared (player-days). */
  adminFunnel(days: number): Promise<FunnelStep[]>;
  /** Mid-puzzle exits by round. */
  adminLeaves(days: number): Promise<LeaveRow[]>;
  /** Share and invite links: opens and what those visitors did. */
  adminShares(days: number): Promise<ShareStats | null>;
  /** Headline numbers, daily series, return rates and per-place difficulty for the last `days` days. */
  adminMetrics(days: number): Promise<AdminMetrics | null>;
  adminReports(): Promise<AdminReport[]>;
  setReportResolved(id: number, resolved: boolean): Promise<void>;
  adminErrors(): Promise<AdminError[]>;
  setErrorResolved(id: number, resolved: boolean): Promise<void>;
}
