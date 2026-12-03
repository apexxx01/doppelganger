import { useCallback, useEffect, useRef, useState } from 'react';

/** Time from switching off to every audio node stopped and disconnected (R7.10: 500 ms or less). */
export const RELEASE_MS = 300;
const FADE_S = 0.2;
const DRONE_LEVEL = 0.05;

export const SOUND_UNAVAILABLE = 'Sound is unavailable in this browser.';

type AudioContextCtor = new () => AudioContext;

/** The browser's AudioContext constructor, or null when there is none. */
export function audioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

export interface SoundEngine {
  /** Starts the drone. Must be called from a user gesture. */
  start: () => void;
  /** Fades the drone and releases every node within RELEASE_MS. */
  stop: () => void;
  /** A soft crack, only while the drone is on. */
  crack: () => void;
  readonly isOn: () => boolean;
}

/**
 * Synthesised sound from WebAudio oscillators and a noise buffer. No audio files, no network.
 * `Ctor` is injected so tests can pass a fake.
 */
export function createSoundEngine(Ctor: AudioContextCtor): SoundEngine {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let nodes: AudioNode[] = [];
  let oscillators: OscillatorNode[] = [];
  let releaseTimer: ReturnType<typeof setTimeout> | undefined;
  let running = false;

  function release(): void {
    for (const o of oscillators) {
      try {
        o.stop();
      } catch {
        // already stopped
      }
    }
    for (const n of nodes) n.disconnect();
    oscillators = [];
    nodes = [];
    master = null;
    const c = ctx;
    ctx = null;
    if (c && c.state !== 'closed') void c.close().catch(() => undefined);
  }

  return {
    isOn: () => running,
    start() {
      if (running) return;
      clearTimeout(releaseTimer);
      if (ctx) release();
      running = true;
      const c = new Ctor();
      void c.resume().catch(() => undefined);
      const out = c.createGain();
      out.gain.setValueAtTime(0, c.currentTime);
      out.gain.linearRampToValueAtTime(DRONE_LEVEL, c.currentTime + 1.5);
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      filter.connect(out);
      out.connect(c.destination);
      const made: OscillatorNode[] = [55, 82.4, 110.6].map((hz) => {
        const o = c.createOscillator();
        o.type = 'sine';
        o.frequency.value = hz;
        o.connect(filter);
        o.start();
        return o;
      });
      ctx = c;
      master = out;
      oscillators = made;
      nodes = [...made, filter, out];
    },
    stop() {
      const c = ctx;
      if (!c || !master || !running) return;
      running = false;
      master.gain.cancelScheduledValues(c.currentTime);
      master.gain.setValueAtTime(master.gain.value, c.currentTime);
      master.gain.linearRampToValueAtTime(0, c.currentTime + FADE_S);
      clearTimeout(releaseTimer);
      releaseTimer = setTimeout(release, RELEASE_MS);
    },
    crack() {
      const c = ctx;
      if (!c || !master || !running) return;
      const length = Math.floor(c.sampleRate * 0.25);
      const buffer = c.createBuffer(1, length, c.sampleRate);
      const data = buffer.getChannelData(0);
      // Fixed-seed noise keeps the sound the same on every run.
      let a = 1234567;
      for (let i = 0; i < length; i += 1) {
        a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
        data[i] = ((a / 4294967296) * 2 - 1) * (1 - i / length) ** 3;
      }
      const src = c.createBufferSource();
      src.buffer = buffer;
      const hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1800;
      const g = c.createGain();
      g.gain.value = 0.12;
      src.connect(hp);
      hp.connect(g);
      g.connect(c.destination);
      src.onended = () => {
        src.disconnect();
        hp.disconnect();
        g.disconnect();
      };
      src.start();
    },
  };
}

export interface SoundControl {
  on: boolean;
  /** False when the browser has no AudioContext. */
  available: boolean;
  toggle: () => void;
  /** Call when a Shatter starts. Plays only while sound is on. */
  crack: () => void;
}

/** Sound_Toggle state. Off by default. Calm_Mode does not affect it (R7.13). */
export function useSound(): SoundControl {
  const [Ctor] = useState(audioContextCtor);
  const engine = useRef<SoundEngine | null>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const e = Ctor ? createSoundEngine(Ctor) : null;
    engine.current = e;
    return () => {
      e?.stop();
      engine.current = null;
    };
  }, [Ctor]);

  const toggle = useCallback(() => {
    const e = engine.current;
    if (!e) return;
    if (e.isOn()) {
      e.stop();
      setOn(false);
    } else {
      e.start();
      setOn(true);
    }
  }, []);

  const crack = useCallback(() => {
    engine.current?.crack();
  }, []);

  return { on, available: Ctor !== null, toggle, crack };
}
