"use client";

import { useMemo, useState } from "react";
import type { RikoNode, RikoTask, User } from "@/types/riko";
import {
  areAllChildrenOk,
  flattenTreeWithPaths,
  resolveEffectiveDueDate,
} from "@/utils/treeUtils";

interface PerformerViewProps {
  currentTask: RikoTask;
  users: User[];
  usersMap: Map<string, User>;
  currentUserId: string;
  onApproveNode: (nodeId: string, actingUserId: string) => void;
  onUnapproveNode: (nodeId: string) => void;
  onAddMemo: (nodeId: string, authorId: string, content: string) => void;
  onDeleteMemo: (nodeId: string, memoId: string) => void;
}

type FilterStatus = "all" | "actionable" | "waiting_children" | "completed";

export function PerformerView({
  currentTask,
  users,
  usersMap,
  currentUserId,
  onApproveNode,
  onUnapproveNode,
  onAddMemo,
  onDeleteMemo,
}: PerformerViewProps) {
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("all");
  const [showAllNodes, setShowAllNodes] = useState<boolean>(false);
  const [memoDrafts, setMemoDrafts] = useState<Record<string, string>>({});

  const currentUser = usersMap.get(currentUserId) ?? users[0];

  const allFlattened = useMemo(
    () => flattenTreeWithPaths(currentTask.rootNodes),
    [currentTask.rootNodes],
  );

  const myAssignedFlattened = useMemo(
    () =>
      allFlattened.filter((item) =>
        item.node.assignedUserIds.includes(currentUserId),
      ),
    [allFlattened, currentUserId],
  );

  const myCounts = useMemo(() => {
    let actionable = 0;
    let waitingChildren = 0;
    let completed = 0;

    for (const { node } of myAssignedFlattened) {
      if (node.approval.isOk) {
        completed += 1;
      } else if (node.type === "member" || areAllChildrenOk(node)) {
        actionable += 1;
      } else {
        waitingChildren += 1;
      }
    }

    return {
      total: myAssignedFlattened.length,
      actionable,
      waitingChildren,
      completed,
    };
  }, [myAssignedFlattened]);

  const displayedItems = useMemo(() => {
    const source = showAllNodes ? allFlattened : myAssignedFlattened;

    const filtered = source.filter(({ node }) => {
      if (filterStatus === "all") return true;
      if (filterStatus === "completed") return node.approval.isOk;
      if (filterStatus === "actionable") {
        return (
          !node.approval.isOk &&
          (node.type === "member" || areAllChildrenOk(node))
        );
      }
      if (filterStatus === "waiting_children") {
        return (
          !node.approval.isOk && node.type === "team" && !areAllChildrenOk(node)
        );
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      const getPriority = (n: RikoNode) => {
        if (!n.approval.isOk && (n.type === "member" || areAllChildrenOk(n))) {
          return 0;
        }
        if (!n.approval.isOk) {
          return 1;
        }
        return 2;
      };
      const priorityDiff = getPriority(a.node) - getPriority(b.node);
      if (priorityDiff !== 0) return priorityDiff;
      const aDue = resolveEffectiveDueDate(a.path, currentTask.dueDate).dueDate;
      const bDue = resolveEffectiveDueDate(b.path, currentTask.dueDate).dueDate;
      return aDue.localeCompare(bDue);
    });
  }, [
    showAllNodes,
    allFlattened,
    myAssignedFlattened,
    filterStatus,
    currentTask.dueDate,
  ]);

  const handleMemoChange = (nodeId: string, value: string) => {
    setMemoDrafts((prev) => ({ ...prev, [nodeId]: value }));
  };

  const handleAddMemoOnly = (nodeId: string) => {
    const draft = (memoDrafts[nodeId] ?? "").trim();
    if (!draft) return;
    onAddMemo(nodeId, currentUserId, draft);
    setMemoDrafts((prev) => ({ ...prev, [nodeId]: "" }));
  };

  const handleApproveWithOptionalMemo = (node: RikoNode) => {
    const draft = (memoDrafts[node.id] ?? "").trim();
    const actingId = node.assignedUserIds.includes(currentUserId)
      ? currentUserId
      : (node.assignedUserIds[0] ?? currentUserId);

    if (draft) {
      onAddMemo(node.id, actingId, draft);
      setMemoDrafts((prev) => ({ ...prev, [node.id]: "" }));
    }
    onApproveNode(node.id, actingId);
  };

  return (
    <div className="p-2 space-y-2">
      {/* Task Info Bar */}
      <div className="border border-gray-300 bg-gray-50 px-2 py-1.5 space-y-0.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-bold text-gray-900">{currentTask.title}</h2>
          <span className="text-gray-600">全体期限: {currentTask.dueDate}</span>
        </div>
        {currentTask.description && (
          <p className="text-gray-600">{currentTask.description}</p>
        )}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-1.5">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setFilterStatus("all")}
            className={`border px-2 py-0.5 ${
              filterStatus === "all"
                ? "border-gray-900 bg-gray-900 text-white font-bold"
                : "border-gray-300 bg-white text-gray-700 hover:bg-gray-100"
            }`}
          >
            すべて ({showAllNodes ? allFlattened.length : myCounts.total})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus("actionable")}
            className={`border px-2 py-0.5 ${
              filterStatus === "actionable"
                ? "border-gray-900 bg-gray-900 text-white font-bold"
                : "border-gray-300 bg-white text-gray-700 hover:bg-gray-100"
            }`}
          >
            対応可能 ({myCounts.actionable})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus("waiting_children")}
            className={`border px-2 py-0.5 ${
              filterStatus === "waiting_children"
                ? "border-gray-900 bg-gray-900 text-white font-bold"
                : "border-gray-300 bg-white text-gray-700 hover:bg-gray-100"
            }`}
          >
            子待ち ({myCounts.waitingChildren})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus("completed")}
            className={`border px-2 py-0.5 ${
              filterStatus === "completed"
                ? "border-gray-900 bg-gray-900 text-white font-bold"
                : "border-gray-300 bg-white text-gray-700 hover:bg-gray-100"
            }`}
          >
            完了 ({myCounts.completed})
          </button>
        </div>

        <label className="flex items-center gap-1 text-gray-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showAllNodes}
            onChange={(e) => setShowAllNodes(e.target.checked)}
          />
          <span>他担当も表示</span>
        </label>
      </div>

      {/* Node List */}
      {displayedItems.length === 0 ? (
        <div className="border border-gray-300 p-3 text-gray-500">
          該当するノードはありません（操作ユーザー: {currentUser?.name}）
        </div>
      ) : (
        <ul className="space-y-1.5">
          {displayedItems.map(({ node, path }) => {
            const isTeam = node.type === "team";
            const childrenAllOk = areAllChildrenOk(node);
            const canApproveNow =
              !node.approval.isOk &&
              node.assignedUserIds.length > 0 &&
              (node.type === "member" || childrenAllOk);
            const assignedUsers = node.assignedUserIds
              .map((id) => usersMap.get(id))
              .filter((u): u is User => Boolean(u));
            const memoDraft = memoDrafts[node.id] ?? "";
            const effectiveDue = resolveEffectiveDueDate(
              path,
              currentTask.dueDate,
            );

            return (
              <li
                key={node.id}
                className={`border border-gray-300 p-2 space-y-1.5 ${
                  node.approval.isOk ? "bg-gray-50" : "bg-white"
                }`}
              >
                {/* Header Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="border border-gray-300 bg-gray-100 px-1 py-0.2 text-[11px] text-gray-700">
                      {isTeam ? "チーム" : "メンバー"}
                    </span>
                    <span className="text-gray-500">
                      {path.length > 1
                        ? `${path
                            .slice(0, -1)
                            .map((p) => p.name)
                            .join(" / ")} / `
                        : ""}
                    </span>
                    <span className="font-bold text-gray-900">{node.name}</span>
                    <span className="text-gray-500">
                      ({assignedUsers.map((u) => u.name).join("・") || "未割当"}
                      )
                    </span>
                    {effectiveDue.dueDate && (
                      <span
                        className={
                          effectiveDue.isInherited
                            ? "text-gray-500"
                            : "font-bold text-gray-800"
                        }
                      >
                        期限: {effectiveDue.dueDate}
                        {effectiveDue.isInherited
                          ? ` (${effectiveDue.sourceName}から継承)`
                          : ""}
                      </span>
                    )}
                  </div>

                  {/* Status & Action */}
                  <div className="flex items-center gap-1.5">
                    {node.approval.isOk ? (
                      <>
                        <span className="font-bold text-gray-900">
                          OK ({node.approval.approvedByUserName}{" "}
                          {node.approval.approvedAt})
                        </span>
                        <button
                          type="button"
                          onClick={() => onUnapproveNode(node.id)}
                          className="border border-gray-300 bg-white px-2 py-0.5 hover:bg-gray-100"
                        >
                          OK解除
                        </button>
                      </>
                    ) : canApproveNow ? (
                      <button
                        type="button"
                        onClick={() => handleApproveWithOptionalMemo(node)}
                        className="bg-gray-900 px-2.5 py-0.5 font-bold text-white hover:bg-gray-700"
                      >
                        OKにする
                      </button>
                    ) : (
                      <span className="text-gray-500">
                        子要素待ち (
                        {node.children.filter((c) => c.approval.isOk).length}/
                        {node.children.length})
                      </span>
                    )}
                  </div>
                </div>

                {/* Additional Description */}
                {node.additionalDescription && (
                  <p className="text-gray-600 border-l-2 border-gray-300 pl-2">
                    {node.additionalDescription}
                  </p>
                )}

                {/* Team Children Compact Status */}
                {isTeam && node.children.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-gray-600">
                    <span>子要素:</span>
                    {node.children.map((child) => (
                      <span
                        key={child.id}
                        className="border border-gray-200 bg-white px-1.5 py-0.2"
                      >
                        [{child.approval.isOk ? "OK" : "未"}] {child.name}
                      </span>
                    ))}
                  </div>
                )}

                {/* Memos & Input */}
                <div className="space-y-1 pt-1 border-t border-gray-200">
                  {node.memos.length > 0 && (
                    <ul className="space-y-0.5">
                      {node.memos.map((memo) => (
                        <li
                          key={memo.id}
                          className="flex items-center justify-between gap-2 bg-gray-50 px-1.5 py-0.5 text-gray-700"
                        >
                          <div>
                            <span className="font-bold">{memo.authorName}</span>
                            : {memo.content}{" "}
                            <span className="text-gray-400">
                              ({memo.createdAt})
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteMemo(node.id, memo.id)}
                            className="text-gray-400 hover:text-gray-900"
                          >
                            削除
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="flex gap-1">
                    <input
                      type="text"
                      aria-label={`${node.name}へのメモ`}
                      placeholder="メモ..."
                      value={memoDraft}
                      onChange={(e) =>
                        handleMemoChange(node.id, e.target.value)
                      }
                      className="flex-1 border border-gray-300 bg-white px-1.5 py-0.5 text-gray-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!memoDraft.trim()}
                      onClick={() => handleAddMemoOnly(node.id)}
                      className="border border-gray-300 bg-white px-2 py-0.5 hover:bg-gray-100 disabled:opacity-40"
                    >
                      メモ追加
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
