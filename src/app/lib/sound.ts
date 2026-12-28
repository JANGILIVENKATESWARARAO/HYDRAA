// ─── Sound System ────────────────────────────────────────────────────────────

export const SOUND_FILE_BY_ID = Object.fromEntries(
  Object.entries(
    import.meta.glob("../assets/sounds/*.{mp3,wav,ogg,m4a}", {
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

let _activeSoundAudio: HTMLAudioElement | null = null;

export function playAssetSound(type: string, volume: number) {
  const src = SOUND_FILE_BY_ID[type];
  if (!src) return;

  try {
    if (!_activeSoundAudio) {
      _activeSoundAudio = new Audio(src);
    } else if (_activeSoundAudio.src !== src) {
      _activeSoundAudio.src = src;
    }

    _activeSoundAudio.pause();
    _activeSoundAudio.currentTime = 0;

    _activeSoundAudio.volume = Math.max(0, Math.min(1, volume));

    void _activeSoundAudio.play();
  } catch (error) {
    console.error("Unable to play reminder sound:", error);
  }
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

  if (_activeSoundAudio) {
    _activeSoundAudio.pause();
    _activeSoundAudio.currentTime = 0;
  }
}

export function playTestSound(type: string, volume: number) {
  if (type === "none") return;
  playAssetSound(type, volume);
}
