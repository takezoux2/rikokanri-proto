export type NodeType = "team" | "member";

export interface User {
  id: string;
  name: string;
  department: string;
  avatarColor: string;
}

export interface NodeMemo {
  id: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface NodeApproval {
  isOk: boolean;
  approvedByUserId?: string;
  approvedByUserName?: string;
  approvedAt?: string;
}

export interface RikoNode {
  id: string;
  name: string;
  type: NodeType;
  /** ノードごとの追加説明 */
  additionalDescription: string;
  /**
   * チームノードの場合: 責任者 (複数のユーザーID)
   * メンバーノードの場合: 対象メンバー (複数のユーザーID)
   */
  assignedUserIds: string[];
  /** 履行OK状態 (誰か1人がOK設定すればOK状態になる) */
  approval: NodeApproval;
  /** 履行担当者が残せるメモ */
  memos: NodeMemo[];
  /** チームノードの場合のみ子要素(チームまたはメンバー)を持てる */
  children: RikoNode[];
}

export interface RikoTask {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  createdAt: string;
  rootNodes: RikoNode[];
}

