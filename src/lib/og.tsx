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
        background: "#c8102e",
        color: "#ffffff",
        fontFamily: "sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 56, fontWeight: 800 }}>
        <div style={{ width: 56, height: 56, borderRadius: 28, background: "#1d1d1b", border: "8px solid #ffffff" }} />
        Pinpoint <span style={{ color: "#ffe066", marginLeft: 14 }}>Toronto</span>
      </div>
      {children}
    </div>
  );
}
