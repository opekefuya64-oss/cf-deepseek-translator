import { type ReadingKind, type Item } from '../types';
export interface TranslationRequest {
  items: Item[];
  key: string;
  selected: string;
  kind: ReadingKind;
}
export interface TranslationProvider {
  readonly id: string;
  translate(request: TranslationRequest, signal: AbortSignal): Promise<unknown>;
}
