// Delay even the property access: sandboxed browsers can throw on localStorage.
export const browserStorage = {
  getItem: (key: string) => window.localStorage.getItem(key),
  setItem: (key: string, value: string) => window.localStorage.setItem(key, value),
};

/** Short melodic cues. Call unlock from a user gesture, never at module load. */
export function chimes<Cue extends string>(notes: Record<Cue, readonly number[]>) {
  let audio: AudioContext | undefined;
  let disposed = false;
  return {
    unlock() {
      if (disposed || typeof AudioContext === "undefined") return;
      try {
        audio ??= new AudioContext();
        if (audio.state === "suspended") void audio.resume().catch(() => {});
      } catch { /* Audio is optional on restricted devices. */ }
    },
    play(cue: Cue) {
      if (audio?.state !== "running") return;
      const ctx = audio;
      notes[cue].forEach((frequency, i) => {
        const start = ctx.currentTime + i * 0.09;
        const tone = ctx.createOscillator();
        const gain = ctx.createGain();
        tone.frequency.value = frequency;
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.075, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.29);
        tone.connect(gain).connect(ctx.destination);
        tone.start(start);
        tone.stop(start + 0.3);
      });
    },
    dispose() {
      disposed = true;
      if (audio) void audio.close().catch(() => {});
      audio = undefined;
    },
  };
}

/** Keep back/forward-cache pages alive; release the host on actual navigation. */
export function pageLifetime(suspend: () => void, dispose: () => void) {
  const hide = (event: PageTransitionEvent) => event.persisted ? suspend() : dispose();
  window.addEventListener("pagehide", hide);
  return () => window.removeEventListener("pagehide", hide);
}
