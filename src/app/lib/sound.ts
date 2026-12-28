// ─── Sound System ────────────────────────────────────────────────────────────

export const SOUND_FILE_BY_ID = Object.fromEntries(
  Object.entries(
    // Path is relative to this file: src/app/lib -> src/assets/sounds
    import.meta.glob("../../assets/sounds/*.{mp3,wav,ogg,m4a}", {
      eager: true,
      import: "default",
    }) as Record<string, string>,
  )
    .map(([path, src]) => [path.split("/").pop() ?? path, src])
    .sort(([a], [b]) => a.localeCompare(b)),
) as Record<string, string>;

export function getDefaultSoundChoice() {
  return Object.keys(SOUND_FILE_BY_ID)[0] ?? "none";
}

export function stripFileExtension(fileName: string) {
  return fileName.replace(/\.[^/.]+$/, "");
}

export const SOUND_OPTIONS = [
  ...Object.keys(SOUND_FILE_BY_ID).map((fileName) => ({
    id: fileName,
    label: stripFileExtension(fileName),
  })),
  { id: "none", label: "silent" },
];
export const SOUND_OPTION_IDS = new Set(SOUND_OPTIONS.map((s) => s.id));

let _soundLoopId: ReturnType<typeof setInterval> | null = null;

function _soundRepeatMs() {
  return 2000;
}

// Browsers only allow sound after the user has clicked or tapped the page
// once. We "unlock" audio on the first gesture so reminders can play later,
// even when Hydraa is in a background tab.
let _ctx: AudioContext | null = null;
let _unlocked = false;
let _activeSource: AudioBufferSourceNode | null = null;
let _activeSoundAudio: HTMLAudioElement | null = null;
const _buffers = new Map<string, AudioBuffer>();
const _blockedListeners = new Set<() => void>();

function getAudioContext(): AudioContext | null {
  if (_ctx) return _ctx;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  try {
    _ctx = new Ctor();
  } catch {
    _ctx = null;
  }
  return _ctx;
}

async function loadBuffer(type: string): Promise<AudioBuffer | null> {
  const src = SOUND_FILE_BY_ID[type];
  if (!src) return null;
  const cached = _buffers.get(type);
  if (cached) return cached;
  const ctx = getAudioContext();
  if (!ctx) return null;
  const response = await fetch(src);
  const data = await response.arrayBuffer();
  const buffer = await ctx.decodeAudioData(data);
  _buffers.set(type, buffer);
  return buffer;
}

/** Loads a sound ahead of time so the first reminder plays instantly. */
export function preloadSound(type: string) {
  if (type === "none" || !_ctx) return;
  void loadBuffer(type).catch(() => undefined);
}

export function isSoundUnlocked() {
  return _unlocked;
}

/** Runs `listener` when the browser blocks a reminder sound. */
export function onSoundBlocked(listener: () => void) {
  _blockedListeners.add(listener);
  return () => {
    _blockedListeners.delete(listener);
  };
}

function reportBlocked() {
  _blockedListeners.forEach((listener) => listener());
}

/**
 * Call once at startup. The first click, tap or key press turns sound on
 * for the rest of the visit.
 */
export function installSoundUnlock(getSoundChoice: () => string) {
  const events = ["pointerdown", "touchend", "keydown"] as const;
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state !== "running") {
      void ctx.resume().catch(() => undefined);
    }
    // Prime the fallback <audio> element inside the gesture (needed on Safari).
    if (!_activeSoundAudio) _activeSoundAudio = new Audio();
    _activeSoundAudio.muted = true;
    void _activeSoundAudio.play().catch(() => undefined);
    _activeSoundAudio.pause();
    _activeSoundAudio.muted = false;

    _unlocked = true;
    preloadSound(getSoundChoice());
    events.forEach((name) =>
      window.removeEventListener(name, unlock, { capture: true }),
    );
  };
  events.forEach((name) =>
    window.addEventListener(name, unlock, { capture: true, passive: true }),
  );
  return () =>
    events.forEach((name) =>
      window.removeEventListener(name, unlock, { capture: true }),
    );
}

function playWithHtmlAudio(src: string, volume: number) {
  if (!_activeSoundAudio) {
    _activeSoundAudio = new Audio(src);
  } else if (!_activeSoundAudio.src.endsWith(src)) {
    _activeSoundAudio.src = src;
  }
  _activeSoundAudio.pause();
  _activeSoundAudio.currentTime = 0;
  _activeSoundAudio.volume = Math.max(0, Math.min(1, volume));
  const attempt = _activeSoundAudio.play();
  if (attempt) {
    attempt.catch((error: unknown) => {
      if ((error as { name?: string })?.name === "NotAllowedError") {
        reportBlocked();
      } else {
        console.error("Unable to play reminder sound:", error);
      }
    });
  }
}

export function playAssetSound(type: string, volume: number) {
  const src = SOUND_FILE_BY_ID[type];
  if (!src) return;

  const ctx = _ctx;
  const buffer = _buffers.get(type);

  // Preferred: Web Audio. Keeps working in background tabs once unlocked.
  if (ctx && ctx.state === "running" && buffer) {
    try {
      _activeSource?.stop();
    } catch {
      // Already stopped.
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = Math.max(0, Math.min(1, volume));
    source.connect(gain);
    gain.connect(ctx.destination);
    source.start();
    _activeSource = source;
    return;
  }

  if (ctx && ctx.state === "running" && !buffer) preloadSound(type);

  try {
    playWithHtmlAudio(src, volume);
  } catch (error) {
    console.error("Unable to play reminder sound:", error);
  }
}

export function isReminderSoundPlaying() {
  return _soundLoopId !== null;
}

export function startReminderSound(type: string, volume: number) {
  stopReminderSound();
  if (type === "none") return;

  playAssetSound(type, volume);

  _soundLoopId = setInterval(() => {
    playAssetSound(type, volume);
  }, _soundRepeatMs());
}

export function stopReminderSound() {
  if (_soundLoopId !== null) {
    clearInterval(_soundLoopId);
    _soundLoopId = null;
  }

  try {
    _activeSource?.stop();
  } catch {
    // Already stopped.
  }
  _activeSource = null;

  if (_activeSoundAudio) {
    _activeSoundAudio.pause();
    _activeSoundAudio.currentTime = 0;
  }
}

export function playTestSound(type: string, volume: number) {
  if (type === "none") return;
  playAssetSound(type, volume);
}
