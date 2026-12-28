declare function GM_getValue(key: string, fallback: unknown): unknown;
declare function GM_setValue(key: string, value: unknown): void;
declare function GM_deleteValue(key: string): void;
declare function GM_registerMenuCommand(name: string, handler: () => void): void;
declare const GM: { setClipboard(text: string, mode: 'text'): Promise<void> };
interface GMRequest {
  abort(): void;
}
declare function GM_xmlhttpRequest(options: {
  method: 'GET' | 'POST';
  url: string;
  anonymous: true;
  redirect: 'follow' | 'error';
  headers: Record<string, string>;
  data?: string;
  timeout?: number;
  onload(response: { status: number; responseText: string }): void;
  onerror(): void;
  ontimeout(): void;
  onabort(): void;
}): GMRequest;
interface Navigator {
  readonly deviceMemory?: number;
}
declare module '*.css' {
  const text: string;
  export default text;
}
declare module '*.wav' {
  const audio: string;
  export default audio;
}
declare module '*.mp3' {
  const audio: string;
  export default audio;
}
