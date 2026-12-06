/** Rules shared by the sign-up form, both backends and the database (0003_usernames.sql). */

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
export const MIN_PASSWORD = 8;

/** "@Wilson " → "wilson" */
export const normalizeUsername = (s: string) => s.trim().replace(/^@/, "").toLowerCase();

/** What's wrong with a (normalized) username, or null if it's fine. */
export function usernameProblem(name: string): string | null {
  if (name.length < 3) return "Usernames need at least 3 characters.";
  if (name.length > 20) return "Usernames can be at most 20 characters.";
  if (!USERNAME_RE.test(name)) return "Use only letters, numbers and underscores.";
  return null;
}

export function passwordProblem(password: string): string | null {
  if (password.length < MIN_PASSWORD) return `Passwords need at least ${MIN_PASSWORD} characters.`;
  return null;
}

export const looksLikeEmail = (s: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s.trim());

/** Turns Supabase auth errors into friendlier text. */
export function friendlyAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return "Wrong email or password.";
  if (/email not confirmed/i.test(message)) return "Confirm your email first: open the link we sent you.";
  if (/already registered|already been registered/i.test(message))
    return "There's already an account with that email. Sign in, or reset your password.";
  if (/rate limit|too many/i.test(message)) return "Too many attempts. Wait a bit and try again.";
  if (/database error saving new user/i.test(message)) return "That username was just taken. Try another.";
  if (/provider is not enabled/i.test(message)) return "Google sign-in isn't set up yet.";
  if (/should be different/i.test(message)) return "Choose a password you haven't used here before.";
  return message;
}
