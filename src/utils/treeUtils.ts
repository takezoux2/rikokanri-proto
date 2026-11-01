import type { RikoNode } from "@/types/riko";

/**
 * チームノードの子要素すべてがOK状態かどうかを判定する
 * 子要素が1つ以上存在し、かつ直下の子要素すべてが isOk === true の場合に true
 */
export function areAllChildrenOk(node: RikoNode): boolean {
  if (node.type === "member") {
    return true;
  }
  if (node.children.length === 0) {
    return false;
  }
  return node.children.every((child) => child.approval.isOk);
}

/**
 * 子要素の未完了に伴って親チームのOK状態を自動的に整合させる（ボトムアップ再計算）
 */
export function reconcileTreeApprovals(nodes: RikoNode[]): RikoNode[] {
  return nodes.map((node) => {
    if (node.type === "member") {
      return node;
    }
    const reconciledChildren = reconcileTreeApprovals(node.children);
    const updatedNode: RikoNode = {
      ...node,
      children: reconciledChildren,
    };
    if (updatedNode.approval.isOk && !areAllChildrenOk(updatedNode)) {
      return {
        ...updatedNode,
        approval: { isOk: false },
      };
    }
    return updatedNode;
  });
}

/**
 * IDでノードを検索する
 */
export function findNodeById(
  nodes: RikoNode[],
  nodeId: string,
): RikoNode | undefined {
  for (const node of nodes) {
    if (node.id === nodeId) {
      return node;
    }
    if (node.children.length > 0) {
      const found = findNodeById(node.children, nodeId);
      if (found) {
        return found;
      }
    }
  }
  return undefined;
}

/**
 * 特定のノードへのパンくずパス（ルートからのノード配列）を取得する
 */
export function getNodePath(
  nodes: RikoNode[],
  targetId: string,
  currentPath: RikoNode[] = [],
): RikoNode[] | null {
  for (const node of nodes) {
    const nextPath = [...currentPath, node];
    if (node.id === targetId) {
      return nextPath;
    }
    if (node.children.length > 0) {
      const found = getNodePath(node.children, targetId, nextPath);
      if (found) {
        return found;
      }
    }
  }
  return null;
}

/**
 * ID指定でノードを更新し、ツリー全体の承認整合性を再計算する
 */
export function updateNodeInTree(
  nodes: RikoNode[],
  nodeId: string,
  updater: (node: RikoNode) => RikoNode,
): RikoNode[] {
  const mapNodes = (list: RikoNode[]): RikoNode[] =>
    list.map((node) => {
      if (node.id === nodeId) {
        return updater(node);
      }
      if (node.children.length > 0) {
        return {
          ...node,
          children: mapNodes(node.children),
        };
      }
      return node;
    });

  return reconcileTreeApprovals(mapNodes(nodes));
}

/**
 * 指定した親チームノードに子ノードを追加する
 */
export function addChildToNode(
  nodes: RikoNode[],
  parentId: string,
  newChild: RikoNode,
): RikoNode[] {
  return updateNodeInTree(nodes, parentId, (parent) => {
    if (parent.type !== "team") {
      return parent;
    }
    return {
      ...parent,
      children: [...parent.children, newChild],
    };
  });
}

/**
 * 指定したノードをツリーから削除する
 */
export function deleteNodeFromTree(
  nodes: RikoNode[],
  targetId: string,
): RikoNode[] {
  const filterNodes = (list: RikoNode[]): RikoNode[] =>
    list
      .filter((node) => node.id !== targetId)
      .map((node) => ({
        ...node,
        children: filterNodes(node.children),
      }));

  return reconcileTreeApprovals(filterNodes(nodes));
}

/**
 * ツリー全体の統計情報（全ノード数、OKノード数、チーム数、メンバーノード数）を計算する
 */
export function getTreeStats(nodes: RikoNode[]): {
  totalNodes: number;
  okNodes: number;
  teamCount: number;
  okTeamCount: number;
  memberCount: number;
  okMemberCount: number;
  readyForTeamApprovalCount: number;
} {
  let totalNodes = 0;
  let okNodes = 0;
  let teamCount = 0;
  let okTeamCount = 0;
  let memberCount = 0;
  let okMemberCount = 0;
  let readyForTeamApprovalCount = 0;

  const traverse = (list: RikoNode[]) => {
    for (const node of list) {
      totalNodes += 1;
      if (node.approval.isOk) {
        okNodes += 1;
      }
      if (node.type === "team") {
        teamCount += 1;
        if (node.approval.isOk) {
          okTeamCount += 1;
        } else if (areAllChildrenOk(node)) {
          readyForTeamApprovalCount += 1;
        }
      } else {
        memberCount += 1;
        if (node.approval.isOk) {
          okMemberCount += 1;
        }
      }
      if (node.children.length > 0) {
        traverse(node.children);
      }
    }
  };

  traverse(nodes);
  return {
    totalNodes,
    okNodes,
    teamCount,
    okTeamCount,
    memberCount,
    okMemberCount,
    readyForTeamApprovalCount,
  };
}

export interface FlattenedNode {
  node: RikoNode;
  path: RikoNode[];
  depth: number;
}

/**
 * ツリー内の全ノードを階層パス付きでフラットな配列に変換する
 */
export function flattenTreeWithPaths(
  nodes: RikoNode[],
  parentPath: RikoNode[] = [],
  depth = 0,
): FlattenedNode[] {
  const result: FlattenedNode[] = [];
  for (const node of nodes) {
    const currentPath = [...parentPath, node];
    result.push({ node, path: currentPath, depth });
    if (node.children.length > 0) {
      result.push(
        ...flattenTreeWithPaths(node.children, currentPath, depth + 1),
      );
    }
  }
  return result;
}

export interface EffectiveDueDate {
  dueDate: string;
  isInherited: boolean;
  sourceName: string;
}

/**
 * 親ノードのパス（ルートから親まで）と案件全体の期限から、継承される期限を計算する
 */
export function resolveInheritedDueDate(
  ancestorPath: RikoNode[],
  taskDueDate: string,
): { dueDate: string; sourceName: string } {
  for (let i = ancestorPath.length - 1; i >= 0; i -= 1) {
    const ancestor = ancestorPath[i];
    if (ancestor.dueDate) {
      return {
        dueDate: ancestor.dueDate,
        sourceName: ancestor.name,
      };
    }
  }
  return {
    dueDate: taskDueDate,
    sourceName: "全体",
  };
}

/**
 * ルートから対象ノードまでのパスと案件全体の期限から、対象ノードの有効期限を計算する
 */
export function resolveEffectiveDueDate(
  path: RikoNode[],
  taskDueDate: string,
): EffectiveDueDate {
  const target = path[path.length - 1];
  if (target?.dueDate) {
    return {
      dueDate: target.dueDate,
      isInherited: false,
      sourceName: target.name,
    };
  }
  const inherited = resolveInheritedDueDate(path.slice(0, -1), taskDueDate);
  return {
    dueDate: inherited.dueDate,
    isInherited: true,
    sourceName: inherited.sourceName,
  };
}

/**
 * 既存のツリー構造をテンプレートとして複製する（承認状態やメモ、個別期限はリセット）
 */
export function cloneTreeStructure(
  nodes: RikoNode[],
  keepAdditionalDescription = false,
): RikoNode[] {
  let counter = 0;
  const cloneList = (list: RikoNode[]): RikoNode[] =>
    list.map((node) => {
      counter += 1;
      return {
        id: `node-${Date.now()}-${counter}-${Math.random().toString(36).slice(2, 6)}`,
        name: node.name,
        type: node.type,
        additionalDescription: keepAdditionalDescription
          ? node.additionalDescription
          : "",
        assignedUserIds: [...node.assignedUserIds],
        approval: { isOk: false },
        memos: [],
        children: cloneList(node.children),
      };
    });

  return cloneList(nodes);
}

/**
 * 今日の日付を YYYY-MM-DD 形式で取得する
 */
export function getTodayDateString(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * 指定された期限日が期限超過かどうかを判定する（YYYY-MM-DD 文字列比較）
 */
export function isDueDateOverdue(
  dueDate: string | undefined,
  today = getTodayDateString(),
): boolean {
  if (!dueDate) return false;
  return dueDate < today;
}

/**
 * ノード自身またはその配下（子孫）に指定ユーザーが割り当てられているかを判定する
 */
export function isNodeRelatedToUser(node: RikoNode, userId: string): boolean {
  if (node.assignedUserIds.includes(userId)) {
    return true;
  }
  return node.children.some((child) => isNodeRelatedToUser(child, userId));
}

/**
 * 指定ユーザーと無関係な（自身にも子孫にも自分が含まれない）折りたたみ可能ノードのID一覧を取得する
 */
export function getUnrelatedCollapsibleNodeIds(
  nodes: RikoNode[],
  userId: string,
): string[] {
  const ids: string[] = [];
  const traverse = (list: RikoNode[]) => {
    for (const node of list) {
      if (node.children.length > 0) {
        if (!isNodeRelatedToUser(node, userId)) {
          ids.push(node.id);
        }
        traverse(node.children);
      }
    }
  };
  traverse(nodes);
  return ids;
}

/**
 * 子要素を持つすべてのノードのIDを収集する（全折りたたみ用）
 */
export function getAllCollapsibleNodeIds(nodes: RikoNode[]): string[] {
  const ids: string[] = [];
  const traverse = (list: RikoNode[]) => {
    for (const node of list) {
      if (node.children.length > 0) {
        ids.push(node.id);
        traverse(node.children);
      }
    }
  };
  traverse(nodes);
  return ids;
}
