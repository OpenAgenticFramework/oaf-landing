// Turns diagram content into a render tree: edges inserted between chained items, and every node
// and edge numbered in data-flow order (the order reveal-steps brings them in).
import type { DiagramData } from '../types';

type Item = DiagramData['items'][number];
type NodeData = Extract<Item, { kind: 'node' }>;
type GroupData = Extract<Item, { kind: 'group' }>;

export type Axis = 'row' | 'column';

export interface RNode extends NodeData {
  type: 'node';
  i: number;
}
export interface REdge {
  type: 'edge';
  i: number;
}
export interface RGroup {
  type: 'group';
  label?: string;
  dir: Axis;
  framed: boolean;
  narrow: 'stack' | 'beside';
  children: RChild[];
}
export type RChild = RNode | REdge | RGroup;

export function buildDiagram(items: DiagramData['items']): { children: RChild[]; hasBeside: boolean } {
  let i = 0;
  let hasBeside = false;

  const walk = (list: ReadonlyArray<Item | GroupData['items'][number]>, chain: boolean): RChild[] => {
    const out: RChild[] = [];
    list.forEach((item, k) => {
      if (chain && k > 0) out.push({ type: 'edge', i: i++ });
      if (item.kind === 'node') {
        out.push({ ...item, type: 'node', i: i++ });
      } else {
        if (item.narrow === 'beside') hasBeside = true;
        out.push({
          type: 'group',
          label: item.label,
          dir: item.direction,
          framed: item.framed,
          narrow: item.narrow,
          children: walk(item.items, item.chain),
        });
      }
    });
    return out;
  };

  return { children: walk(items, true), hasBeside };
}
