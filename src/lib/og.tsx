/** Shared frame for Open Graph images (rendered by next/og, so inline styles only). */
export function OgFrame({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "60px 80px",
        gap: 16,
        background: "#0b1f3a",
        color: "#f6f1e7",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 56, fontWeight: 800 }}>
        <div style={{ width: 56, height: 56, borderRadius: 28, background: "#da291c", border: "8px solid #f6f1e7" }} />
        Pinpoint <span style={{ color: "#ff6b5e", marginLeft: 14 }}>Toronto</span>
      </div>
      {children}
    </div>
  );
}
