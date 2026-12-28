export type ReadingKind = 'problem' | 'blog' | 'comment';
export interface SymbolRef {
  hint: string;
  build: () => Node;
}
// DOM anchors never cross the provider boundary. Keep the original index even for a fixed heading.
export interface Row {
  text: string;
  symbols: SymbolRef[];
  first: ChildNode;
  after: ChildNode;
  fixedHeading: boolean;
  parts: string[];
}
export interface Item {
  id: string;
  text: string;
  symbols: Record<string, string>;
}
export type Batch = { row: Row; index: number; item: Item }[];
