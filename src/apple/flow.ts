// Diagram entries in render order: nodes and edges carry their place in the data flow (`i`),
// which sets when each appears.
export interface FlowNode {
  title: string;
  sub?: string;
  key: boolean;
  runs: number;
  cycle?: string[];
}

export type Entry =
  | { type: 'edge'; i: number }
  | { type: 'node'; i: number; node: FlowNode }
  | {
      type: 'group';
      label?: string;
      direction: 'row' | 'column';
      narrow: 'stack' | 'beside';
      framed: boolean;
      par: boolean;
      children: Entry[];
    };
