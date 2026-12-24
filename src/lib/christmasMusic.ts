/**
 * Traditional public-domain "We Wish You a Merry Christmas"
 * arranged as a warm celesta / Christmas music box via Web Audio API.
 *
 * One app-wide player (module singleton):
 * - plays the song ONCE per start (no looping)
 * - starts immediately when the browser allows audio, otherwise on the next tap
 * - screens subscribe to its state, so changing screens never restarts it
 *   or creates a second player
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
const TAIL_SECONDS = 1.4; // let the final chord ring out before switching off

export interface MusicState {
  /** true while the song is sounding */
  playing: boolean;
  /** true while waiting for the first tap because autoplay was blocked */
  waitingForTap: boolean;
  /** true once the song has been requested at least once this visit */
  activated: boolean;
}

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let passGain: GainNode | null = null;
let endTimer: number | null = null;
let activeNodes: OscillatorNode[] = [];
let generation = 0;
let removeTapListener: (() => void) | null = null;

let state: MusicState = { playing: false, waitingForTap: false, activated: false };
const listeners = new Set<() => void>();

function setState(patch: Partial<MusicState>) {
  const next = { ...state, ...patch };
  if (
    next.playing === state.playing &&
    next.waitingForTap === state.waitingForTap &&
    next.activated === state.activated
  ) {
    return;
  }
  state = next;
  listeners.forEach((listener) => listener());
}

export function subscribeMusic(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getMusicState(): MusicState {
  return state;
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

function playWarmChord(ctx: AudioContext, dest: AudioNode, notes: string[], startTime: number) {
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

/** Schedules exactly one pass of the song. Returns its length in seconds. */
function scheduleSingleSong(ctx: AudioContext, dest: AudioNode): number {
  activeNodes = [];
  const start = ctx.currentTime + 0.04;
  let t = start;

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

  return t - start + TAIL_SECONDS;
}

function silenceCurrentPass() {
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
  if (passGain) {
    try {
      passGain.disconnect();
    } catch {
      // already disconnected
    }
    passGain = null;
  }
}

function clearTapListener() {
  if (removeTapListener) {
    removeTapListener();
    removeTapListener = null;
  }
}

/** Autoplay was blocked: start on the user's next tap / key press anywhere. */
function armFirstTap() {
  if (removeTapListener) return;
  const onGesture = (event: Event) => {
    // The floating music button handles its own taps
    const target = event.target as Element | null;
    if (target && typeof target.closest === 'function' && target.closest('.music-fab')) return;
    clearTapListener();
    void playSongOnce();
  };
  const opts: AddEventListenerOptions = { capture: true, passive: true };
  window.addEventListener('pointerdown', onGesture, opts);
  window.addEventListener('keydown', onGesture, opts);
  removeTapListener = () => {
    window.removeEventListener('pointerdown', onGesture, opts);
    window.removeEventListener('keydown', onGesture, opts);
  };
  setState({ waitingForTap: true });
}

/**
 * Play the song once from the start. If it is already playing, nothing happens
 * (no restart, no second player). Resolves to true when sound has started.
 */
export async function playSongOnce(): Promise<boolean> {
  setState({ activated: true });
  if (state.playing) return true;

  const ctx = getOrCreateContext();
  if (!ctx || !masterGain) return false;

  const myGeneration = ++generation;

  if (ctx.state !== 'running') {
    try {
      await ctx.resume();
    } catch {
      // fall through to the tap fallback
    }
  }

  // A stop (or another start) happened while we were waiting
  if (myGeneration !== generation) return false;

  if (ctx.state !== 'running') {
    armFirstTap();
    return false;
  }

  clearTapListener();
  silenceCurrentPass();

  passGain = ctx.createGain();
  passGain.gain.value = 1;
  passGain.connect(masterGain);

  const lengthSec = scheduleSingleSong(ctx, passGain);
  setState({ playing: true, waitingForTap: false });

  endTimer = window.setTimeout(() => {
    if (myGeneration !== generation) return;
    endTimer = null;
    activeNodes = [];
    setState({ playing: false });
  }, lengthSec * 1000);

  return true;
}

/** Stop the song immediately and cancel any pending first-tap start. */
export function stopSong() {
  generation++;
  clearTapListener();
  silenceCurrentPass();
  setState({ playing: false, waitingForTap: false });
}

/** Floating button behaviour: off → play once from the start, playing → stop. */
export function toggleSong() {
  if (state.playing) {
    stopSong();
  } else {
    void playSongOnce();
  }
}

// Backwards-compatible names used elsewhere in the app
export const startChristmasMusic = playSongOnce;
export const stopChristmasMusic = stopSong;
export function isChristmasMusicPlaying(): boolean {
  return state.playing;
}
