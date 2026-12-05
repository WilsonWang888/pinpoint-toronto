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

export interface Backend {
  mode: "supabase" | "demo";
  getSession(): Promise<Session | null>;
  onAuthChange(cb: (s: Session | null) => void): () => void;
  /** Sends a sign-in link. Returns an error message, or null on success. */
  sendMagicLink(email: string): Promise<string | null>;
  /** Demo only: pretend the emailed link was clicked. */
  completeDemoSignIn?(): Promise<void>;
  signOut(): Promise<void>;

  getProfile(): Promise<Profile | null>;
  updateProfile(patch: Partial<Pick<Profile, "display_name" | "featured_badge">>): Promise<void>;

  /** Your finished days on the server. */
  downloadDays(): Promise<RemoteDay[]>;
  /** Insert days not yet on the server (existing days are never overwritten). */
  uploadDays(days: RemoteDay[]): Promise<void>;

  friendIds(): Promise<string[]>;
  profiles(ids: string[]): Promise<Profile[]>;
  scores(ids: string[], fromKey: string, toKey: string): Promise<RemoteScore[]>;
  /** Returns an error message, or null on success. */
  addFriend(code: string): Promise<string | null>;
  removeFriend(id: string): Promise<void>;

  submitReport(r: { placeId?: string; message: string; page: string }): Promise<boolean>;
}
