import { ImageResponse } from "next/og";
import { OgFrame } from "@/lib/og";

export const alt = "Pinpoint Toronto, a daily Toronto geography game";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <OgFrame>
        <div style={{ fontSize: 56, color: "#ffd9de" }}>Five places. One map.</div>
        <div style={{ fontSize: 72, fontWeight: 800 }}>How well do you know the 6ix?</div>
      </OgFrame>
    ),
    size,
  );
}
