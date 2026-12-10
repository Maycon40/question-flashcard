/**
 * Generates an in-memory WAV celebration sound (party-popper burst + ascending fanfare + chimes)
 * and plays it via HTMLAudioElement so browsers that permit autoplay play immediately on load
 * and blocked autoplay fails fast instead of hanging on AudioContext.resume().
 */

const SAMPLE_RATE = 22050;
const DURATION_SECONDS = 1.25;

let cachedWavUrl: string | null = null;
let sharedAudio: HTMLAudioElement | null = null;

function writeAscii(view: DataView, offset: number, text: string) {
  for (let i = 0; i < text.length; i += 1) {
    view.setUint8(offset + i, text.charCodeAt(i));
  }
}

function triangleSample(phase: number): number {
  const frac = phase - Math.floor(phase);
  return 4 * Math.abs(frac - 0.5) - 1;
}

function addTone(
  samples: Float32Array,
  frequency: number,
  startSec: number,
  durationSec: number,
  peak: number,
  waveform: "sine" | "triangle",
) {
  const startIdx = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const endIdx = Math.min(
    samples.length,
    Math.floor((startSec + durationSec) * SAMPLE_RATE),
  );
  const attackSamples = Math.max(1, Math.floor(0.015 * SAMPLE_RATE));

  for (let i = startIdx; i < endIdx; i += 1) {
    const localIdx = i - startIdx;
    const t = localIdx / SAMPLE_RATE;
    const progress = localIdx / (endIdx - startIdx);

    const attackEnv = localIdx < attackSamples ? localIdx / attackSamples : 1;
    const decayEnv = Math.pow(1 - progress, 2.2);
    const wave =
      waveform === "triangle"
        ? triangleSample(frequency * t)
        : Math.sin(2 * Math.PI * frequency * t);

    samples[i] += wave * peak * attackEnv * decayEnv;
  }
}

function addPopperBurst(samples: Float32Array, startSec: number) {
  const startIdx = Math.max(0, Math.floor(startSec * SAMPLE_RATE));
  const length = Math.floor(0.12 * SAMPLE_RATE);
  const endIdx = Math.min(samples.length, startIdx + length);

  let lp = 0;
  for (let i = startIdx; i < endIdx; i += 1) {
    const progress = (i - startIdx) / length;
    const env = Math.pow(1 - progress, 3.0);
    // Deterministic pseudo-random noise for consistent pop sound
    const x = Math.sin((i + 1) * 12.9898) * 43758.5453;
    const white = (x - Math.floor(x)) * 2 - 1;
    lp = lp * 0.72 + white * 0.28;
    samples[i] += lp * 0.35 * env;
  }
}

function buildCelebrationWavUrl(): string {
  const totalSamples = Math.floor(SAMPLE_RATE * DURATION_SECONDS);
  const samples = new Float32Array(totalSamples);

  // Confetti pop burst
  addPopperBurst(samples, 0.0);

  // Ascending fanfare (C5 -> E5 -> G5 -> C6)
  addTone(samples, 523.25, 0.03, 0.22, 0.22, "triangle");
  addTone(samples, 659.25, 0.12, 0.22, 0.22, "triangle");
  addTone(samples, 783.99, 0.21, 0.24, 0.24, "triangle");

  // Sustained celebratory C major chord
  addTone(samples, 523.25, 0.3, 0.72, 0.14, "sine");
  addTone(samples, 659.25, 0.3, 0.72, 0.14, "sine");
  addTone(samples, 783.99, 0.3, 0.72, 0.14, "sine");
  addTone(samples, 1046.5, 0.3, 0.82, 0.22, "triangle");

  // High sparkle chimes
  addTone(samples, 1318.51, 0.44, 0.42, 0.09, "sine");
  addTone(samples, 1567.98, 0.54, 0.44, 0.09, "sine");
  addTone(samples, 2093.0, 0.65, 0.52, 0.08, "sine");

  const dataByteLength = totalSamples * 2;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + dataByteLength, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true); // Byte rate
  view.setUint16(32, 2, true); // Block align
  view.setUint16(34, 16, true); // Bits per sample
  writeAscii(view, 36, "data");
  view.setUint32(40, dataByteLength, true);

  for (let i = 0; i < totalSamples; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(
      44 + i * 2,
      clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff,
      true,
    );
  }

  const blob = new Blob([buffer], { type: "audio/wav" });
  return URL.createObjectURL(blob);
}

export function getCelebrationAudioElement(): HTMLAudioElement | null {
  if (typeof window === "undefined" || typeof Audio === "undefined") {
    return null;
  }

  if (!cachedWavUrl) {
    cachedWavUrl = buildCelebrationWavUrl();
  }

  if (!sharedAudio) {
    sharedAudio = new Audio(cachedWavUrl);
    sharedAudio.preload = "auto";
    sharedAudio.volume = 0.85;
  }

  return sharedAudio;
}

export async function playCelebrationSound(): Promise<
  "played" | "blocked" | "unsupported"
> {
  const audio = getCelebrationAudioElement();
  if (!audio) return "unsupported";

  try {
    audio.currentTime = 0;
    await audio.play();
    return "played";
  } catch (err) {
    if (err instanceof DOMException && err.name === "NotAllowedError") {
      return "blocked";
    }
    return "blocked";
  }
}

export function stopCelebrationSound() {
  if (!sharedAudio) return;
  sharedAudio.pause();
  sharedAudio.currentTime = 0;
}
