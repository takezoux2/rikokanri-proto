"use client";

import { useMemo, useState } from "react";
import type { RikoNode, RikoTask, User } from "@/types/riko";
import {
  areAllChildrenOk,
  flattenTreeWithPaths,
  isDueDateOverdue,
  resolveEffectiveDueDate,
} from "@/utils/treeUtils";
import { TreeNodeItem } from "./TreeNodeItem";

interface PerformerViewProps {
  currentTask: RikoTask;
  users: User[];
  usersMap: Map<string, User>;
  currentUserId: string;
  selectedNodeId: string | null;
  selectedNode: RikoNode | undefined;
  breadcrumbPath: RikoNode[];
  collapsedIds: Set<string>;
  onSelectNode: (nodeId: string) => void;
  onToggleCollapse: (nodeId: string) => void;
  onCollapseAll: () => void;
  onExpandAll: () => void;
  onResetCollapseToRelated: () => void;
  onApproveNode: (nodeId: string, actingUserId: string) => void;
  onQuickApprove: (node: RikoNode) => void;
  onUnapproveNode: (nodeId: string) => void;
  onAddMemo: (nodeId: string, authorId: string, content: string) => void;
  onDeleteMemo: (nodeId: string, memoId: string) => void;
}

export function PerformerView({
  currentTask,
  users,
  usersMap,
  currentUserId,
  selectedNodeId,
  selectedNode,
  breadcrumbPath,
  collapsedIds,
  onSelectNode,
  onToggleCollapse,
  onCollapseAll,
  onExpandAll,
  onResetCollapseToRelated,
  onApproveNode,
  onQuickApprove,
  onUnapproveNode,
  onAddMemo,
  onDeleteMemo,
}: PerformerViewProps) {
  const [memoDraft, setMemoDraft] = useState<string>("");

  const currentUser = usersMap.get(currentUserId) ?? users[0];

  const allFlattened = useMemo(
    () => flattenTreeWithPaths(currentTask.rootNodes),
    [currentTask.rootNodes],
  );

  const mySummary = useMemo(() => {
    let actionRequired = 0;
    let overdue = 0;
    let waitingChildren = 0;
    let completed = 0;

    for (const { node, path } of allFlattened) {
      if (!node.assignedUserIds.includes(currentUserId)) continue;
      const effectiveDue = resolveEffectiveDueDate(
        path,
        currentTask.dueDate,
      ).dueDate;
      if (node.approval.isOk) {
        completed += 1;
      } else if (isDueDateOverdue(effectiveDue)) {
        overdue += 1;
      } else if (node.type === "member" || areAllChildrenOk(node)) {
        actionRequired += 1;
      } else {
        waitingChildren += 1;
      }
    }

    return {
      actionRequired,
      overdue,
      waitingChildren,
      completed,
    };
  }, [allFlattened, currentUserId, currentTask.dueDate]);

  const handleAddMemoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNode || !memoDraft.trim()) return;
    onAddMemo(selectedNode.id, currentUserId, memoDraft.trim());
    setMemoDraft("");
  };

  const handleApproveSelected = (node: RikoNode) => {
    const draft = memoDraft.trim();
    const actingId = node.assignedUserIds.includes(currentUserId)
      ? currentUserId
      : (node.assignedUserIds[0] ?? currentUserId);

    if (draft) {
      onAddMemo(node.id, actingId, draft);
      setMemoDraft("");
    }
    onApproveNode(node.id, actingId);
  };

  // 選択中ノードの状態計算
  const selectedDetail = useMemo(() => {
    if (!selectedNode) return null;
    const isTeam = selectedNode.type === "team";
    const childrenAllOk = areAllChildrenOk(selectedNode);
    const effectiveDue = resolveEffectiveDueDate(
      breadcrumbPath.length > 0 ? breadcrumbPath : [selectedNode],
      currentTask.dueDate,
    );
    const isCompleted = selectedNode.approval.isOk;
    const isOverdue = !isCompleted && isDueDateOverdue(effectiveDue.dueDate);
    const isAssignedToMe = selectedNode.assignedUserIds.includes(currentUserId);
    const canApproveNow =
      !isCompleted &&
      selectedNode.assignedUserIds.length > 0 &&
      (selectedNode.type === "member" || childrenAllOk);
    const isActionRequired =
      !isCompleted && !isOverdue && isAssignedToMe && canApproveNow;

    const assignedUsers = selectedNode.assignedUserIds
      .map((id) => usersMap.get(id))
      .filter((u): u is User => Boolean(u));

    return {
      isTeam,
      childrenAllOk,
      effectiveDue,
      isCompleted,
      isOverdue,
      isAssignedToMe,
      canApproveNow,
      isActionRequired,
      assignedUsers,
    };
  }, [
    selectedNode,
    breadcrumbPath,
    currentTask.dueDate,
    currentUserId,
    usersMap,
  ]);

  return (
    <div className="p-3 space-y-3">
      {/* Task Info & Performer Status Summary Bar */}
      <section className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-bold text-slate-900 text-sm">
              {currentTask.title}
            </h2>
            <span className="rounded bg-white border border-slate-200 px-2 py-0.5 text-slate-700">
              全体期限: {currentTask.dueDate}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-slate-600 font-medium">
              {currentUser?.name} の担当状況:
            </span>
            <span className="rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 font-bold text-amber-900">
              対応必要: {mySummary.actionRequired}件
            </span>
            <span className="rounded-full border border-rose-300 bg-rose-100 px-2 py-0.5 font-bold text-rose-900">
              期限超過: {mySummary.overdue}件
            </span>
            <span className="rounded-full border border-emerald-300 bg-emerald-100 px-2 py-0.5 font-bold text-emerald-900">
              対応完了: {mySummary.completed}件
            </span>
            {mySummary.waitingChildren > 0 && (
              <span className="rounded-full border border-slate-300 bg-white px-2 py-0.5 text-slate-700">
                子要素待ち: {mySummary.waitingChildren}件
              </span>
            )}
          </div>
        </div>
        {currentTask.description && (
          <p className="text-slate-600">{currentTask.description}</p>
        )}
      </section>

      {/* 2-Column Workspace: Left Tree View & Right Detail Panel */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
        {/* Left: Tree View */}
        <section
          aria-label="対応者用ツリー構造"
          className="md:col-span-7 rounded-lg border border-slate-200 bg-white p-2.5 space-y-2 shadow-2xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-bold text-slate-900">ツリー</span>
              {collapsedIds.size > 0 && (
                <span className="text-[11px] text-slate-500">
                  ({collapsedIds.size}件折りたたみ中)
                </span>
              )}
              {/* Color Legend for Performer */}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] ml-1">
                <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-100 px-1.5 py-0.2 text-amber-950 font-medium">
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  対応必要
                </span>
                <span className="inline-flex items-center gap-1 rounded border border-rose-300 bg-rose-100 px-1.5 py-0.2 text-rose-950 font-medium">
                  <span className="h-2 w-2 rounded-full bg-rose-400" />
                  期限超過
                </span>
                <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-100 px-1.5 py-0.2 text-emerald-950 font-medium">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  対応完了
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={onResetCollapseToRelated}
                className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-indigo-900 hover:bg-indigo-100 font-medium"
                title="自分に関係ない要素を閉じ、関係ある要素のみ展開します"
              >
                関係要素のみ展開
              </button>
              <button
                type="button"
                onClick={onCollapseAll}
                className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700 hover:bg-slate-100"
              >
                全折りたたみ
              </button>
              <button
                type="button"
                onClick={onExpandAll}
                className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700 hover:bg-slate-100"
              >
                全展開
              </button>
            </div>
          </div>

          {currentTask.rootNodes.length === 0 ? (
            <div className="p-4 text-center text-slate-500">
              ノードがありません
            </div>
          ) : (
            <ul className="space-y-1.5">
              {currentTask.rootNodes.map((rootNode) => (
                <TreeNodeItem
                  key={rootNode.id}
                  node={rootNode}
                  inheritedDueDate={currentTask.dueDate}
                  usersMap={usersMap}
                  selectedNodeId={selectedNodeId}
                  currentUserId={currentUserId}
                  collapsedIds={collapsedIds}
                  mode="performer"
                  onSelectNode={onSelectNode}
                  onToggleCollapse={onToggleCollapse}
                  onQuickApprove={onQuickApprove}
                  onQuickUnapprove={onUnapproveNode}
                />
              ))}
            </ul>
          )}
        </section>

        {/* Right: Selected Node Detail Panel */}
        <div className="md:col-span-5">
          {selectedNode && selectedDetail ? (
            <aside
              aria-label="選択要素の詳細"
              className="rounded-lg border border-slate-200 bg-white p-3 space-y-3 shadow-2xs"
            >
              {/* Breadcrumb */}
              {breadcrumbPath.length > 1 && (
                <nav
                  aria-label="階層パス"
                  className="flex flex-wrap items-center gap-1 text-[11px] text-slate-500"
                >
                  {breadcrumbPath.slice(0, -1).map((ancestor) => (
                    <span
                      key={ancestor.id}
                      className="inline-flex items-center gap-1"
                    >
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
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                      selectedDetail.isTeam
                        ? "border-indigo-200 bg-indigo-50 text-indigo-800"
                        : "border-slate-200 bg-slate-100 text-slate-700"
                    }`}
                  >
                    {selectedDetail.isTeam ? "チーム" : "メンバー"}
                  </span>
                  <h3 className="font-bold text-slate-900 text-sm">
                    {selectedNode.name}
                  </h3>
                </div>

                {/* Status Badge */}
                <div>
                  {selectedDetail.isCompleted ? (
                    <span className="rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-900">
                      対応完了
                    </span>
                  ) : selectedDetail.isOverdue ? (
                    <span className="rounded-full border border-rose-300 bg-rose-100 px-2.5 py-0.5 font-bold text-rose-900">
                      期限超過
                    </span>
                  ) : selectedDetail.isActionRequired ? (
                    <span className="rounded-full border border-amber-300 bg-amber-100 px-2.5 py-0.5 font-bold text-amber-900">
                      対応必要
                    </span>
                  ) : selectedDetail.isTeam && !selectedDetail.childrenAllOk ? (
                    <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-slate-700">
                      子要素待ち
                    </span>
                  ) : (
                    <span className="rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-slate-700">
                      未完了
                    </span>
                  )}
                </div>
              </div>

              {/* Pastel Status & Action Box */}
              <div
                className={`rounded-md border p-2.5 space-y-2 ${
                  selectedDetail.isCompleted
                    ? "border-emerald-300 bg-emerald-50/90 text-emerald-950"
                    : selectedDetail.isOverdue
                      ? "border-rose-300 bg-rose-50/90 text-rose-950"
                      : selectedDetail.isActionRequired
                        ? "border-amber-300 bg-amber-50/90 text-amber-950"
                        : "border-slate-200 bg-slate-50 text-slate-800"
                }`}
              >
                {selectedDetail.isCompleted ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold">OK 承認済み</span>
                      <span className="ml-1.5 text-emerald-800">
                        ({selectedNode.approval.approvedByUserName} /{" "}
                        {selectedNode.approval.approvedAt})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUnapproveNode(selectedNode.id)}
                      className="rounded border border-emerald-400 bg-white px-2.5 py-1 font-medium text-emerald-900 hover:bg-emerald-100"
                    >
                      OK解除
                    </button>
                  </div>
                ) : selectedDetail.canApproveNow ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold">
                        {selectedDetail.isOverdue
                          ? "期限を超過しています。確認の上でOKにしてください。"
                          : selectedDetail.isAssignedToMe
                            ? "あなたが担当の対応必要項目です。"
                            : "確認・承認が可能な状態です。"}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleApproveSelected(selectedNode)}
                        className="rounded border border-emerald-500 bg-emerald-200 px-3 py-1 font-bold text-emerald-950 hover:bg-emerald-300"
                      >
                        OKにする
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-slate-700">
                    配下の子要素がすべてOKになるまで承認できません（現在:{" "}
                    {
                      selectedNode.children.filter((c) => c.approval.isOk)
                        .length
                    }
                    /{selectedNode.children.length} 完了）
                  </div>
                )}
              </div>

              {/* Meta Information */}
              <div className="space-y-2 text-slate-700">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-slate-900">
                    {selectedDetail.isTeam ? "責任者:" : "担当メンバー:"}
                  </span>
                  {selectedDetail.assignedUsers.length > 0 ? (
                    selectedDetail.assignedUsers.map((u) => (
                      <span
                        key={u.id}
                        className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 ${
                          u.id === currentUserId
                            ? "border-indigo-300 bg-indigo-50 font-bold text-indigo-900"
                            : "border-slate-200 bg-slate-50 text-slate-700"
                        }`}
                      >
                        {u.name} ({u.department})
                        {u.id === currentUserId && (
                          <span className="text-[10px] text-indigo-700">
                            [自分]
                          </span>
                        )}
                      </span>
                    ))
                  ) : (
                    <span className="text-slate-400">未割当</span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900">適用期限:</span>
                  <span
                    className={
                      selectedDetail.isOverdue
                        ? "font-bold text-rose-700"
                        : "font-semibold text-slate-800"
                    }
                  >
                    {selectedDetail.effectiveDue.dueDate || "未設定"}
                  </span>
                  <span className="text-slate-500">
                    (
                    {selectedDetail.effectiveDue.isInherited
                      ? `${selectedDetail.effectiveDue.sourceName}から継承`
                      : "個別設定"}
                    )
                  </span>
                </div>

                {selectedNode.additionalDescription && (
                  <div className="space-y-1 pt-1">
                    <span className="font-bold text-slate-900 block">
                      説明・確認事項:
                    </span>
                    <p className="rounded border-l-4 border-indigo-300 bg-slate-50 p-2 text-slate-700 whitespace-pre-wrap">
                      {selectedNode.additionalDescription}
                    </p>
                  </div>
                )}
              </div>

              {/* Team Children Status List */}
              {selectedDetail.isTeam && selectedNode.children.length > 0 && (
                <div className="space-y-1.5 border-t border-slate-200 pt-2">
                  <span className="font-bold text-slate-900 block">
                    配下の子要素 (
                    {
                      selectedNode.children.filter((c) => c.approval.isOk)
                        .length
                    }
                    /{selectedNode.children.length} 完了)
                  </span>
                  <ul className="space-y-1">
                    {selectedNode.children.map((child) => {
                      const childDue =
                        child.dueDate || selectedDetail.effectiveDue.dueDate;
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
                            <span className="font-medium truncate">
                              {child.name}
                            </span>
                            <span className="text-[11px] font-bold shrink-0 ml-2">
                              {child.approval.isOk
                                ? "完了"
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

              {/* Memos Section */}
              <div className="space-y-2 border-t border-slate-200 pt-2">
                <span className="font-bold text-slate-900 block">
                  メモ ({selectedNode.memos.length})
                </span>

                {selectedNode.memos.length > 0 ? (
                  <ul className="space-y-1.5 max-h-48 overflow-y-auto">
                    {selectedNode.memos.map((memo) => (
                      <li
                        key={memo.id}
                        className="rounded border border-slate-200 bg-slate-50 px-2 py-1.5 space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-800">
                            {memo.authorName}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-slate-400 text-[11px]">
                              {memo.createdAt}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onDeleteMemo(selectedNode.id, memo.id)
                              }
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
                ) : (
                  <p className="text-slate-400">メモはまだありません</p>
                )}

                <form onSubmit={handleAddMemoSubmit} className="flex gap-1.5">
                  <input
                    type="text"
                    aria-label={`${selectedNode.name}へのメモ`}
                    placeholder="確認メモを入力..."
                    value={memoDraft}
                    onChange={(e) => setMemoDraft(e.target.value)}
                    className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-slate-900 focus:border-indigo-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!memoDraft.trim()}
                    className="rounded border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-medium text-indigo-900 hover:bg-indigo-100 disabled:opacity-40"
                  >
                    メモ追加
                  </button>
                </form>
              </div>
            </aside>
          ) : (
            <aside className="rounded-lg border border-slate-200 bg-white p-4 text-slate-500">
              左のツリーから要素をクリックすると、ここに詳細が表示されます
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
