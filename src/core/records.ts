export interface Language {
  id: string;
  name: string;
}
export interface Draft {
  code: string;
  lang: string;
  updatedAt: number;
}
export interface Transfer {
  target: 'submit' | 'customtest';
  path: string;
  scope: string;
  lang: string;
  code: string;
  input?: string;
  time: number;
}
export interface Sounds {
  enabled?: boolean;
  id?: string;
  ac?: string;
  other?: string;
  acName?: string;
  otherName?: string;
}
export interface Style {
  bold: boolean;
  framed: boolean;
}
export interface LuoguStatus {
  exists: boolean;
  hasZh: boolean;
}
export type LuoguEntry = LuoguStatus & { at: number };
export type TranslationData = Record<string, string>;
export interface PendingVerdict {
  scope: string;
  handle: string;
  previous: number;
  contest?: string;
  index?: string;
  from: string;
  time: number;
  id?: string;
}
