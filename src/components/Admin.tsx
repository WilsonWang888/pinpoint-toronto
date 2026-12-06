"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { backendConfigured, backendMode, getBackend, isAdmin, useSession } from "@/lib/backend";
import type { AdminError, AdminOverview, AdminReport, EngagementRow } from "@/lib/backend/types";
import { placeById } from "@/data/places";

type Tab = "overview" | "reports" | "errors";

/** /admin: engagement numbers, problem reports and client errors. Admins only (profiles.is_admin). */
export default function Admin() {
  const session = useSession();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>("overview");

  useEffect(() => {
    if (!session) return;
    isAdmin().then(setAllowed);
  }, [session]);

  let body: React.ReactNode;
  if (!backendConfigured) body = <p className="muted">Accounts are turned off on this copy of the game.</p>;
  else if (session === undefined || (session && allowed === null)) body = <p className="muted">Loading…</p>;
  else if (!session)
    body = (
      <p>
        <Link href="/friends" className="link">Sign in</Link> with an admin account to see this page.
      </p>
    );
  else if (!allowed) body = <p>This page is for site admins.</p>;
  else
    body = (
      <>
        {backendMode === "demo" && <p className="demo-banner">Demo mode: every signed-in demo account is an admin, and the data is from this browser.</p>}
        <div className="chips" role="tablist" aria-label="Admin sections">
          {(["overview", "reports", "errors"] as Tab[]).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={`chip ${tab === t ? "chip--on" : ""}`} onClick={() => setTab(t)}>
              {t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
        {tab === "overview" && <Overview />}
        {tab === "reports" && <Reports />}
        {tab === "errors" && <Errors />}
      </>
    );

  return (
    <section className="panel panel--wide admin">
      <h1 className="page-title">Admin</h1>
      {body}
      <Link href="/" className="link">Home</Link>
    </section>
  );
}

const fmtTime = (iso: string) =>
  iso ? new Date(iso).toLocaleString("en-CA", { timeZone: "America/Toronto", dateStyle: "medium", timeStyle: "short" }) : "";
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");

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
