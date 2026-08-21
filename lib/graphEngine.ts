// Graph / network detection — FR-4.
//
// A lightweight adjacency-list graph (no external graph DB needed for the
// MVP). Links staff, accounts, and beneficiaries; surfaces clusters reached
// from a given node within a small hop limit, which is what "funds routed
// to linked parties" looks like structurally. Pure graph traversal — no
// model, no learning, fully deterministic and replayable.

import { GraphEdge, GraphScoreResult } from "./types";

interface AdjacencyEntry {
  neighbor: string;
  relationship: GraphEdge["relationship"];
  weight: number;
}

function buildAdjacency(edges: GraphEdge[]): Map<string, AdjacencyEntry[]> {
  const adjacency = new Map<string, AdjacencyEntry[]>();
  const add = (from: string, to: string, relationship: GraphEdge["relationship"], weight: number) => {
    if (!adjacency.has(from)) adjacency.set(from, []);
    adjacency.get(from)!.push({ neighbor: to, relationship, weight });
  };
  for (const edge of edges) {
    // Treat linkage as undirected for traversal purposes — an association
    // is suspicious regardless of which record lists it first.
    add(edge.from, edge.to, edge.relationship, edge.weight);
    add(edge.to, edge.from, edge.relationship, edge.weight);
  }
  return adjacency;
}

const MAX_HOPS = 3;

// Breadth-first traversal from a starting node (typically the actor under
// review), collecting every edge within MAX_HOPS. Returns both the raw
// edges found (for the evidence bundle) and a suspicion score derived from
// their combined weight, decayed by hop distance so a direct link counts
// more than a link found three hops away.
export function scoreGraphLinkage(
  startNode: string,
  allEdges: GraphEdge[]
): GraphScoreResult {
  const adjacency = buildAdjacency(allEdges);
  const visited = new Set<string>([startNode]);
  const foundEdges: GraphEdge[] = [];
  let weightedScore = 0;

  let frontier: string[] = [startNode];
  for (let hop = 1; hop <= MAX_HOPS && frontier.length > 0; hop++) {
    const next: string[] = [];
    const decay = 1 / hop; // direct links (hop 1) count fully; further hops decay
    for (const node of frontier) {
      const neighbors = adjacency.get(node) ?? [];
      for (const { neighbor, relationship, weight } of neighbors) {
        const edgeKey = `${node}->${neighbor}`;
        const alreadyRecorded = foundEdges.some(
          (e) =>
            (e.from === node && e.to === neighbor) || (e.from === neighbor && e.to === node)
        );
        if (!alreadyRecorded) {
          foundEdges.push({ from: node, to: neighbor, relationship, weight });
          weightedScore += weight * decay;
        }
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          next.push(neighbor);
        }
      }
    }
    frontier = next;
  }

  const clusterSuspicionScore = Math.round(Math.min(100, weightedScore * 60));

  const narrativeHint =
    foundEdges.length === 0
      ? `No graph linkages found from ${startNode} within ${MAX_HOPS} hops.`
      : `${startNode} is connected to ${foundEdges.length} linked node(s) within ${MAX_HOPS} hops: ` +
        foundEdges
          .map((e) => `${e.from}→${e.to} (${e.relationship}, weight ${e.weight})`)
          .join("; ");

  return { clusterSuspicionScore, edges: foundEdges, narrativeHint };
}
