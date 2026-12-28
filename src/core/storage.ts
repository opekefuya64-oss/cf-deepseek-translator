import {
  KEY,
  MODEL,
  CACHE,
  LUOGU_CACHE_KEY,
  STYLE_KEY,
  NIGHT_KEY,
  THEME_KEY,
  IDE_DRAFT_KEY,
  IDE_LANG_KEY,
  IDE_LANGS_CACHE_KEY,
  IDE_FONT_SIZE_KEY,
  IDE_TRANSFER_KEY,
  SOUND_KEY,
  SOUND_DEFAULTS_KEY,
} from './config';
import {
  type Language,
  type Draft,
  type Transfer,
  type Sounds,
  type Style,
  type LuoguEntry,
  type TranslationData,
} from './records';
// One typed boundary for existing manager values. Domain readers validate legacy shapes.
interface Values {
  [KEY]: string;
  [MODEL]: string;
  [STYLE_KEY]: Style | 'emphasized' | 'original';
  [THEME_KEY]: string;
  [NIGHT_KEY]: boolean;
  [CACHE]: [string, TranslationData][];
  [LUOGU_CACHE_KEY]: [string, LuoguEntry][];
  [IDE_DRAFT_KEY]: Record<string, Draft>;
  [IDE_LANG_KEY]: string;
  [IDE_LANGS_CACHE_KEY]: { time: number; items: Language[] };
  [IDE_FONT_SIZE_KEY]: number;
  [IDE_TRANSFER_KEY]: Transfer;
  [SOUND_KEY]: Sounds;
  [SOUND_DEFAULTS_KEY]: Sounds;
  'cfds.glass.light.v1': Record<string, unknown>;
  'cfds.glass.dark.v1': Record<string, unknown>;
}
function webStore(area: 'sessionStorage' | 'localStorage') {
  return {
    getItem(key: string) {
      try {
        return window[area].getItem(key);
      } catch {
        return null;
      }
    },
    json<T>(key: string): T | null {
      try {
        return JSON.parse(this.getItem(key) ?? 'null') as T | null;
      } catch {
        return null;
      }
    },
    setItem(key: string, value: string) {
      try {
        window[area].setItem(key, value);
        return true;
      } catch {
        return false;
      }
    },
    removeItem(key: string) {
      try {
        window[area].removeItem(key);
      } catch {
        /* Storage may be disabled. */
      }
    },
  };
}
function read<K extends keyof Values, D extends Values[K] | null>(key: K, fallback: D): Values[K] | D {
  return GM_getValue(key, fallback) as Values[K] | D;
}
export const storage = {
  // Read-modify-write operations must not turn a transient read failure into a reset.
  read,
  get<K extends keyof Values, D extends Values[K] | null>(key: K, fallback: D): Values[K] | D {
    try {
      return read(key, fallback);
    } catch {
      return fallback;
    }
  },
  set<K extends keyof Values>(key: K, value: Values[K]) {
    GM_setValue(key, value);
  },
  delete(key: keyof Values) {
    GM_deleteValue(key);
  },
  session: webStore('sessionStorage'),
  local: webStore('localStorage'),
};
