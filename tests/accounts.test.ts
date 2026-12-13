import { beforeAll, describe, expect, it } from "vitest";

// Minimal browser shims (vitest runs in node).
beforeAll(() => {
  const store = new Map<string, string>();
  const target = new EventTarget();
  Object.assign(globalThis, {
    window: Object.assign(globalThis, {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k),
      },
      addEventListener: target.addEventListener.bind(target),
      removeEventListener: target.removeEventListener.bind(target),
      dispatchEvent: target.dispatchEvent.bind(target),
    }),
  });
});

describe("demo accounts", () => {
  it("signs in with a demo magic link, saves streaks and shows friends", async () => {
    const { getBackend, sendMagicLink, completeDemoSignIn, syncHistory, leaderboard, addFriend, syncDay } = await import(
      "@/lib/backend"
    );
    const { dateKeyFor, addDays } = await import("@/lib/daily");
    const { loadState, saveState, currentStreak } = await import("@/lib/storage");
    const b = getBackend()!;
    expect(b.mode).toBe("demo");
    expect(await b.getSession()).toBeNull();

    // Two days already played in this browser before signing in.
    const today = dateKeyFor(new Date());
    const day = (dateKey: string, total: number) => ({
      dateKey,
      total,
      completed: true,
      results: [{ placeId: "cn-tower", score: total, distanceM: 10, guess: { lat: 43.64, lng: -79.38 } }],
    });
    saveState({ days: { [addDays(today, -1)]: day(addDays(today, -1), 300), [today]: day(today, 350) } });

    expect(await sendMagicLink("not-an-email")).toMatch(/email/);
    expect(await sendMagicLink("wilson@example.com")).toBeNull();
    await completeDemoSignIn();
    const s = await b.getSession();
    expect(s?.email).toBe("wilson@example.com");

    // History goes up to the account...
    const r = await syncHistory();
    expect(r.uploaded).toBe(2);
    expect((await b.downloadDays()).map((d) => d.dateKey).sort()).toEqual([addDays(today, -1), today]);

    // ...and comes back on a "new device".
    saveState({ days: {} });
    const r2 = await syncHistory();
    expect(r2.downloaded).toBe(2);
    expect(currentStreak(loadState(), today)).toBe(2);

    // Demo friends are on the leaderboard; Samir can be added by code.
    let rows = await leaderboard(today);
    expect(rows.find((x) => x.isMe)?.today).toBe(350);
    expect(rows.find((x) => x.isMe)?.streak).toBe(2);
    expect(rows.map((x) => x.name)).toEqual(expect.arrayContaining(["Maya", "Jordan", "Priya"]));
    expect(rows.find((x) => x.name === "Jordan")?.today).toBeNull();
    expect(await addFriend("SAMTO1")).toBeNull();
    expect(await addFriend("NOPE00")).toMatch(/No one/);
    rows = await leaderboard(today);
    expect(rows.some((x) => x.name === "Samir")).toBe(true);

    // Archive games never reach the leaderboard.
    await syncDay({ ...day(addDays(today, -5), 500), archived: true });
    expect((await b.downloadDays()).some((d) => d.dateKey === addDays(today, -5))).toBe(false);
  });

  it("creates password accounts with usernames, resets passwords and adds friends by username", async () => {
    const b = await import("@/lib/backend");
    const { leaderboard } = b;
    const { dateKeyFor } = await import("@/lib/daily");
    const backend = b.getBackend()!;
    await b.signOut();

    // Validation and taken usernames/emails.
    expect((await b.signUpWithPassword("ana@example.com", "short", "ana")).error).toMatch(/8 characters/);
    expect((await b.signUpWithPassword("ana@example.com", "longenough", "a!")).error).toMatch(/3 characters|letters/);
    expect((await b.signUpWithPassword("ana@example.com", "longenough", "Maya")).error).toMatch(/taken/);
    expect((await b.signUpWithPassword("wilson@example.com", "longenough", "wilson2")).error).toMatch(/already an account/);
    expect(await b.usernameAvailable("maya")).toBe(false);
    expect(await b.usernameAvailable("@Ana_TO")).toBe(true);

    // Sign up: signed in straight away in the demo, username normalized.
    expect(await b.signUpWithPassword("Ana@Example.com", "longenough", "@Ana_TO")).toEqual({ error: null, needsConfirm: false });
    expect((await backend.getSession())?.email).toBe("ana@example.com");
    const me = await b.getProfile();
    expect(me?.username).toBe("ana_to");
    expect(me?.display_name).toBe("ana_to");

    // Sign out and back in with the password.
    await b.signOut();
    expect(await b.signInWithPassword("ana@example.com", "wrong-password")).toMatch(/Wrong email or password/);
    expect(await b.signInWithPassword("ANA@example.com ", "longenough")).toBeNull();

    // Forgot password: the reset link signs you in, then you pick a new one.
    await b.signOut();
    expect(await b.sendPasswordReset("ana@example.com")).toBeNull();
    await b.completeDemoReset();
    expect((await backend.getSession())?.email).toBe("ana@example.com");
    expect(await b.updatePassword("1234")).toMatch(/8 characters/);
    expect(await b.updatePassword("a-new-password")).toBeNull();
    await b.signOut();
    expect(await b.signInWithPassword("ana@example.com", "longenough")).toMatch(/Wrong/);
    expect(await b.signInWithPassword("ana@example.com", "a-new-password")).toBeNull();

    // Usernames can change, but not to someone else's.
    expect(await b.updateProfile({ username: "priya" })).toMatch(/taken/);
    expect(await b.updateProfile({ username: "AnaB" })).toBeNull();
    expect((await b.getProfile())?.username).toBe("anab");

    // Add friends by @username (or code); usernames show on the leaderboard.
    expect(await b.addFriend("@nobody_here")).toMatch(/No one/);
    expect(await b.addFriend("@Samir")).toBeNull();
    const rows = await leaderboard(dateKeyFor(new Date()));
    expect(rows.find((r) => r.name === "Samir")?.username).toBe("samir");
    expect(rows.find((r) => r.isMe)?.username).toBe("anab");

    // Magic-link users get a username made from their email.
    await b.signOut();
    await b.sendMagicLink("new.person+toronto@example.com");
    await b.completeDemoSignIn();
    expect((await b.getProfile())?.username).toBe("newpersontoron");
  });

  it("exports and deletes accounts, logs events and errors, and shows them to admins", async () => {
    const b = await import("@/lib/backend");
    const backend = b.getBackend()!;
    await b.signOut();
    expect(await b.isAdmin()).toBe(false);

    expect((await b.signUpWithPassword("del@example.com", "longenough", "deleteme")).error).toBeNull();
    await b.addFriend("@maya");
    await b.submitReport({ placeId: "cn-tower", message: "Pin is off", page: "/play" });
    const at = new Date().toISOString();
    await backend.logEvents([{ anon_id: "test-anon-1", client_at: at, name: "puzzle_start", props: { date: "2026-12-06" }, path: "/play" }]);
    await backend.logError({ anon_id: "test-anon-1", client_at: at, message: "TypeError: boom", stack: null, path: "/play", user_agent: "test", source: "window" });

    // Export has the profile, friends, reports and events.
    const data = await b.exportAccount();
    expect(data?.email).toBe("del@example.com");
    expect(data?.profile?.username).toBe("deleteme");
    expect(data?.friends.map((f) => f.username)).toContain("maya");
    expect(data?.reports[0].message).toBe("Pin is off");
    expect(data?.events[0].name).toBe("puzzle_start");

    // Admin views (every signed-in demo account is an admin).
    expect(await b.isAdmin()).toBe(true);
    const reports = await backend.adminReports();
    const mine = reports.find((r) => r.message === "Pin is off")!;
    expect(mine.resolved).toBe(false);
    await backend.setReportResolved(mine.id, true);
    expect((await backend.adminReports()).find((r) => r.id === mine.id)?.resolved).toBe(true);
    expect((await backend.adminErrors())[0].message).toBe("TypeError: boom");
    const eng = await backend.adminEngagement(7);
    expect(eng.find((r) => r.event === "puzzle_start")).toMatchObject({ n: 1, visitors: 1 });
    expect((await backend.adminOverview())?.errors_24h).toBe(1);

    // Delete: signed out, can't sign back in, username is free again.
    expect(await b.deleteAccount()).toBeNull();
    expect(await backend.getSession()).toBeNull();
    expect(await b.signInWithPassword("del@example.com", "longenough")).toMatch(/Wrong/);
    expect(await b.usernameAvailable("deleteme")).toBe(true);
    expect((await backend.adminReports()).some((r) => r.message === "Pin is off")).toBe(true); // kept, unlinked
  });

  it("links events to accounts, and reports drop-off and share-link opens", async () => {
    const b = await import("@/lib/backend");
    const backend = b.getBackend()!;
    await b.signOut();
    const at = new Date().toISOString();
    const ev = (anon: string, name: string, props: Record<string, string | number | boolean | null> = {}) =>
      ({ anon_id: anon, client_at: at, name, props, path: "/play" });

    // A guest (sharer) plays three rounds, leaves on round 4, and shares a link.
    await backend.logEvents([
      ev("sharer-anon-1", "page_view"),
      ev("sharer-anon-1", "puzzle_view", { round: 1 }),
      ev("sharer-anon-1", "round_complete", { round: 1 }),
      ev("sharer-anon-1", "round_complete", { round: 2 }),
      ev("sharer-anon-1", "round_complete", { round: 3 }),
      ev("sharer-anon-1", "puzzle_leave", { round: 4, seconds_on_round: 30 }),
      ev("sharer-anon-1", "share", { share_id: "abc123xyz" }),
      ev("sharer-anon-1", "share_open", { share_id: "abc123xyz", first_visit: false }), // own click: ignored
    ]);
    // A newcomer opens the link, plays all five rounds and signs up.
    await backend.logEvents([
      ev("friend-anon-1", "share_open", { share_id: "abc123xyz", first_visit: true }),
      ev("friend-anon-1", "page_view"),
      ev("friend-anon-1", "puzzle_view", { round: 1 }),
      ev("friend-anon-1", "puzzle_start", { via: "abc123xyz" }),
      ...[1, 2, 3, 4, 5].map((r) => ev("friend-anon-1", "round_complete", { round: r })),
      ev("friend-anon-1", "puzzle_complete", { via: "abc123xyz" }),
      ev("friend-anon-1", "sign_up", { via: "abc123xyz" }),
    ]);

    // Signing in links that browser's earlier events to the account.
    expect((await b.signUpWithPassword("friend@example.com", "longenough", "newfriend")).error).toBeNull();
    await backend.claimEvents("friend-anon-1");
    const recent = await backend.adminRecentEvents(100);
    expect(recent.filter((e) => e.anon_id === "friend-anon-1").every((e) => e.username === "newfriend")).toBe(true);
    expect(recent.every((e) => typeof e.client_at === "string")).toBe(true);
    expect(recent.find((e) => e.anon_id === "sharer-anon-1")?.user_id).toBeNull();

    const funnel = Object.fromEntries((await backend.adminFunnel(1)).map((s) => [s.label, s.players]));
    expect(funnel["Opened the puzzle"]).toBe(2);
    expect(funnel["Finished round 3"]).toBe(2);
    expect(funnel["Finished round 4"]).toBe(1);
    expect(funnel["Finished round 5"]).toBe(1);

    expect(await backend.adminLeaves(1)).toEqual([{ round: 4, leaves: 1, players: 1, avg_seconds: 30 }]);

    const metrics = (await backend.adminMetrics(7))!;
    expect(metrics.daily).toHaveLength(7);
    expect(metrics.totals.players).toBeGreaterThanOrEqual(0);
    const shares = (await backend.adminShares(1))!;
    expect(shares).toMatchObject({ shares: 1, opens: 1, new_visitors: 1, played: 1, finished: 1, signed_up: 1 });
    expect(shares.top[0]).toMatchObject({ sharer_anon: "sharer-anon-1", shares: 1, opens: 1, new_visitors: 1 });
  });
});
