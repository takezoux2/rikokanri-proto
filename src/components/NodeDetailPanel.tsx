"use client";

import { useEffect, useState } from "react";
import type { NodeType, RikoNode, User } from "@/types/riko";
import {
  areAllChildrenOk,
  isDueDateOverdue,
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
  onSelectNode,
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

  const isCompleted = node.approval.isOk;
  const isOverdue = !isCompleted && isDueDateOverdue(effectiveDue.dueDate);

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
      className="rounded-lg border border-slate-200 bg-white p-3 space-y-2.5 shadow-2xs"
    >
      {/* Breadcrumb */}
      {breadcrumbPath.length > 1 && (
        <nav
          aria-label="階層パス"
          className="flex flex-wrap items-center gap-1 text-[11px] text-slate-500"
        >
          {breadcrumbPath.slice(0, -1).map((ancestor) => (
            <span key={ancestor.id} className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => onSelectNode(ancestor.id)}
                className="hover:text-indigo-700 hover:underline"
              >
                {ancestor.name}
              </button>
              <span>/</span>
            </span>
          ))}
        </nav>
      )}

      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`rounded border px-1.5 py-0.5 text-[11px] font-medium ${
              isTeam
                ? "border-indigo-200 bg-indigo-50 text-indigo-800"
                : "border-slate-200 bg-slate-100 text-slate-700"
            }`}
          >
            {isTeam ? "チーム" : "メンバー"}
          </span>
          <h2 className="font-bold text-slate-900 text-sm truncate">
            {node.name}
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isTeam && (
            <button
              type="button"
              onClick={() => onOpenAddChildModal(node.id, "member")}
              className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-medium text-indigo-900 hover:bg-indigo-100"
            >
              +子追加
            </button>
          )}
          <button
            type="button"
            onClick={() => onDeleteNode(node.id)}
            className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-rose-800 hover:bg-rose-100"
          >
            削除
          </button>
        </div>
      </div>

      {/* Section 1: Status & Approval */}
      <div
        className={`rounded-md border p-2 space-y-1.5 ${
          isCompleted
            ? "border-emerald-300 bg-emerald-50/90 text-emerald-950"
            : isOverdue
              ? "border-rose-300 bg-rose-50/90 text-rose-950"
              : "border-slate-200 bg-slate-50 text-slate-800"
        }`}
      >
        {isCompleted ? (
          <div className="flex items-center justify-between gap-2">
            <span>
              <strong>対応完了 (OK)</strong> ({node.approval.approvedByUserName}{" "}
              {node.approval.approvedAt})
            </span>
            <button
              type="button"
              onClick={() => onUnapproveNode(node.id)}
              className="rounded border border-emerald-400 bg-white px-2 py-0.5 text-emerald-900 hover:bg-emerald-100"
            >
              OK解除
            </button>
          </div>
        ) : assignedUsers.length === 0 ? (
          <p className="text-slate-500">担当者が未登録です</p>
        ) : isTeam && !childrenAllOk ? (
          <div className="flex items-center justify-between gap-2">
            <span>
              子要素未完了 (
              {node.children.filter((c) => c.approval.isOk).length}/
              {node.children.length} OK)
            </span>
            {isOverdue && (
              <span className="rounded-full border border-rose-300 bg-rose-200/80 px-2 py-0.5 text-[11px] font-bold text-rose-900">
                期限超過
              </span>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            {isOverdue && (
              <div className="font-bold text-rose-800">
                期限 ({effectiveDue.dueDate}) を超過しています
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <select
                aria-label="OK設定者"
                value={actingUserId}
                onChange={(e) => setActingUserId(e.target.value)}
                className="flex-1 rounded border border-slate-300 bg-white px-1.5 py-1 text-slate-900"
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
                className="rounded border border-emerald-500 bg-emerald-200 px-2.5 py-1 font-bold text-emerald-950 hover:bg-emerald-300"
              >
                OKにする
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Section 2: Assigned Users */}
      <div className="space-y-1.5 border-t border-slate-200 pt-2">
        <div className="flex items-center justify-between">
          <span className="font-bold text-slate-900">
            {isTeam ? "責任者" : "メンバー"} ({assignedUsers.length})
          </span>
          <button
            type="button"
            onClick={() => setShowNewUserForm((v) => !v)}
            className="text-indigo-700 underline hover:text-indigo-900"
          >
            {showNewUserForm ? "閉じる" : "+新規ユーザー"}
          </button>
        </div>

        {assignedUsers.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {assignedUsers.map((user) => (
              <span
                key={user.id}
                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5"
              >
                <span>{user.name}</span>
                <button
                  type="button"
                  onClick={() => onRemoveUserFromNode(node.id, user.id)}
                  className="text-slate-400 hover:text-rose-700"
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
            className="flex-1 rounded border border-slate-300 bg-white px-1.5 py-1"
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
            className="rounded border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-medium text-indigo-900 hover:bg-indigo-100 disabled:opacity-40"
          >
            追加
          </button>
        </div>

        {showNewUserForm && (
          <form
            onSubmit={handleCreateUser}
            className="flex flex-wrap items-center gap-1 rounded border border-slate-200 bg-slate-50 p-1.5"
          >
            <input
              type="text"
              required
              placeholder="氏名"
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              className="flex-1 min-w-[90px] rounded border border-slate-300 bg-white px-1.5 py-0.5"
            />
            <input
              type="text"
              placeholder="所属"
              value={newUserDept}
              onChange={(e) => setNewUserDept(e.target.value)}
              className="flex-1 min-w-[90px] rounded border border-slate-300 bg-white px-1.5 py-0.5"
            />
            <button
              type="submit"
              className="rounded border border-indigo-300 bg-indigo-100 px-2 py-0.5 font-bold text-indigo-950 hover:bg-indigo-200"
            >
              登録
            </button>
          </form>
        )}
      </div>

      {/* Section 3: Node Name, Due Date & Additional Description */}
      <form
        onSubmit={handleSaveMeta}
        className="space-y-1.5 border-t border-slate-200 pt-2"
      >
        <div className="flex items-center justify-between">
          <span className="font-bold text-slate-900">名前・期限・追加説明</span>
          {metaSavedToast && (
            <span className="rounded bg-emerald-100 px-1.5 py-0.2 text-emerald-800 font-medium">
              保存済
            </span>
          )}
        </div>
        <input
          type="text"
          required
          aria-label="ノード名"
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          className="w-full rounded border border-slate-300 bg-white px-2 py-1"
        />
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-1 text-slate-600">
            <label htmlFor="node-due-input">個別期限 (任意)</label>
            <span>
              現在の適用期限:{" "}
              <strong className={isOverdue ? "text-rose-700" : ""}>
                {effectiveDue.dueDate || "未設定"}
              </strong>{" "}
              (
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
              className="flex-1 rounded border border-slate-300 bg-white px-2 py-1"
            />
            {editDueDate && (
              <button
                type="button"
                onClick={() => setEditDueDate("")}
                className="rounded border border-slate-300 bg-white px-2 py-1 text-slate-600 hover:bg-slate-100"
              >
                クリア(継承に戻す)
              </button>
            )}
          </div>
          {!editDueDate && (
            <p className="text-[11px] text-slate-500">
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
          className="w-full rounded border border-slate-300 bg-white px-2 py-1"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            className="rounded border border-indigo-200 bg-indigo-50 px-3 py-1 font-medium text-indigo-900 hover:bg-indigo-100"
          >
            保存
          </button>
        </div>
      </form>

      {/* Section 4: Team Children Status List */}
      {isTeam && node.children.length > 0 && (
        <div className="space-y-1.5 border-t border-slate-200 pt-2">
          <span className="font-bold text-slate-900 block">
            配下の子要素 ({node.children.filter((c) => c.approval.isOk).length}/
            {node.children.length} 完了)
          </span>
          <ul className="space-y-1">
            {node.children.map((child) => {
              const childDue = child.dueDate || effectiveDue.dueDate;
              const childOverdue =
                !child.approval.isOk && isDueDateOverdue(childDue);
              return (
                <li key={child.id}>
                  <button
                    type="button"
                    onClick={() => onSelectNode(child.id)}
                    className={`w-full flex items-center justify-between rounded border px-2 py-1 text-left transition-colors ${
                      child.approval.isOk
                        ? "border-emerald-200 bg-emerald-50/80 hover:bg-emerald-100 text-emerald-950"
                        : childOverdue
                          ? "border-rose-200 bg-rose-50/80 hover:bg-rose-100 text-rose-950"
                          : "border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800"
                    }`}
                  >
                    <span className="font-medium truncate">{child.name}</span>
                    <span className="text-[11px] font-bold shrink-0 ml-2">
                      {child.approval.isOk
                        ? "対応完了"
                        : childOverdue
                          ? "期限超過"
                          : "未完了"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Section 5: Memos */}
      <div className="space-y-1.5 border-t border-slate-200 pt-2">
        <span className="font-bold text-slate-900">
          メモ ({node.memos.length})
        </span>

        {node.memos.length > 0 && (
          <ul className="space-y-1 max-h-40 overflow-y-auto">
            {node.memos.map((memo) => (
              <li
                key={memo.id}
                className="rounded border border-slate-200 bg-slate-50 px-2 py-1 space-y-0.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">
                    {memo.authorName}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-400">{memo.createdAt}</span>
                    <button
                      type="button"
                      onClick={() => onDeleteMemo(node.id, memo.id)}
                      className="text-slate-400 hover:text-rose-700"
                    >
                      削除
                    </button>
                  </div>
                </div>
                <p className="text-slate-700 whitespace-pre-wrap">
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
              className="rounded border border-slate-300 bg-white px-1.5 py-1"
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
              className="flex-1 rounded border border-slate-300 bg-white px-2 py-1"
            />
            <button
              type="submit"
              disabled={!memoContent.trim()}
              className="rounded border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-medium text-indigo-900 hover:bg-indigo-100 disabled:opacity-40"
            >
              追加
            </button>
          </div>
        </form>
      </div>
    </aside>
  );
}
