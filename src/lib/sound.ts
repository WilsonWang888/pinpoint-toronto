/**
 * Tiny synthesized sound effects (no audio files). Browser-only, and only
 * after a user gesture, which is always the case here (taps and clicks).
 */
let ctx: AudioContext | null = null;

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", gain = 0.12) {
  ctx ??= new AudioContext();
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export type Sfx = "pin" | "reveal-good" | "reveal-ok" | "reveal-bad" | "finish";

export function playSfx(kind: Sfx, enabled: boolean) {
  if (!enabled || typeof window === "undefined") return;
  try {
    switch (kind) {
      case "pin":
        tone(660, 0, 0.08, "triangle", 0.08);
        break;
      case "reveal-good":
        tone(784, 0, 0.12);
        tone(1047, 0.1, 0.25);
        break;
      case "reveal-ok":
        tone(587, 0, 0.18);
        break;
      case "reveal-bad":
        tone(330, 0, 0.12, "triangle");
        tone(262, 0.1, 0.25, "triangle");
        break;
      case "finish":
        [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.3));
        break;
    }
  } catch {
    /* audio unavailable */
  }
}

export const revealSfx = (score: number): Sfx =>
  score >= 80 ? "reveal-good" : score >= 40 ? "reveal-ok" : "reveal-bad";
