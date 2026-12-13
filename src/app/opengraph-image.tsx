import { ImageResponse } from "next/og";
import { OgFrame } from "@/lib/og";

export const alt = "Pinpoint Toronto, a daily Toronto geography game";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <OgFrame>
        <div style={{ fontSize: 56, color: "#ffd9de" }}>A daily Toronto geography game</div>
        <div style={{ fontSize: 72, fontWeight: 800 }}>Do you have the 6ixth sense?</div>
      </OgFrame>
    ),
    size,
  );
}
