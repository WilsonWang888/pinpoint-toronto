import { ImageResponse } from "next/og";
import { MAX_DAILY_SCORE } from "@/lib/config";
import { titleForScore } from "@/lib/scoring";
import { decodeResult } from "@/lib/share";
import { OgFrame } from "@/lib/og";

export const alt = "A Pinpoint Toronto result";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const r = decodeResult(code);
  const total = r ? r.scores.reduce((a, b) => a + b, 0) : 0;
  return new ImageResponse(
    (
      <OgFrame>
        <div style={{ fontSize: 40, color: "#ffd9de" }}>{r ? `Puzzle #${r.number}` : "Daily Toronto geography game"}</div>
        <div style={{ display: "flex", alignItems: "baseline", fontSize: 180, fontWeight: 800, lineHeight: 1 }}>
          {total}
          <span style={{ fontSize: 60, color: "#ffd9de" }}>/{MAX_DAILY_SCORE}</span>
        </div>
        <div style={{ fontSize: 48, color: "#ffe066", fontWeight: 700 }}>{titleForScore(total)}</div>
        <div style={{ display: "flex", gap: 16, marginTop: 10 }}>
          {(r?.scores ?? []).map((s, i) => (
            <div key={i} style={{ width: 72, height: 72, borderRadius: 12, background: s >= 80 ? "#22c55e" : s >= 40 ? "#eab308" : "#ef4444" }} />
          ))}
        </div>
      </OgFrame>
    ),
    size,
  );
}
