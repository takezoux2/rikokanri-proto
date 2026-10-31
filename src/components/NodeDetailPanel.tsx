"use client";

import { useEffect, useState } from "react";
import type { NodeType, RikoNode, User } from "@/types/riko";
import {
  areAllChildrenOk,
  resolveEffectiveDueDate,
  resolveInheritedDueDate,
} from "@/utils/treeUtils";

interface NodeDetailPanelProps {
  node: RikoNode;
  breadcrumbPath: RikoNode[];
  taskDueDate: string;
  users: User[];
  usersMap: Map<string, User>;
  currentUserId: string;
  onSelectNode: (nodeId: string) => void;
  onUpdateNodeMeta: (
    nodeId: string,
    name: string,
    additionalDescription: string,
    dueDate?: string,
  ) => void;
  onApproveNode: (nodeId: string, actingUserId: string) => void;
  onUnapproveNode: (nodeId: string) => void;
  onAddUserToNode: (nodeId: string, userId: string) => void;
  onRemoveUserFromNode: (nodeId: string, userId: string) => void;
  onCreateAndAssignUser: (
    nodeId: string,
    name: string,
    department: string,
  ) => void;
  onAddMemo: (nodeId: string, authorId: string, content: string) => void;
  onDeleteMemo: (nodeId: string, memoId: string) => void;
  onOpenAddChildModal: (parentId: string, defaultType: NodeType) => void;
  onDeleteNode: (nodeId: string) => void;
}

export function NodeDetailPanel({
  node,
  breadcrumbPath,
  taskDueDate,
  users,
  usersMap,
  currentUserId,
  onUpdateNodeMeta,
  onApproveNode,
  onUnapproveNode,
  onAddUserToNode,
  onRemoveUserFromNode,
  onCreateAndAssignUser,
  onAddMemo,
  onDeleteMemo,
  onOpenAddChildModal,
  onDeleteNode,
}: NodeDetailPanelProps) {
  const isTeam = node.type === "team";
  const childrenAllOk = areAllChildrenOk(node);
  const effectiveDue = resolveEffectiveDueDate(
    breadcrumbPath.length > 0 ? breadcrumbPath : [node],
    taskDueDate,
  );
  const inheritedDue = resolveInheritedDueDate(
    breadcrumbPath.slice(0, -1),
    taskDueDate,
  );

  const assignedUsers = node.assignedUserIds
    .map((id) => usersMap.get(id))
    .filter((u): u is User => Boolean(u));

  const unassignedUsers = users.filter(
    (u) => !node.assignedUserIds.includes(u.id),
  );

  const defaultActingUserId = node.assignedUserIds.includes(currentUserId)
    ? currentUserId
    : (node.assignedUserIds[0] ?? currentUserId);

  const [actingUserId, setActingUserId] = useState<string>(defaultActingUserId);
  const [memoAuthorId, setMemoAuthorId] = useState<string>(defaultActingUserId);
  const [memoContent, setMemoContent] = useState<string>("");

  const [editName, setEditName] = useState<string>(node.name);
  const [editDueDate, setEditDueDate] = useState<string>(node.dueDate ?? "");
  const [editAdditionalDesc, setEditAdditionalDesc] = useState<string>(
    node.additionalDescription,
  );
  const [metaSavedToast, setMetaSavedToast] = useState<boolean>(false);

  const [selectedAddUserId, setSelectedAddUserId] = useState<string>("");
  const [showNewUserForm, setShowNewUserForm] = useState<boolean>(false);
  const [newUserName, setNewUserName] = useState<string>("");
  const [newUserDept, setNewUserDept] = useState<string>("");

  useEffect(() => {
    setEditName(node.name);
    setEditDueDate(node.dueDate ?? "");
    setEditAdditionalDesc(node.additionalDescription);
    const nextActing = node.assignedUserIds.includes(currentUserId)
      ? currentUserId
      : (node.assignedUserIds[0] ?? currentUserId);
    setActingUserId(nextActing);
    setMemoAuthorId(nextActing);
    setMetaSavedToast(false);
  }, [
    node.name,
    node.dueDate,
    node.additionalDescription,
    node.assignedUserIds,
    currentUserId,
  ]);

  const handleSaveMeta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    onUpdateNodeMeta(
      node.id,
      editName.trim(),
      editAdditionalDesc.trim(),
      editDueDate || undefined,
    );
    setMetaSavedToast(true);
    setTimeout(() => setMetaSavedToast(false), 1500);
  };

  const handleSubmitMemo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memoContent.trim() || !memoAuthorId) return;
    onAddMemo(node.id, memoAuthorId, memoContent.trim());
    setMemoContent("");
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim()) return;
    onCreateAndAssignUser(
      node.id,
      newUserName.trim(),
      newUserDept.trim() || (isTeam ? "責任者" : "メンバー"),
    );
    setNewUserName("");
    setNewUserDept("");
    setShowNewUserForm(false);
  };

  return (
    <aside
      aria-label="選択ノードの詳細と操作"
      className="border border-gray-300 bg-white p-2 space-y-2"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-gray-200 pb-1">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="border border-gray-300 bg-gray-100 px-1 text-[11px] text-gray-700">
            {isTeam ? "チーム" : "メンバー"}
          </span>
          <h2 className="font-bold text-gray-900 truncate">{node.name}</h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isTeam && (
            <button
              type="button"
              onClick={() => onOpenAddChildModal(node.id, "member")}
              className="border border-gray-300 bg-white px-1.5 py-0.5 hover:bg-gray-100"
            >
              +子追加
            </button>
          )}
          <button
            type="button"
            onClick={() => onDeleteNode(node.id)}
            className="border border-gray-300 bg-white px-1.5 py-0.5 text-gray-600 hover:bg-gray-100 hover:text-gray-900"
          >
            削除
          </button>
        </div>
      </div>

      {/* Section 1: Status & Approval */}
      <div className="border border-gray-200 bg-gray-50 p-1.5 space-y-1">
        {node.approval.isOk ? (
          <div className="flex items-center justify-between gap-2">
            <span>
              <strong>OK</strong> ({node.approval.approvedByUserName}{" "}
              {node.approval.approvedAt})
            </span>
            <button
              type="button"
              onClick={() => onUnapproveNode(node.id)}
              className="border border-gray-300 bg-white px-2 py-0.5 hover:bg-gray-100"
            >
              OK解除
            </button>
          </div>
        ) : assignedUsers.length === 0 ? (
          <p className="text-gray-500">担当者が未登録です</p>
        ) : isTeam && !childrenAllOk ? (
          <p className="text-gray-600">
            子要素未完了 ({node.children.filter((c) => c.approval.isOk).length}/
            {node.children.length} OK)
          </p>
        ) : (
          <div className="flex items-center gap-1">
            <select
              aria-label="OK設定者"
              value={actingUserId}
              onChange={(e) => setActingUserId(e.target.value)}
              className="flex-1 border border-gray-300 bg-white px-1.5 py-0.5"
            >
              {assignedUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.department})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onApproveNode(node.id, actingUserId)}
              className="bg-gray-900 px-2.5 py-0.5 font-bold text-white hover:bg-gray-700"
            >
              OKにする
            </button>
          </div>
        )}
      </div>

      {/* Section 2: Assigned Users */}
      <div className="space-y-1 border-t border-gray-200 pt-1.5">
        <div className="flex items-center justify-between">
          <span className="font-bold text-gray-900">
            {isTeam ? "責任者" : "メンバー"} ({assignedUsers.length})
          </span>
          <button
            type="button"
            onClick={() => setShowNewUserForm((v) => !v)}
            className="text-gray-600 underline hover:text-gray-900"
          >
            {showNewUserForm ? "閉じる" : "+新規ユーザー"}
          </button>
        </div>

        {assignedUsers.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {assignedUsers.map((user) => (
              <span
                key={user.id}
                className="inline-flex items-center gap-1 border border-gray-300 bg-gray-50 px-1.5 py-0.5"
              >
                <span>{user.name}</span>
                <button
                  type="button"
                  onClick={() => onRemoveUserFromNode(node.id, user.id)}
                  className="text-gray-400 hover:text-gray-900"
                  title="解除"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center gap-1">
          <select
            aria-label="追加するユーザー"
            value={selectedAddUserId}
            onChange={(e) => setSelectedAddUserId(e.target.value)}
            className="flex-1 border border-gray-300 bg-white px-1.5 py-0.5"
          >
            <option value="">既存ユーザーを追加...</option>
            {unassignedUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.department})
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!selectedAddUserId}
            onClick={() => {
              if (!selectedAddUserId) return;
              onAddUserToNode(node.id, selectedAddUserId);
              setSelectedAddUserId("");
            }}
            className="border border-gray-300 bg-white px-2 py-0.5 hover:bg-gray-100 disabled:opacity-40"
          >
            追加
          </button>
        </div>

        {showNewUserForm && (
          <form
            onSubmit={handleCreateUser}
            className="flex flex-wrap items-center gap-1 border border-gray-200 bg-gray-50 p-1.5"
          >
            <input
              type="text"
              required
              placeholder="氏名"
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              className="flex-1 min-w-[90px] border border-gray-300 bg-white px-1.5 py-0.5"
            />
            <input
              type="text"
              placeholder="所属"
              value={newUserDept}
              onChange={(e) => setNewUserDept(e.target.value)}
              className="flex-1 min-w-[90px] border border-gray-300 bg-white px-1.5 py-0.5"
            />
            <button
              type="submit"
              className="bg-gray-900 px-2 py-0.5 text-white"
            >
              登録
            </button>
          </form>
        )}
      </div>

      {/* Section 3: Node Name, Due Date & Additional Description */}
      <form
        onSubmit={handleSaveMeta}
        className="space-y-1 border-t border-gray-200 pt-1.5"
      >
        <div className="flex items-center justify-between">
          <span className="font-bold text-gray-900">名前・期限・追加説明</span>
          {metaSavedToast && <span className="text-gray-600">保存済</span>}
        </div>
        <input
          type="text"
          required
          aria-label="ノード名"
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          className="w-full border border-gray-300 bg-white px-1.5 py-0.5"
        />
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center justify-between gap-1 text-gray-600">
            <label htmlFor="node-due-input">個別期限 (任意)</label>
            <span>
              現在の適用期限:{" "}
              <strong>{effectiveDue.dueDate || "未設定"}</strong> (
              {effectiveDue.isInherited
                ? `${effectiveDue.sourceName}から継承`
                : "個別設定"}
              )
            </span>
          </div>
          <div className="flex items-center gap-1">
            <input
              id="node-due-input"
              type="date"
              aria-label="ノード期限"
              value={editDueDate}
              onChange={(e) => setEditDueDate(e.target.value)}
              className="flex-1 border border-gray-300 bg-white px-1.5 py-0.5"
            />
            {editDueDate && (
              <button
                type="button"
                onClick={() => setEditDueDate("")}
                className="border border-gray-300 bg-white px-1.5 py-0.5 text-gray-600 hover:bg-gray-100"
              >
                クリア(継承に戻す)
              </button>
            )}
          </div>
          {!editDueDate && (
            <p className="text-[11px] text-gray-500">
              未設定のため「{inheritedDue.sourceName}」の期限 (
              {inheritedDue.dueDate}) を継承します
            </p>
          )}
        </div>
        <textarea
          rows={2}
          aria-label="追加説明"
          placeholder="追加説明..."
          value={editAdditionalDesc}
          onChange={(e) => setEditAdditionalDesc(e.target.value)}
          className="w-full border border-gray-300 bg-white px-1.5 py-0.5"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            className="border border-gray-300 bg-white px-2 py-0.5 hover:bg-gray-100"
          >
            保存
          </button>
        </div>
      </form>

      {/* Section 4: Memos */}
      <div className="space-y-1 border-t border-gray-200 pt-1.5">
        <span className="font-bold text-gray-900">
          メモ ({node.memos.length})
        </span>

        {node.memos.length > 0 && (
          <ul className="space-y-1 max-h-40 overflow-y-auto">
            {node.memos.map((memo) => (
              <li
                key={memo.id}
                className="border border-gray-200 bg-gray-50 px-1.5 py-1 space-y-0.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold">{memo.authorName}</span>
                  <div className="flex items-center gap-1">
                    <span className="text-gray-400">{memo.createdAt}</span>
                    <button
                      type="button"
                      onClick={() => onDeleteMemo(node.id, memo.id)}
                      className="text-gray-400 hover:text-gray-900"
                    >
                      削除
                    </button>
                  </div>
                </div>
                <p className="text-gray-700 whitespace-pre-wrap">
                  {memo.content}
                </p>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={handleSubmitMemo} className="space-y-1">
          <div className="flex gap-1">
            <select
              aria-label="メモ記入者"
              value={memoAuthorId}
              onChange={(e) => setMemoAuthorId(e.target.value)}
              className="border border-gray-300 bg-white px-1 py-0.5"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="メモを入力..."
              value={memoContent}
              onChange={(e) => setMemoContent(e.target.value)}
              className="flex-1 border border-gray-300 bg-white px-1.5 py-0.5"
            />
            <button
              type="submit"
              disabled={!memoContent.trim()}
              className="border border-gray-300 bg-white px-2 py-0.5 hover:bg-gray-100 disabled:opacity-40"
            >
              追加
            </button>
          </div>
        </form>
      </div>
    </aside>
  );
}
