/**
 * Traditional public-domain "We Wish You a Merry Christmas"
 * arranged as a warm celesta / Christmas music box via Web Audio API.
 * Plays instantaneously on user tap with zero external audio downloads.
 */

export interface MelodyNote {
  note: string;
  beats: number;
  chord?: string[];
}

export const NOTE_FREQUENCIES: Record<string, number> = {
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  'F#3': 185.0,
  G3: 196.0,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  'F#4': 369.99,
  G4: 392.0,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
};

/** Full traditional melody in G major (3/4 waltz time) */
export const WE_WISH_YOU_MELODY: MelodyNote[] = [
  // Pickup: "We"
  { note: 'D4', beats: 1 },

  // "wish you a Mer-ry"
  { note: 'G4', beats: 1, chord: ['G3', 'B3'] },
  { note: 'G4', beats: 0.5 },
  { note: 'A4', beats: 0.5 },
  { note: 'G4', beats: 0.5 },
  { note: 'F#4', beats: 0.5 },

  // "Christ-mas, we"
  { note: 'E4', beats: 1, chord: ['C3', 'G3'] },
  { note: 'E4', beats: 1 },
  { note: 'E4', beats: 1 },

  // "wish you a Mer-ry"
  { note: 'A4', beats: 1, chord: ['A3', 'C4'] },
  { note: 'A4', beats: 0.5 },
  { note: 'B4', beats: 0.5 },
  { note: 'A4', beats: 0.5 },
  { note: 'G4', beats: 0.5 },

  // "Christ-mas, we"
  { note: 'F#4', beats: 1, chord: ['D3', 'A3'] },
  { note: 'D4', beats: 1 },
  { note: 'D4', beats: 1 },

  // "wish you a Mer-ry"
  { note: 'B4', beats: 1, chord: ['G3', 'B3'] },
  { note: 'B4', beats: 0.5 },
  { note: 'C5', beats: 0.5 },
  { note: 'B4', beats: 0.5 },
  { note: 'A4', beats: 0.5 },

  // "Christ-mas, and a"
  { note: 'G4', beats: 1, chord: ['E3', 'G3'] },
  { note: 'E4', beats: 1 },
  { note: 'D4', beats: 0.5 },
  { note: 'D4', beats: 0.5 },

  // "Hap-py New"
  { note: 'E4', beats: 1, chord: ['C3', 'G3'] },
  { note: 'A4', beats: 1, chord: ['D3', 'A3'] },
  { note: 'F#4', beats: 1, chord: ['D3', 'F#3'] },

  // "Year! Good"
  { note: 'G4', beats: 2, chord: ['G3', 'B3', 'D4'] },
  { note: 'D4', beats: 1 },

  // "ti-dings we"
  { note: 'G4', beats: 1, chord: ['G3', 'B3'] },
  { note: 'G4', beats: 1 },
  { note: 'G4', beats: 1 },

  // "bring, to"
  { note: 'F#4', beats: 2, chord: ['D3', 'F#3'] },
  { note: 'F#4', beats: 1 },

  // "you and your"
  { note: 'G4', beats: 1, chord: ['E3', 'G3'] },
  { note: 'F#4', beats: 1 },
  { note: 'E4', beats: 1 },

  // "kin! Good"
  { note: 'D4', beats: 2, chord: ['D3', 'A3'] },
  { note: 'A4', beats: 1 },

  // "ti-dings for"
  { note: 'B4', beats: 1, chord: ['G3', 'B3'] },
  { note: 'A4', beats: 1 },
  { note: 'G4', beats: 1 },

  // "Christ-mas and a"
  { note: 'D5', beats: 1, chord: ['D3', 'A3'] },
  { note: 'D4', beats: 1 },
  { note: 'D4', beats: 0.5 },
  { note: 'D4', beats: 0.5 },

  // "Hap-py New"
  { note: 'E4', beats: 1, chord: ['C3', 'G3'] },
  { note: 'A4', beats: 1, chord: ['D3', 'A3'] },
  { note: 'F#4', beats: 1, chord: ['D3', 'F#3'] },

  // "Year!"
  { note: 'G4', beats: 2.5, chord: ['G3', 'B3', 'D4'] },
];

const BPM = 136;
const BEAT_SECONDS = 60 / BPM;
const FINAL_RELEASE_MS = 1200;

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let endTimer: number | null = null;
let isPlaying = false;
let startRequestId = 0;
let activeNodes: OscillatorNode[] = [];
const stateListeners = new Set<(playing: boolean) => void>();

function notifyListeners() {
  for (const listener of stateListeners) {
    try {
      listener(isPlaying);
    } catch {
      // Ignore listener errors
    }
  }
}

export function subscribeMusicState(listener: (playing: boolean) => void): () => void {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
}

export function computeMelodyDurationMs(): number {
  const totalBeats = WE_WISH_YOU_MELODY.reduce((sum, step) => sum + step.beats, 0);
  return Math.round(totalBeats * BEAT_SECONDS * 1000) + FINAL_RELEASE_MS;
}

function getOrCreateContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;

  if (!audioCtx) {
    audioCtx = new AudioCtor();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.28;
    masterGain.connect(audioCtx.destination);
  }
  return audioCtx;
}

function playMusicBoxNote(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  startTime: number,
  durationSec: number,
  volume: number
) {
  // Fundamental warm bell tone
  const osc1 = ctx.createOscillator();
  const g1 = ctx.createGain();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(freq, startTime);

  g1.gain.setValueAtTime(0.0001, startTime);
  g1.gain.linearRampToValueAtTime(volume, startTime + 0.014);
  g1.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.max(0.35, durationSec * 1.45));

  osc1.connect(g1);
  g1.connect(dest);
  osc1.start(startTime);
  osc1.stop(startTime + Math.max(0.4, durationSec * 1.5));
  activeNodes.push(osc1);

  // Soft octave sparkle (music-box tine shimmer)
  const osc2 = ctx.createOscillator();
  const g2 = ctx.createGain();
  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(freq * 2, startTime);

  g2.gain.setValueAtTime(0.0001, startTime);
  g2.gain.linearRampToValueAtTime(volume * 0.2, startTime + 0.008);
  g2.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.max(0.2, durationSec * 0.85));

  osc2.connect(g2);
  g2.connect(dest);
  osc2.start(startTime);
  osc2.stop(startTime + Math.max(0.25, durationSec * 0.9));
  activeNodes.push(osc2);
}

function playWarmChord(
  ctx: AudioContext,
  dest: AudioNode,
  notes: string[],
  startTime: number
) {
  for (const noteName of notes) {
    const freq = NOTE_FREQUENCIES[noteName];
    if (!freq) continue;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(0.075, startTime + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + 1.35);

    osc.connect(g);
    g.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + 1.4);
    activeNodes.push(osc);
  }
}

function scheduleSinglePass(ctx: AudioContext, dest: AudioNode) {
  if (!isPlaying) return;

  activeNodes = [];
  let t = ctx.currentTime + 0.04;

  for (const step of WE_WISH_YOU_MELODY) {
    const freq = NOTE_FREQUENCIES[step.note];
    const dur = step.beats * BEAT_SECONDS;

    if (step.chord && step.chord.length > 0) {
      playWarmChord(ctx, dest, step.chord, t);
    }

    if (freq) {
      playMusicBoxNote(ctx, dest, freq, t, dur, 0.5);
    }

    t += dur;
  }

  // Stop cleanly once the final note fades out — NO looping.
  const totalMs = Math.max(500, Math.round((t - ctx.currentTime) * 1000) + FINAL_RELEASE_MS);
  if (endTimer !== null) {
    window.clearTimeout(endTimer);
  }
  endTimer = window.setTimeout(() => {
    endTimer = null;
    isPlaying = false;
    activeNodes = [];
    notifyListeners();
  }, totalMs);
}

export async function startChristmasMusic(): Promise<boolean> {
  // Never create a second overlapping player or restart while already playing.
  if (isPlaying) return true;

  const ctx = getOrCreateContext();
  if (!ctx || !masterGain) return false;

  const thisRequest = ++startRequestId;

  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }

  // Respect any stop() call that happened while resuming, or another start winning the race.
  if (thisRequest !== startRequestId || isPlaying) {
    return isPlaying;
  }

  if (ctx.state !== 'running') {
    return false;
  }

  isPlaying = true;
  notifyListeners();
  scheduleSinglePass(ctx, masterGain);
  return true;
}

export function stopChristmasMusic() {
  startRequestId++;
  const wasPlaying = isPlaying;
  isPlaying = false;
  if (endTimer !== null) {
    window.clearTimeout(endTimer);
    endTimer = null;
  }
  for (const node of activeNodes) {
    try {
      node.stop();
    } catch {
      // Oscillator already ended
    }
  }
  activeNodes = [];
  if (wasPlaying) {
    notifyListeners();
  }
}

export function isChristmasMusicPlaying(): boolean {
  return isPlaying;
}
