// lib/wheelFeedback.ts
let lastIndex = -1;
let lastTriggerAt = 0;
let lastPreviewAt = 0;
let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function clampVolume(value: number | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return 0.7;
  return Math.min(1, Math.max(0, value));
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;

  audioCtx ??= new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function primeWheelAudio(): void {
  getAudioContext();
}

function getSoftNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;

  const length = Math.floor(ctx.sampleRate * 0.014); // 14ms bem curto
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < length; i++) {
    // Decay rápido para parecer madeira/tecla fosca, não estalo agudo
    const env = Math.pow(1 - i / length, 3.2);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  noiseBuffer = buffer;
  return buffer;
}

function playSingleTac(ctx: AudioContext, offsetSec: number, pitchHz: number, peakGain: number) {
  const safePeak = Math.max(0.0002, peakGain);
  const start = ctx.currentTime + offsetSec;

  // Corpo grave/médio discreto ("tac" tranquilo)
  const osc = ctx.createOscillator();
  const oscGain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(pitchHz, start);
  osc.frequency.exponentialRampToValueAtTime(pitchHz * 0.55, start + 0.022);

  oscGain.gain.setValueAtTime(0.0001, start);
  oscGain.gain.linearRampToValueAtTime(safePeak, start + 0.003);
  oscGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.026);

  osc.connect(oscGain);
  oscGain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + 0.03);

  // Textura fosca filtrada (evita som metálico de "clique")
  const noise = ctx.createBufferSource();
  noise.buffer = getSoftNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1150, start);
  filter.Q.setValueAtTime(1.4, start);

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(Math.max(0.0002, safePeak * 0.45), start);
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.014);

  noise.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(ctx.destination);
  noise.start(start);
}

export function playWheelPreviewTick(volume = 0.7): void {
  const vol = clampVolume(volume);
  if (vol <= 0) return;

  const now = performance.now();
  if (now - lastPreviewAt < 90) return;
  lastPreviewAt = now;

  const ctx = getAudioContext();
  if (!ctx) return;

  const gainScale = vol * 1.4;
  playSingleTac(ctx, 0, 290, 0.028 * gainScale);
  playSingleTac(ctx, 0.034, 240, 0.018 * gainScale);
}

export function triggerWheelTacTac(
  index: number,
  options?: { muted?: boolean; haptic?: boolean; volume?: number }
) {
  const muted = options?.muted ?? false;
  const haptic = options?.haptic ?? true;
  const volume = clampVolume(options?.volume);

  if (index === lastIndex) return;
  lastIndex = index;

  const now = performance.now();
  if (now - lastTriggerAt < 55) return; // evita metralhar em arrasto rápido
  lastTriggerAt = now;

  // Vibração (Android / navegadores compatíveis; ignorada no iOS)
  if (haptic && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate([8, 26, 6]);
  }

  if (muted || volume <= 0) return;

  const ctx = getAudioContext();
  if (!ctx) return;

  const gainScale = volume * 1.4;
  // tac (0ms) -> tac mais leve (34ms)
  playSingleTac(ctx, 0, 290, 0.028 * gainScale);
  playSingleTac(ctx, 0.034, 240, 0.018 * gainScale);
}
