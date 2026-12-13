"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { backendConfigured, backendMode, getBackend, isAdmin, useSession } from "@/lib/backend";
import type { AdminError, AdminMetrics, AdminOverview, AdminReport, EngagementRow, FunnelStep, LeaveRow, RecentEvent, ReturnRate, ShareStats } from "@/lib/backend/types";
import { CATEGORY_LABELS } from "@/lib/config";
import type { Category } from "@/lib/types";
import { placeById } from "@/data/places";

type Tab = "metrics" | "overview" | "drop-off" | "sharing" | "events" | "reports" | "errors";
const TABS: [Tab, string][] = [
  ["metrics", "Metrics"],
  ["overview", "Overview"],
  ["drop-off", "Drop-off"],
  ["sharing", "Share links"],
  ["events", "Events"],
  ["reports", "Reports"],
  ["errors", "Errors"],
];

/** /admin: engagement numbers, problem reports and client errors. Admins only (profiles.is_admin). */
export default function Admin() {
  const session = useSession();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>("metrics");

  useEffect(() => {
    if (!session) return;
    isAdmin().then(setAllowed);
  }, [session]);

  let body: React.ReactNode;
  if (!backendConfigured) body = <p className="muted">Accounts are turned off on this copy of the game.</p>;
  else if (session === undefined || (session && allowed === null)) body = <p className="muted">Loading…</p>;
  else if (!session)
    body = (
      <>
        <p>Sign in with an admin account to see this page.</p>
        <Link href="/friends" className="btn">Sign in</Link>
      </>
    );
  else if (!allowed) body = <p>This page is for site admins.</p>;
  else
    body = (
      <>
        {backendMode === "demo" && <p className="demo-banner">Demo mode: every signed-in demo account is an admin, and the data is from this browser.</p>}
        <div className="chips" role="tablist" aria-label="Admin sections">
          {TABS.map(([t, label]) => (
            <button key={t} role="tab" aria-selected={tab === t} className={`chip ${tab === t ? "chip--on" : ""}`} onClick={() => setTab(t)}>
              {label}
            </button>
          ))}
        </div>
        {tab === "metrics" && <Metrics />}
        {tab === "overview" && <Overview />}
        {tab === "drop-off" && <DropOff />}
        {tab === "sharing" && <Sharing />}
        {tab === "events" && <Events />}
        {tab === "reports" && <Reports />}
        {tab === "errors" && <Errors />}
      </>
    );

  return (
    <section className="panel panel--wide admin">
      <h1 className="page-title">Admin</h1>
      {body}
    </section>
  );
}

const fmtTime = (iso: string) =>
  iso ? new Date(iso).toLocaleString("en-CA", { timeZone: "America/Toronto", dateStyle: "medium", timeStyle: "short" }) : "";
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");

const fmtNum = (n: number | null | undefined, suffix = "") => (n === null || n === undefined ? "–" : `${n.toLocaleString("en-CA")}${suffix}`);
const fmtDist = (m: number | null) => (m === null ? "–" : m < 1000 ? `${m} m` : `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`);
const fmtDay = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" });
const returnSub = (r: ReturnRate) => (r.players ? `${r.returned} of ${r.players}` : "not enough data yet");

/** Headline numbers, a daily table, return rates and per-place difficulty (admin_metrics). */
function Metrics() {
  const [days, setDays] = useState(7);
  const [loaded, setLoaded] = useState<{ days: number; m: AdminMetrics | null } | null>(null);
  const [easiestFirst, setEasiestFirst] = useState(false);
  const [showAllPlaces, setShowAllPlaces] = useState(false);

  useEffect(() => {
    let live = true;
    getBackend()
      ?.adminMetrics(days)
      .then((m) => live && setLoaded({ days, m }));
    return () => {
      live = false;
    };
  }, [days]);
  // undefined while the selected period loads
  const m = loaded && loaded.days === days ? loaded.m : undefined;

  const t = m?.totals;
  const maxPlayers = Math.max(1, ...(m?.daily ?? []).map((d) => d.players));
  const places = m ? (easiestFirst ? [...m.places].reverse() : m.places) : [];
  const shownPlaces = showAllPlaces ? places : places.slice(0, 15);

  return (
    <>
      <div className="row-between">
        <h2 className="section-title">
          {m ? `${fmtDay(m.from)} – ${fmtDay(m.to)}` : "Metrics"}
        </h2>
        <label className="muted">
          <span className="sr-only">Period</span>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
          </select>
        </label>
      </div>

      {m === undefined ? (
        <p className="muted">Loading…</p>
      ) : m === null || !t ? (
        <p className="muted">Couldn&apos;t load metrics. If this is the live site, run supabase/migrations/0006_admin_metrics.sql in Supabase (see docs/SUPABASE.md).</p>
      ) : (
        <>
          <div className="stat-grid admin-stats">
            <MetricStat label="Players" value={fmtNum(t.players)} sub={`${fmtNum(t.new_players)} new · ${fmtNum(t.visitors)} visitors`} />
            <MetricStat label="Daily puzzles played" value={fmtNum(t.plays)} sub={`${fmtNum(t.completions)} finished`} />
            <MetricStat label="Completion rate" value={fmtNum(t.completion_rate, "%")} />
            <MetricStat label="Average score" value={fmtNum(t.avg_score)} sub="out of 500" />
            <MetricStat label="New sign-ups" value={fmtNum(t.sign_ups)} />
            <MetricStat label="Shares" value={fmtNum(t.shares)} sub={`${fmtNum(t.share_opens)} link opens`} />
            <MetricStat label="Back next day" value={fmtNum(m.returns.next_day.rate, "%")} sub={returnSub(m.returns.next_day)} />
            <MetricStat label="Back within a week" value={fmtNum(m.returns.next_week.rate, "%")} sub={returnSub(m.returns.next_week)} />
          </div>
          <p className="muted">
            Players are accounts, or browsers for signed-out players; browsers on the same network and device count
            once a day, and your own admin browsers are left out. &ldquo;Back next day&rdquo; is the share of players who started a
            puzzle on the following day, counting the {m.days} days before today; &ldquo;back within a week&rdquo; counts the {m.days}{" "}
            days ending a week ago, so everyone had a full week to return.
          </p>

          <h2 className="section-title">By day</h2>
          <div className="table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Day</th>
                  <th scope="col">Players</th>
                  <th scope="col">Finished</th>
                  <th scope="col">Avg score</th>
                  <th scope="col">Visitors</th>
                  <th scope="col">Sign-ups</th>
                  <th scope="col">Shares</th>
                  <th scope="col">Link opens</th>
                </tr>
              </thead>
              <tbody>
                {[...m.daily].reverse().map((d) => (
                  <tr key={d.d}>
                    <th scope="row">{fmtDay(d.d)}</th>
                    <td>
                      <span className="bar" style={{ width: `${(d.players / maxPlayers) * 60}px` }} aria-hidden />
                      {d.players}
                    </td>
                    <td>{d.completions}</td>
                    <td>{fmtNum(d.avg_score)}</td>
                    <td>{d.visitors}</td>
                    <td>{d.sign_ups}</td>
                    <td>{d.shares}</td>
                    <td>{d.share_opens}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="row-between">
            <h2 className="section-title">Place difficulty</h2>
            {m.places.length > 1 && (
              <button className="btn btn--ghost btn--small" onClick={() => setEasiestFirst((v) => !v)}>
                {easiestFirst ? "Show hardest first" : "Show easiest first"}
              </button>
            )}
          </div>
          {m.places.length === 0 ? (
            <p className="muted">No daily rounds played in this period yet.</p>
          ) : (
            <>
              <div className="table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">Place</th>
                      <th scope="col">Category</th>
                      <th scope="col">Rounds</th>
                      <th scope="col">Avg score</th>
                      <th scope="col" title="Half of guesses were closer than this">Median miss</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shownPlaces.map((p) => (
                      <tr key={p.place}>
                        <th scope="row">{placeById(p.place)?.name ?? p.place}</th>
                        <td>{p.category ? CATEGORY_LABELS[p.category as Category] ?? p.category : "–"}</td>
                        <td>{p.rounds}</td>
                        <td>{p.avg_score}</td>
                        <td>{fmtDist(p.median_m)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {places.length > 15 && (
                <button className="btn btn--quiet btn--small" onClick={() => setShowAllPlaces((v) => !v)}>
                  {showAllPlaces ? "Show fewer" : `Show all ${places.length} places`}
                </button>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}

function MetricStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="stat">
      <b>{value}</b>
      <span>{label}</span>
      {sub && <small className="muted">{sub}</small>}
    </div>
  );
}

function Overview() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [rows, setRows] = useState<EngagementRow[] | null>(null);
  const [days, setDays] = useState(14);

  useEffect(() => {
    const b = getBackend();
    if (!b) return;
    b.adminOverview().then(setOverview);
    b.adminEngagement(days).then(setRows);
  }, [days]);

  // Pivot rows into one line per day.
  const byDay = new Map<string, Record<string, EngagementRow>>();
  for (const r of rows ?? []) byDay.set(r.d, { ...byDay.get(r.d), [r.event]: r });
  const totals = new Map<string, number>();
  for (const r of rows ?? []) totals.set(r.event, (totals.get(r.event) ?? 0) + r.n);
  const get = (d: Record<string, EngagementRow>, e: string, k: "n" | "visitors" = "n") => d[e]?.[k] ?? 0;
  const maxVisitors = Math.max(1, ...[...byDay.values()].map((d) => get(d, "page_view", "visitors")));

  return (
    <>
      {overview && (
        <div className="stat-grid admin-stats">
          <Stat label="Visitors (7 days)" value={overview.visitors_7d} />
          <Stat label="Accounts" value={overview.accounts} sub={`+${overview.accounts_7d} this week`} />
          <Stat label="Synced scores today" value={overview.scores_today} />
          <Stat label="Open reports" value={overview.open_reports} />
          <Stat label="Errors (24 h)" value={overview.errors_24h} />
        </div>
      )}

      <div className="row-between">
        <h2 className="section-title">Daily engagement</h2>
        <label className="muted">
          <span className="sr-only">Days to show</span>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>7 days</option>
            <option value={14}>14 days</option>
            <option value={30}>30 days</option>
            <option value={90}>90 days</option>
          </select>
        </label>
      </div>
      {rows === null ? (
        <p className="muted">Loading…</p>
      ) : rows.length === 0 ? (
        <p className="muted">No events yet. They appear once people play the deployed site (see docs/SUPABASE.md).</p>
      ) : (
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Visitors</th>
                <th scope="col">Started</th>
                <th scope="col">Finished</th>
                <th scope="col" title="Finished ÷ started">Finish rate</th>
                <th scope="col">Shares</th>
                <th scope="col">Sign-ups</th>
                <th scope="col">Practice</th>
              </tr>
            </thead>
            <tbody>
              {[...byDay.entries()].map(([d, e]) => (
                <tr key={d}>
                  <th scope="row">{d}</th>
                  <td>
                    <span className="bar" style={{ width: `${(get(e, "page_view", "visitors") / maxVisitors) * 60}px` }} aria-hidden />
                    {get(e, "page_view", "visitors")}
                  </td>
                  <td>{get(e, "puzzle_start")}</td>
                  <td>{get(e, "puzzle_complete")}</td>
                  <td>{pct(get(e, "puzzle_complete"), get(e, "puzzle_start"))}</td>
                  <td>{get(e, "share")}</td>
                  <td>{get(e, "sign_up")}</td>
                  <td>{get(e, "practice_round")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {totals.size > 0 && (
        <details>
          <summary>All events, last {days} days</summary>
          <ul className="admin-totals">
            {[...totals.entries()].sort((a, b) => b[1] - a[1]).map(([e, n]) => (
              <li key={e}><code>{e}</code> {n}</li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

function Stat({ label, value, sub }: { label: string; value: number; sub?: string }) {
  return (
    <div className="stat">
      <b>{value}</b>
      <span>{label}</span>
      {sub && <small className="muted">{sub}</small>}
    </div>
  );
}

function useList<T extends { id: number; resolved: boolean }>(load: () => Promise<T[]>, save: (id: number, resolved: boolean) => Promise<void>) {
  const [items, setItems] = useState<T[] | null>(null);
  const [showResolved, setShowResolved] = useState(false);
  const refresh = useCallback(() => load().then(setItems), [load]);
  useEffect(() => {
    void refresh();
  }, [refresh]);
  async function toggle(item: T) {
    setItems((list) => list?.map((x) => (x.id === item.id ? { ...x, resolved: !x.resolved } : x)) ?? null);
    await save(item.id, !item.resolved);
  }
  const visible = (items ?? []).filter((x) => showResolved || !x.resolved);
  const resolvedCount = (items ?? []).filter((x) => x.resolved).length;
  return { items, visible, toggle, showResolved, setShowResolved, resolvedCount };
}

const loadReports = () => getBackend()?.adminReports() ?? Promise.resolve([]);
const saveReport = (id: number, r: boolean) => getBackend()?.setReportResolved(id, r) ?? Promise.resolve();
const loadErrors = () => getBackend()?.adminErrors() ?? Promise.resolve([]);
const saveError = (id: number, r: boolean) => getBackend()?.setErrorResolved(id, r) ?? Promise.resolve();

function ResolvedToggle({ count, on, set }: { count: number; on: boolean; set: (v: boolean) => void }) {
  return (
    <label className="check">
      <input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} /> Show resolved ({count})
    </label>
  );
}

function Reports() {
  const l = useList<AdminReport>(loadReports, saveReport);
  if (!l.items) return <p className="muted">Loading…</p>;
  return (
    <>
      <ResolvedToggle count={l.resolvedCount} on={l.showResolved} set={l.setShowResolved} />
      {l.visible.length === 0 && <p className="muted">No open reports. 🎉</p>}
      <ul className="admin-list">
        {l.visible.map((r) => {
          const place = r.place_id ? placeById(r.place_id) : null;
          return (
            <li key={r.id} className={r.resolved ? "resolved" : ""}>
              <div className="admin-meta">
                <span>{fmtTime(r.created_at)}</span>
                {place ? <b>{place.name}</b> : r.place_id ? <code>{r.place_id}</code> : <span>General</span>}
                {r.page && <code>{r.page}</code>}
              </div>
              <p>{r.message}</p>
              <button className="btn btn--ghost btn--small" onClick={() => l.toggle(r)}>
                {r.resolved ? "Reopen" : "Mark resolved"}
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Errors() {
  const l = useList<AdminError>(loadErrors, saveError);
  if (!l.items) return <p className="muted">Loading…</p>;
  return (
    <>
      <ResolvedToggle count={l.resolvedCount} on={l.showResolved} set={l.setShowResolved} />
      {l.visible.length === 0 && <p className="muted">No open errors.</p>}
      <ul className="admin-list">
        {l.visible.map((e) => (
          <li key={e.id} className={e.resolved ? "resolved" : ""}>
            <div className="admin-meta">
              <span>{fmtTime(e.created_at)}</span>
              {e.source && <code>{e.source}</code>}
              {e.path && <code>{e.path}</code>}
            </div>
            <p className="admin-error">{e.message}</p>
            {(e.stack || e.user_agent) && (
              <details>
                <summary>Details</summary>
                {e.user_agent && <p className="muted">{e.user_agent}</p>}
                {e.stack && <pre>{e.stack}</pre>}
              </details>
            )}
            <button className="btn btn--ghost btn--small" onClick={() => l.toggle(e)}>
              {e.resolved ? "Reopen" : "Mark resolved"}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function DaysPicker({ days, setDays }: { days: number; setDays: (d: number) => void }) {
  return (
    <label className="muted">
      <span className="sr-only">Days to show</span>
      <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
        <option value={1}>Today</option>
        <option value={7}>7 days</option>
        <option value={14}>14 days</option>
        <option value={30}>30 days</option>
        <option value={90}>90 days</option>
      </select>
    </label>
  );
}

/** Daily-puzzle funnel and where people leave mid-puzzle. */
function DropOff() {
  const [days, setDays] = useState(14);
  const [steps, setSteps] = useState<FunnelStep[] | null>(null);
  const [leaves, setLeaves] = useState<LeaveRow[] | null>(null);
  useEffect(() => {
    const b = getBackend();
    if (!b) return;
    b.adminFunnel(days).then(setSteps);
    b.adminLeaves(days).then(setLeaves);
  }, [days]);
  const top = steps?.[0]?.players ?? 0;
  const max = Math.max(1, ...(steps ?? []).map((s) => s.players));
  return (
    <>
      <div className="row-between">
        <h2 className="section-title">Daily puzzle funnel</h2>
        <DaysPicker days={days} setDays={setDays} />
      </div>
      <p className="muted">
        Each player counts once per day (signed-in account, otherwise browser). Archive games are left out.
      </p>
      {!steps ? (
        <p className="muted">Loading…</p>
      ) : (
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col">Step</th>
                <th scope="col">Players</th>
                <th scope="col">Of visitors</th>
                <th scope="col">Lost from previous</th>
              </tr>
            </thead>
            <tbody>
              {steps.map((s, i) => {
                const prev = i > 0 ? steps[i - 1].players : null;
                const lost = prev !== null && i < steps.length - 1 ? prev - s.players : null;
                return (
                  <tr key={s.step}>
                    <th scope="row">{s.label}</th>
                    <td>
                      <span className="bar" style={{ width: `${(s.players / max) * 60}px` }} aria-hidden />
                      {s.players}
                    </td>
                    <td>{pct(s.players, top)}</td>
                    <td>{lost !== null && prev ? `${Math.max(0, lost)} (${pct(Math.max(0, lost), prev)})` : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="section-title">Where people leave mid-puzzle</h2>
      <p className="muted">The round on screen when a player closed the tab, switched away or went to another page (once per round).</p>
      {!leaves ? (
        <p className="muted">Loading…</p>
      ) : leaves.length === 0 ? (
        <p className="muted">No mid-puzzle exits recorded.</p>
      ) : (
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col">Round</th>
                <th scope="col">Exits</th>
                <th scope="col">Players</th>
                <th scope="col">Avg time on round</th>
              </tr>
            </thead>
            <tbody>
              {leaves.map((l) => (
                <tr key={l.round}>
                  <th scope="row">Round {l.round}</th>
                  <td>{l.leaves}</td>
                  <td>{l.players}</td>
                  <td>{l.avg_seconds === null ? "–" : `${l.avg_seconds}s`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/** Opens of shared results and invite links, and what those visitors did next. */
function Sharing() {
  const [days, setDays] = useState(14);
  const [stats, setStats] = useState<ShareStats | null | undefined>(undefined);
  useEffect(() => {
    getBackend()?.adminShares(days).then(setStats);
  }, [days]);
  return (
    <>
      <div className="row-between">
        <h2 className="section-title">Share links</h2>
        <DaysPicker days={days} setDays={setDays} />
      </div>
      {stats === undefined ? (
        <p className="muted">Loading…</p>
      ) : !stats ? (
        <p className="muted">Couldn&apos;t load share stats (has 0005_event_details.sql been run?).</p>
      ) : (
        <>
          <div className="admin-stats">
            <Stat label="Results shared" value={stats.shares} />
            <Stat label="Invite links copied" value={stats.invites} />
            <Stat label="Link opens (by others)" value={stats.opens} />
            <Stat label="First-time visitors" value={stats.new_visitors} />
            <Stat label="Then played" value={stats.played} sub={pct(stats.played, stats.opens) + " of opens"} />
            <Stat label="Then finished" value={stats.finished} />
            <Stat label="Then signed up" value={stats.signed_up} />
          </div>
          <h2 className="section-title">Top sharers</h2>
          {stats.top.length === 0 ? (
            <p className="muted">No shares yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Sharer</th>
                    <th scope="col">Links</th>
                    <th scope="col">Opens</th>
                    <th scope="col">New visitors</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.top.map((t) => (
                    <tr key={t.sharer_anon}>
                      <th scope="row">{t.username ? `@${t.username}` : <span className="muted">guest {t.sharer_anon.slice(0, 6)}</span>}</th>
                      <td>{t.shares}</td>
                      <td>{t.opens}</td>
                      <td>{t.new_visitors}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}

/** The latest raw events with their times and who logged them. */
function Events() {
  const [rows, setRows] = useState<RecentEvent[] | null>(null);
  const [filter, setFilter] = useState("");
  const load = useCallback(() => getBackend()?.adminRecentEvents(200).then(setRows), []);
  useEffect(() => {
    void load();
  }, [load]);
  const shown = (rows ?? []).filter((r) => !filter || r.name.includes(filter) || (r.username ?? r.anon_id).includes(filter));
  return (
    <>
      <div className="row-between">
        <h2 className="section-title">Latest events</h2>
        <button className="btn btn--ghost btn--small" onClick={() => void load()}>Refresh</button>
      </div>
      <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter by event or user" aria-label="Filter events" />
      {!rows ? (
        <p className="muted">Loading…</p>
      ) : (
        <div className="table-wrap">
          <table className="admin-table admin-events">
            <thead>
              <tr>
                <th scope="col">Time (browser)</th>
                <th scope="col">User</th>
                <th scope="col">Event</th>
                <th scope="col">Details</th>
                <th scope="col">Page</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r, i) => (
                <tr key={`${r.created_at}-${i}`}>
                  <th scope="row" title={`Received ${fmtTime(r.created_at)}`}>{fmtTime(r.client_at ?? r.created_at)}</th>
                  <td>{r.username ? `@${r.username}` : <span className="muted" title={r.user_id ?? r.anon_id}>{r.user_id ? "account" : "guest"} {(r.user_id ?? r.anon_id).slice(0, 6)}</span>}</td>
                  <td><code>{r.name}</code></td>
                  <td className="admin-props">{Object.entries(r.props).map(([k, v]) => `${k}: ${v}`).join(", ")}</td>
                  <td>{r.path}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
