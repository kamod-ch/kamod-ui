import {
  DEFAULT_MAX_CHILDREN_PER_NODE,
  DEFAULT_MAX_TOTAL_NODES,
  DEFAULT_MAX_TREE_DEPTH,
} from "../constants";

export type KamodOpenUISecurityPolicy = {
  maxTreeDepth?: number;
  maxChildrenPerNode?: number;
  maxTotalNodes?: number;
};

export type ResolvedSecurityPolicy = {
  maxTreeDepth: number;
  maxChildrenPerNode: number;
  maxTotalNodes: number;
};

export function resolveSecurityPolicy(
  policy: KamodOpenUISecurityPolicy = {},
): ResolvedSecurityPolicy {
  return {
    maxTreeDepth: policy.maxTreeDepth ?? DEFAULT_MAX_TREE_DEPTH,
    maxChildrenPerNode: policy.maxChildrenPerNode ?? DEFAULT_MAX_CHILDREN_PER_NODE,
    maxTotalNodes: policy.maxTotalNodes ?? DEFAULT_MAX_TOTAL_NODES,
  };
}

export type TreeLimitViolation =
  | { code: "max_children"; count: number; limit: number }
  | { code: "max_depth"; depth: number; limit: number }
  | { code: "max_nodes"; count: number; limit: number };

/**
 * Lightweight structural guard for host-side validation of parsed trees.
 * OpenUI schema validation remains the primary gate; this enforces aggregate limits.
 */
export function checkChildrenLimit(
  children: unknown[] | undefined,
  policy: ResolvedSecurityPolicy,
): TreeLimitViolation | null {
  if (!children) return null;
  if (children.length > policy.maxChildrenPerNode) {
    return {
      code: "max_children",
      count: children.length,
      limit: policy.maxChildrenPerNode,
    };
  }
  return null;
}

export function assertWithinChildrenLimit(
  children: unknown[] | undefined,
  policy: ResolvedSecurityPolicy,
): unknown[] {
  const violation = checkChildrenLimit(children, policy);
  if (violation) {
    return (children ?? []).slice(0, policy.maxChildrenPerNode);
  }
  return children ?? [];
}

type ResolvedElement = {
  type: "element";
  typeName: string;
  props: Record<string, unknown>;
};

/**
 * Counting rules for the resolved element tree:
 * - The root element is one node at depth 1.
 * - Each appearance counts. A statement used twice is two nodes and two child
 *   slots; the walk backtracks so a shared object is counted at every parent.
 * - Names that are still unresolved are absent and are not nodes.
 * - Tabs and Accordion are one node each. Item objects are not nodes. Each
 *   panel `content` array is its own child list, and those elements sit one
 *   level deeper than the container.
 */
export type TreeMeasurement = {
  nodes: number;
  depth: number;
  violation: TreeLimitViolation | null;
  component?: string;
};

function isResolvedElement(value: unknown): value is ResolvedElement {
  if (!value || typeof value !== "object") return false;
  const node = value as Partial<ResolvedElement>;
  return (
    node.type === "element" &&
    typeof node.typeName === "string" &&
    !!node.props &&
    typeof node.props === "object"
  );
}

function collectChildLists(value: unknown, lists: ResolvedElement[][]): void {
  if (isResolvedElement(value)) return;
  if (Array.isArray(value)) {
    const elements: ResolvedElement[] = [];
    for (const item of value) {
      if (isResolvedElement(item)) elements.push(item);
      else if (item && typeof item === "object") collectChildLists(item, lists);
    }
    if (elements.length > 0) lists.push(elements);
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const child of Object.values(value as Record<string, unknown>)) {
    if (isResolvedElement(child)) lists.push([child]);
    else collectChildLists(child, lists);
  }
}

export function measureResolvedTree(
  root: unknown,
  policy: ResolvedSecurityPolicy,
): TreeMeasurement {
  const state: TreeMeasurement = { nodes: 0, depth: 0, violation: null };

  const visit = (node: ResolvedElement, depth: number, trail: Set<ResolvedElement>) => {
    if (trail.has(node)) {
      state.nodes += 1;
      if (!state.violation && state.nodes > policy.maxTotalNodes) {
        state.violation = { code: "max_nodes", count: state.nodes, limit: policy.maxTotalNodes };
        state.component = node.typeName;
      }
      return;
    }

    trail.add(node);
    state.nodes += 1;
    state.depth = Math.max(state.depth, depth);
    if (!state.violation && depth > policy.maxTreeDepth) {
      state.violation = { code: "max_depth", depth, limit: policy.maxTreeDepth };
      state.component = node.typeName;
    }
    if (!state.violation && state.nodes > policy.maxTotalNodes) {
      state.violation = { code: "max_nodes", count: state.nodes, limit: policy.maxTotalNodes };
      state.component = node.typeName;
    }

    const lists: ResolvedElement[][] = [];
    collectChildLists(node.props, lists);
    for (const list of lists) {
      if (!state.violation && list.length > policy.maxChildrenPerNode) {
        state.violation = {
          code: "max_children",
          count: list.length,
          limit: policy.maxChildrenPerNode,
        };
        state.component = node.typeName;
      }
      for (const child of list) visit(child, depth + 1, trail);
    }
    trail.delete(node);
  };

  if (isResolvedElement(root)) visit(root, 1, new Set());
  return state;
}
