import { SOUND_KEY, SOUND_DEFAULTS_KEY } from '../../core/config';
import { type Sounds } from '../../core/records';
import { storage } from '../../core/storage';
import { owned, button } from '../../utils/dom';

import { bundledSounds } from './bundled';
export function rememberBundledSounds() {
  if (!bundledSounds.ac && !bundledSounds.other) return;
  try {
    if (storage.get(SOUND_DEFAULTS_KEY, null)?.id !== bundledSounds.id)
      storage.set(SOUND_DEFAULTS_KEY, bundledSounds);
  } catch {
    /* The clips can still play from the personal script. */
  }
}
export function savedSounds() {
  const defaults: Sounds = bundledSounds.id ? bundledSounds : storage.get(SOUND_DEFAULTS_KEY, {}) || {};
  const user: Sounds = storage.get(SOUND_KEY, {}) || {};
  const sounds: Sounds = { enabled: user.enabled };
  for (const key of ['ac', 'other'] as const) {
    sounds[key] = user[key] || defaults[key];
    const nameKey = key === 'ac' ? 'acName' : 'otherName';
    sounds[nameKey] =
      (user[key] && user[nameKey]) || (sounds[key] === defaults[key] ? defaults[nameKey] : undefined);
  }
  return sounds;
}
let soundContext: AudioContext, playingSound: AudioBufferSourceNode | null;
export function unlockSound() {
  soundContext ??= new AudioContext();
  return soundContext.resume();
}
function decodeSound(data: string) {
  const bytes = Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), (ch) => ch.charCodeAt(0));
  return soundContext.decodeAudioData(bytes.buffer);
}
export async function playVerdictSound(data: string, fallback?: string) {
  await unlockSound();
  let clip;
  try {
    clip = await decodeSound(data);
  } catch (error) {
    if (!fallback || data === fallback) throw error;
    clip = await decodeSound(fallback);
  }
  if (playingSound) playingSound.stop();
  const sound = soundContext.createBufferSource();
  sound.buffer = clip;
  sound.connect(soundContext.destination);
  sound.onended = () => {
    if (playingSound === sound) playingSound = null;
  };
  playingSound = sound;
  sound.start(0, 0, clip.duration);
}
export function readSound(file?: File) {
  if (!file) return Promise.resolve('');
  if (file.size > 2_000_000) return Promise.reject(new Error('请选择不超过 2 MB 的音频。'));
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('读取音频失败。'));
    reader.readAsDataURL(file);
  });
}
export function playResultSound(cell: HTMLElement, clip: string, fallback: string, played: () => void) {
  const retry = owned(button('播放音效', 'cfds-verdict-audio'));
  let starting = false;
  function show(label: string) {
    retry.textContent = label;
    if (!retry.isConnected) cell.append(retry);
  }
  async function start() {
    // A resume request can remain pending until the user clicks the results page.
    if (starting) {
      unlockSound().catch(() => {});
      return;
    }
    starting = true;
    try {
      const playback = playVerdictSound(clip, fallback);
      if (soundContext?.state !== 'running') show('播放音效');
      await playback;
      retry.remove();
      played();
    } catch {
      show('重试音效');
    } finally {
      starting = false;
    }
  }
  retry.addEventListener('click', start);
  start();
}
