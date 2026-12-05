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
});
