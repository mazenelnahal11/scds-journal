/**
 * Uninformed (BFS, DFS, UCS) and Informed Heuristic (A*) Search
 * over the SCDS Journal Interdisciplinary Research Knowledge Graph.
 */

export interface ResearchNode {
  id: string;
  label: string;
  x: number;
  y: number;
}

export interface GraphEdge {
  to: string;
  cost: number;
  relation: string;
}

export interface SearchResult {
  algorithm: "BFS" | "DFS" | "UCS" | "A*";
  found: boolean;
  path: string[];
  pathLabels: string[];
  visitedOrder: string[];
  nodesExpanded: number;
  totalCost: number;
  heuristicNote?: string;
}

export const RESEARCH_GRAPH_NODES: ResearchNode[] = [
  { id: "ai-ml", label: "Artificial Intelligence & Machine Learning", x: 2, y: 4 },
  { id: "data-science", label: "Data Science & Big Data Analytics", x: 5, y: 5 },
  { id: "computer-vision", label: "Computer Vision & Graphics", x: 0, y: 2 },
  { id: "bioinformatics", label: "Bioinformatics & Computational Biology", x: 8, y: 6 },
  { id: "hci", label: "Human-Computer Interaction", x: 1, y: 0 },
  { id: "software-engineering", label: "Software Engineering & Systems", x: 4, y: 1 },
  { id: "cloud-computing", label: "Cloud & Edge Computing", x: 7, y: 2 },
  { id: "cybersecurity", label: "Cybersecurity & Privacy", x: 9, y: 0 },
];

const RAW_UNDIRECTED_EDGES: Array<[string, string, number, string]> = [
  ["ai-ml", "computer-vision", 3.0, "Deep visual representation learning"],
  ["ai-ml", "data-science", 3.5, "Statistical modeling & feature pipelines"],
  ["ai-ml", "hci", 4.5, "Human-centered AI & explainability"],
  ["ai-ml", "software-engineering", 4.2, "MLOps & AI-assisted code synthesis"],
  ["computer-vision", "hci", 2.5, "AR/VR & interactive visual interfaces"],
  ["data-science", "bioinformatics", 3.5, "Genomic & clinical cohort analytics"],
  ["data-science", "cloud-computing", 3.8, "Distributed lakehouse & stream compute"],
  ["data-science", "software-engineering", 4.5, "Data-intensive backend engineering"],
  ["hci", "software-engineering", 3.5, "Usability engineering & frontend architecture"],
  ["software-engineering", "cloud-computing", 3.5, "Microservices & container orchestration"],
  ["software-engineering", "cybersecurity", 5.5, "Secure SDLC & static analysis"],
  ["cloud-computing", "cybersecurity", 3.2, "Zero-trust cloud & edge network defense"],
  ["cloud-computing", "bioinformatics", 4.8, "High-throughput cloud bioinformatics"],
];

export function buildResearchGraph(): Map<string, GraphEdge[]> {
  const adj = new Map<string, GraphEdge[]>();
  for (const node of RESEARCH_GRAPH_NODES) adj.set(node.id, []);
  for (const [a, b, cost, relation] of RAW_UNDIRECTED_EDGES) {
    adj.get(a)?.push({ to: b, cost, relation });
    adj.get(b)?.push({ to: a, cost, relation });
  }
  return adj;
}

const NODE_MAP = new Map(RESEARCH_GRAPH_NODES.map((n) => [n.id, n]));

/** Admissible Euclidean heuristic h(n) <= true edge cost along every edge. */
export function researchHeuristic(fromId: string, goalId: string): number {
  const a = NODE_MAP.get(fromId);
  const b = NODE_MAP.get(goalId);
  if (!a || !b) return 0;
  return Number(Math.hypot(a.x - b.x, a.y - b.y).toFixed(3));
}

function pathCost(graph: Map<string, GraphEdge[]>, path: string[]): number {
  let total = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const edge = graph.get(path[i])?.find((e) => e.to === path[i + 1]);
    total += edge ? edge.cost : 0;
  }
  return Number(total.toFixed(2));
}

function toLabels(path: string[]): string[] {
  return path.map((id) => NODE_MAP.get(id)?.label ?? id);
}

/** Breadth-First Search (shortest path in number of hops). */
export function runBFS(startId: string, goalId: string, graph = buildResearchGraph()): SearchResult {
  const queue: Array<{ node: string; path: string[] }> = [{ node: startId, path: [startId] }];
  const visited = new Set<string>([startId]);
  const visitedOrder: string[] = [];

  while (queue.length > 0) {
    const current = queue.shift()!;
    visitedOrder.push(current.node);
    if (current.node === goalId) {
      return {
        algorithm: "BFS",
        found: true,
        path: current.path,
        pathLabels: toLabels(current.path),
        visitedOrder,
        nodesExpanded: visitedOrder.length,
        totalCost: pathCost(graph, current.path),
      };
    }
    for (const edge of graph.get(current.node) ?? []) {
      if (!visited.has(edge.to)) {
        visited.add(edge.to);
        queue.push({ node: edge.to, path: [...current.path, edge.to] });
      }
    }
  }
  return { algorithm: "BFS", found: false, path: [], pathLabels: [], visitedOrder, nodesExpanded: visitedOrder.length, totalCost: 0 };
}

/** Depth-First Search (explores deep chains first). */
export function runDFS(startId: string, goalId: string, graph = buildResearchGraph()): SearchResult {
  const stack: Array<{ node: string; path: string[] }> = [{ node: startId, path: [startId] }];
  const visited = new Set<string>();
  const visitedOrder: string[] = [];

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (visited.has(current.node)) continue;
    visited.add(current.node);
    visitedOrder.push(current.node);
    if (current.node === goalId) {
      return {
        algorithm: "DFS",
        found: true,
        path: current.path,
        pathLabels: toLabels(current.path),
        visitedOrder,
        nodesExpanded: visitedOrder.length,
        totalCost: pathCost(graph, current.path),
      };
    }
    const neighbors = [...(graph.get(current.node) ?? [])].reverse();
    for (const edge of neighbors) {
      if (!visited.has(edge.to)) {
        stack.push({ node: edge.to, path: [...current.path, edge.to] });
      }
    }
  }
  return { algorithm: "DFS", found: false, path: [], pathLabels: [], visitedOrder, nodesExpanded: visitedOrder.length, totalCost: 0 };
}

/** Uniform-Cost Search (minimum cumulative edge weight g(n)). */
export function runUCS(startId: string, goalId: string, graph = buildResearchGraph()): SearchResult {
  const frontier: Array<{ node: string; g: number; path: string[] }> = [{ node: startId, g: 0, path: [startId] }];
  const bestCost = new Map<string, number>([[startId, 0]]);
  const visitedOrder: string[] = [];

  while (frontier.length > 0) {
    frontier.sort((a, b) => a.g - b.g);
    const current = frontier.shift()!;
    if (current.g > (bestCost.get(current.node) ?? Infinity)) continue;
    visitedOrder.push(current.node);
    if (current.node === goalId) {
      return {
        algorithm: "UCS",
        found: true,
        path: current.path,
        pathLabels: toLabels(current.path),
        visitedOrder,
        nodesExpanded: visitedOrder.length,
        totalCost: Number(current.g.toFixed(2)),
      };
    }
    for (const edge of graph.get(current.node) ?? []) {
      const nextG = current.g + edge.cost;
      if (nextG < (bestCost.get(edge.to) ?? Infinity)) {
        bestCost.set(edge.to, nextG);
        frontier.push({ node: edge.to, g: nextG, path: [...current.path, edge.to] });
      }
    }
  }
  return { algorithm: "UCS", found: false, path: [], pathLabels: [], visitedOrder, nodesExpanded: visitedOrder.length, totalCost: 0 };
}

/** A* Heuristic Search (minimizes f(n) = g(n) + h(n) with admissible Euclidean heuristic). */
export function runAStar(startId: string, goalId: string, graph = buildResearchGraph()): SearchResult {
  const startH = researchHeuristic(startId, goalId);
  const frontier: Array<{ node: string; g: number; f: number; path: string[] }> = [
    { node: startId, g: 0, f: startH, path: [startId] },
  ];
  const bestG = new Map<string, number>([[startId, 0]]);
  const visitedOrder: string[] = [];

  while (frontier.length > 0) {
    frontier.sort((a, b) => a.f - b.f || a.g - b.g);
    const current = frontier.shift()!;
    if (current.g > (bestG.get(current.node) ?? Infinity)) continue;
    visitedOrder.push(current.node);
    if (current.node === goalId) {
      return {
        algorithm: "A*",
        found: true,
        path: current.path,
        pathLabels: toLabels(current.path),
        visitedOrder,
        nodesExpanded: visitedOrder.length,
        totalCost: Number(current.g.toFixed(2)),
        heuristicNote: `Admissible semantic Euclidean distance h(start, goal) = ${startH}`,
      };
    }
    for (const edge of graph.get(current.node) ?? []) {
      const nextG = current.g + edge.cost;
      if (nextG < (bestG.get(edge.to) ?? Infinity)) {
        bestG.set(edge.to, nextG);
        const h = researchHeuristic(edge.to, goalId);
        frontier.push({ node: edge.to, g: nextG, f: nextG + h, path: [...current.path, edge.to] });
      }
    }
  }
  return { algorithm: "A*", found: false, path: [], pathLabels: [], visitedOrder, nodesExpanded: visitedOrder.length, totalCost: 0 };
}

export function compareSearchAlgorithms(startId: string, goalId: string) {
  const graph = buildResearchGraph();
  return {
    startId,
    goalId,
    nodes: RESEARCH_GRAPH_NODES,
    edges: RAW_UNDIRECTED_EDGES.map(([from, to, cost, relation]) => ({ from, to, cost, relation })),
    results: [
      runBFS(startId, goalId, graph),
      runDFS(startId, goalId, graph),
      runUCS(startId, goalId, graph),
      runAStar(startId, goalId, graph),
    ],
  };
}
