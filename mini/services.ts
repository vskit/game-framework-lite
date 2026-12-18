import type { MiniAPI, MiniImage, MiniSound } from "./api.ts";

export function miniStorage(api: MiniAPI) {
  return {
    getItem(key: string) {
      const value = api.getStorageSync(key);
      return typeof value === "string" && value !== "" ? value : null;
    },
    setItem(key: string, value: string) { api.setStorageSync(key, value); },
  };
}

export function miniImage(api: MiniAPI, path: string) {
  return new Promise<MiniImage>((resolve, reject) => {
    const image = api.createImage();
    image.onload = () => {
      image.onload = image.onerror = null;
      resolve(image);
    };
    image.onerror = () => {
      image.onload = image.onerror = null;
      reject(new Error(`Image load failed: ${path}`));
    };
    image.src = path;
  });
}

/** Lazily allocate at most one native context per effect. Audio is optional. */
export function miniAudio<Cue extends string>(api: MiniAPI, path: (cue: Cue) => string) {
  const sounds = new Map<Cue, MiniSound>();
  let closed = false;
  function stop() {
    for (const sound of sounds.values()) {
      try { sound.stop(); } catch { /* Host may already have suspended audio. */ }
    }
  }
  return {
    unlock() { /* No Web Audio user-gesture context on this host. */ },
    play(cue: Cue) {
      if (closed || !api.createInnerAudioContext) return;
      try {
        let sound = sounds.get(cue);
        if (!sound) {
          sound = api.createInnerAudioContext();
          sounds.set(cue, sound);
          sound.src = path(cue);
        } else sound.stop();
        sound.play();
      } catch { /* Keep playing when audio is restricted. */ }
    },
    stop,
    dispose() {
      closed = true;
      stop();
      for (const sound of sounds.values()) {
        try { sound.destroy(); } catch { /* Release the remaining effects. */ }
      }
      sounds.clear();
    },
  };
}
