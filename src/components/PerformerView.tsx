"use client";

import { useMemo, useState } from "react";
import type { RikoNode, RikoTask, User } from "@/types/riko";
import { areAllChildrenOk, flattenTreeWithPaths } from "@/utils/treeUtils";

interface PerformerViewProps {
  tasks: RikoTask[];
  currentTask: RikoTask;
  users: User[];
  usersMap: Map<string, User>;
  currentUserId: string;
  onSelectTask: (taskId: string) => void;
  onChangeCurrentUser: (userId: string) => void;
  onApproveNode: (nodeId: string, actingUserId: string) => void;
  onUnapproveNode: (nodeId: string) => void;
  onAddMemo: (nodeId: string, authorId: string, content: string) => void;
  onDeleteMemo: (nodeId: string, memoId: string) => void;
}

type FilterStatus = "all" | "actionable" | "waiting_children" | "completed";

export function PerformerView({
  tasks,
  currentTask,
  users,
  usersMap,
  currentUserId,
  onSelectTask,
  onChangeCurrentUser,
  onApproveNode,
  onUnapproveNode,
  onAddMemo,
  onDeleteMemo,
}: PerformerViewProps) {
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("all");
  const [showAllNodes, setShowAllNodes] = useState<boolean>(false);
  const [memoDrafts, setMemoDrafts] = useState<Record<string, string>>({});

  const currentUser = usersMap.get(currentUserId) ?? users[0];

  // Flatten all nodes in currentTask with their hierarchy paths
  const allFlattened = useMemo(
    () => flattenTreeWithPaths(currentTask.rootNodes),
    [currentTask.rootNodes],
  );

  // Nodes assigned to currentUserId
  const myAssignedFlattened = useMemo(
    () =>
      allFlattened.filter((item) =>
        item.node.assignedUserIds.includes(currentUserId),
      ),
    [allFlattened, currentUserId],
  );

  // Categorize my assigned nodes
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

  // Count how many actionable items currentUserId has per task (for sidebar badges)
  const taskMyCounts = useMemo(() => {
    const map = new Map<
      string,
      { total: number; actionable: number; pending: number }
    >();
    for (const task of tasks) {
      const flat = flattenTreeWithPaths(task.rootNodes).filter((item) =>
        item.node.assignedUserIds.includes(currentUserId),
      );
      let actionable = 0;
      let pending = 0;
      for (const { node } of flat) {
        if (!node.approval.isOk) {
          pending += 1;
          if (node.type === "member" || areAllChildrenOk(node)) {
            actionable += 1;
          }
        }
      }
      map.set(task.id, { total: flat.length, actionable, pending });
    }
    return map;
  }, [tasks, currentUserId]);

  // Filtered and sorted nodes to display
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

    // Sort: 1. Actionable (not OK & ready), 2. Waiting for children, 3. Completed (OK)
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
      return getPriority(a.node) - getPriority(b.node);
    });
  }, [showAllNodes, allFlattened, myAssignedFlattened, filterStatus]);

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
    <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col lg:flex-row gap-6 px-4 py-6 sm:px-6">
      {/* Left Sidebar: Task Selector & Performer User Switcher */}
      <aside
        aria-label="担当案件の選択と操作ユーザー切り替え"
        className="w-full lg:w-80 shrink-0 space-y-4"
      >
        {/* Performer Identity Card */}
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-xs space-y-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white shadow-xs ${currentUser?.avatarColor ?? "bg-emerald-600"}`}
            >
              {currentUser?.name.slice(0, 1)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold text-emerald-800">
                現在の履行担当者（あなた）
              </p>
              <p className="truncate text-sm font-bold text-slate-900">
                {currentUser?.name}
              </p>
              <p className="truncate text-xs text-slate-600">
                {currentUser?.department}
              </p>
            </div>
          </div>

          <div className="space-y-1 pt-1 border-t border-emerald-200/70">
            <label
              htmlFor="performer-user-select"
              className="block text-[11px] font-semibold text-slate-600"
            >
              別の担当者・責任者に切り替えて画面を確認:
            </label>
            <select
              id="performer-user-select"
              value={currentUserId}
              onChange={(e) => onChangeCurrentUser(e.target.value)}
              className="w-full rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}（{u.department}）
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Tasks List for Performer */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            対象の履行案件 ({tasks.length})
          </h2>

          <ul className="space-y-2">
            {tasks.map((task) => {
              const isSelected = task.id === currentTask.id;
              const counts = taskMyCounts.get(task.id) ?? {
                total: 0,
                actionable: 0,
                pending: 0,
              };

              return (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => onSelectTask(task.id)}
                    className={`w-full rounded-xl border p-3 text-left transition-all space-y-2 ${
                      isSelected
                        ? "border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-500/20"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 line-clamp-2">
                        {task.title}
                      </span>
                      {counts.actionable > 0 ? (
                        <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900 border border-amber-300">
                          要対応 {counts.actionable}件
                        </span>
                      ) : counts.pending > 0 ? (
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          子待ち {counts.pending}件
                        </span>
                      ) : counts.total > 0 ? (
                        <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          担当分完了
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500">
                          担当なし
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>あなたの担当: {counts.total}箇所</span>
                      <span>期限: {task.dueDate}</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Performer Guide Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2 text-xs text-slate-600">
          <h2 className="font-bold text-slate-900 text-xs">
            履行する人の操作ガイド
          </h2>
          <ul className="space-y-2 leading-relaxed">
            <li className="flex gap-2">
              <span aria-hidden="true" className="shrink-0">
                1️⃣
              </span>
              <span>
                <strong className="text-slate-800">メンバー担当の場合:</strong>{" "}
                追加説明の手順に従って確認を行い、必要に応じたメモを残して
                <strong>「履行OKにする」</strong>を押してください。
              </span>
            </li>
            <li className="flex gap-2">
              <span aria-hidden="true" className="shrink-0">
                2️⃣
              </span>
              <span>
                <strong className="text-slate-800">
                  チーム責任者担当の場合:
                </strong>{" "}
                配下の子要素（子チーム・メンバー）がすべてOKになると承認ボタンが有効になります。子要素のメモを確認した上でOKにしてください。
              </span>
            </li>
          </ul>
        </div>
      </aside>

      {/* Main Content: Performer's Assigned Fulfillment Items */}
      <div className="flex-1 min-w-0 space-y-5">
        {/* Task Instruction Header & Personal Status Summary */}
        <section
          aria-label="履行案件の内容とあなたの担当状況"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
        >
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-bold text-emerald-900 border border-emerald-300">
                👤 履行する人の画面（担当者・責任者用）
              </span>
              <span className="text-xs text-slate-500">
                履行期限:{" "}
                <strong className="text-slate-900">
                  {currentTask.dueDate}
                </strong>
              </span>
            </div>

            <h2 className="text-xl font-bold text-slate-900">
              {currentTask.title}
            </h2>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
              <p className="font-bold text-xs text-slate-500 mb-1">
                【履行の全体説明・手順】
              </p>
              <p>
                {currentTask.description || "（詳細説明は設定されていません）"}
              </p>
            </div>
          </div>

          {/* 3 Summary Cards for Current User */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setShowAllNodes(false);
                setFilterStatus(
                  filterStatus === "actionable" ? "all" : "actionable",
                );
              }}
              className={`rounded-xl border p-3.5 text-left transition-all ${
                !showAllNodes && filterStatus === "actionable"
                  ? "border-amber-500 bg-amber-50 ring-2 ring-amber-400/30"
                  : "border-amber-200 bg-amber-50/50 hover:bg-amber-50"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-900">
                  ⚡ 今すぐ対応可能（要確認）
                </span>
                <span className="text-xl font-extrabold text-amber-900">
                  {myCounts.actionable}
                  <span className="text-xs font-normal ml-0.5">件</span>
                </span>
              </div>
              <p className="mt-1 text-[11px] text-amber-800">
                あなたが今すぐOK設定できる担当ノード
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowAllNodes(false);
                setFilterStatus(
                  filterStatus === "waiting_children"
                    ? "all"
                    : "waiting_children",
                );
              }}
              className={`rounded-xl border p-3.5 text-left transition-all ${
                !showAllNodes && filterStatus === "waiting_children"
                  ? "border-blue-500 bg-blue-50 ring-2 ring-blue-400/30"
                  : "border-slate-200 bg-slate-50/70 hover:bg-slate-100/70"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  ⏳ 子要素の完了待ち
                </span>
                <span className="text-xl font-extrabold text-slate-900">
                  {myCounts.waitingChildren}
                  <span className="text-xs font-normal ml-0.5">件</span>
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                配下メンバー・子チームのOK完了を待っているチーム
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowAllNodes(false);
                setFilterStatus(
                  filterStatus === "completed" ? "all" : "completed",
                );
              }}
              className={`rounded-xl border p-3.5 text-left transition-all ${
                !showAllNodes && filterStatus === "completed"
                  ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/30"
                  : "border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50/80"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-900">
                  ✓ 対応済み（履行OK）
                </span>
                <span className="text-xl font-extrabold text-emerald-800">
                  {myCounts.completed}
                  <span className="text-xs font-normal ml-0.5">件</span>
                </span>
              </div>
              <p className="mt-1 text-[11px] text-emerald-700">
                あなたまたは共同担当者がOK設定済みのノード
              </p>
            </button>
          </div>
        </section>

        {/* Filter Bar & List of Assigned Nodes */}
        <section
          aria-label="履行チェックリスト"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFilterStatus("all")}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  filterStatus === "all"
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                すべて ({showAllNodes ? allFlattened.length : myCounts.total})
              </button>
              <button
                type="button"
                onClick={() => setFilterStatus("actionable")}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  filterStatus === "actionable"
                    ? "bg-amber-600 text-white"
                    : "bg-amber-50 text-amber-900 hover:bg-amber-100"
                }`}
              >
                今すぐ対応可能 ({myCounts.actionable})
              </button>
              <button
                type="button"
                onClick={() => setFilterStatus("waiting_children")}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  filterStatus === "waiting_children"
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                子要素待ち ({myCounts.waitingChildren})
              </button>
              <button
                type="button"
                onClick={() => setFilterStatus("completed")}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  filterStatus === "completed"
                    ? "bg-emerald-600 text-white"
                    : "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                }`}
              >
                OK完了済み ({myCounts.completed})
              </button>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showAllNodes}
                onChange={(e) => setShowAllNodes(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>自分が担当以外のノードもすべて表示する</span>
            </label>
          </div>

          {displayedItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-10 text-center space-y-2">
              <p className="text-sm font-bold text-slate-700">
                該当する履行ノードはありません
              </p>
              <p className="text-xs text-slate-500">
                {myCounts.total === 0
                  ? `現在選択中の「${currentUser?.name}」さんが担当しているノードはありません。左パネルで操作ユーザーを切り替えるか、「自分が担当以外のノードもすべて表示する」をオンにしてください。`
                  : "フィルタ条件を変更すると他の担当ノードを確認できます。"}
              </p>
            </div>
          ) : (
            <ul className="space-y-4">
              {displayedItems.map(({ node, path }) => {
                const isTeam = node.type === "team";
                const childrenAllOk = areAllChildrenOk(node);
                const canApproveNow =
                  !node.approval.isOk &&
                  node.assignedUserIds.length > 0 &&
                  (node.type === "member" || childrenAllOk);
                const isAssignedToMe =
                  node.assignedUserIds.includes(currentUserId);
                const assignedUsers = node.assignedUserIds
                  .map((id) => usersMap.get(id))
                  .filter((u): u is User => Boolean(u));
                const memoDraft = memoDrafts[node.id] ?? "";

                return (
                  <li
                    key={node.id}
                    className={`rounded-2xl border p-5 transition-all space-y-4 ${
                      node.approval.isOk
                        ? "border-emerald-200 bg-emerald-50/20"
                        : canApproveNow
                          ? "border-amber-300 bg-amber-50/20 shadow-xs"
                          : "border-slate-200 bg-white"
                    }`}
                  >
                    {/* Top Row: Hierarchy Path & Role/Status Badges */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        {/* Breadcrumb Path */}
                        <div className="flex flex-wrap items-center gap-1 text-xs text-slate-500">
                          {path.map((p, idx) => (
                            <span
                              key={p.id}
                              className="flex items-center gap-1"
                            >
                              {idx > 0 && <span aria-hidden="true">›</span>}
                              <span
                                className={
                                  idx === path.length - 1
                                    ? "font-semibold text-slate-700"
                                    : ""
                                }
                              >
                                {p.name}
                              </span>
                            </span>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-xs font-bold ${
                              isTeam
                                ? "bg-indigo-100 text-indigo-800 border border-indigo-200"
                                : "bg-slate-100 text-slate-800 border border-slate-200"
                            }`}
                          >
                            <span aria-hidden="true">
                              {isTeam ? "🏢" : "👤"}
                            </span>
                            {isTeam
                              ? "チーム責任者としての確認・承認"
                              : "メンバーとしての履行確認"}
                          </span>

                          {isAssignedToMe ? (
                            <span className="inline-flex items-center rounded-md bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-900 border border-blue-200">
                              ★ あなたの担当
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                              他メンバーの担当
                            </span>
                          )}

                          <h3 className="text-base sm:text-lg font-bold text-slate-900">
                            {node.name}
                          </h3>
                        </div>
                      </div>

                      {/* Status Badge */}
                      <div className="shrink-0">
                        {node.approval.isOk ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-bold text-emerald-800 border border-emerald-300">
                            <span aria-hidden="true">✓</span>
                            履行OK完了
                            {node.approval.approvedByUserName && (
                              <span className="font-normal">
                                （{node.approval.approvedByUserName}）
                              </span>
                            )}
                          </span>
                        ) : canApproveNow ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3.5 py-1 text-xs font-bold text-amber-900 border border-amber-300">
                            <span aria-hidden="true">⚡</span>
                            {isTeam
                              ? "子要素すべてOK・承認可能"
                              : "履行確認待ち（要対応）"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3.5 py-1 text-xs font-semibold text-slate-700 border border-slate-200">
                            <span aria-hidden="true">⏳</span>
                            子要素の完了待ち (
                            {
                              node.children.filter((c) => c.approval.isOk)
                                .length
                            }
                            /{node.children.length} OK)
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Node-specific Additional Description (Instructions for Performer) */}
                    <div className="rounded-xl border-l-4 border-indigo-500 bg-slate-50 px-4 py-3 text-xs sm:text-sm text-slate-700 space-y-1">
                      <p className="font-bold text-xs text-indigo-900">
                        📌 この{isTeam ? "チーム" : "メンバーノード"}
                        の確認ポイント・追加説明:
                      </p>
                      <p className="leading-relaxed">
                        {node.additionalDescription ||
                          "（特記事項はありません。全体の履行説明に従って確認してください）"}
                      </p>
                    </div>

                    {/* Assigned Co-workers / Managers Info */}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-600">
                        {isTeam
                          ? "登録されている責任者（誰か1人のOKで完了）:"
                          : "登録されているメンバー（誰か1人のOKで完了）:"}
                      </span>
                      {assignedUsers.map((u) => {
                        const isApprover =
                          node.approval.isOk &&
                          node.approval.approvedByUserId === u.id;
                        const isMe = u.id === currentUserId;
                        return (
                          <span
                            key={u.id}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs ${
                              isApprover
                                ? "bg-emerald-600 text-white font-bold"
                                : isMe
                                  ? "bg-blue-100 text-blue-900 font-bold border border-blue-300"
                                  : "bg-slate-100 text-slate-700 border border-slate-200"
                            }`}
                          >
                            <span>{u.name}</span>
                            {isMe && <span>(あなた)</span>}
                            {isApprover && <span>✓ OK設定者</span>}
                          </span>
                        );
                      })}
                    </div>

                    {/* Team Children Checklist (For Team Managers to verify children before approving) */}
                    {isTeam && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-slate-800">
                            🔍 配下の子要素（子チーム・メンバー）の履行状況 (
                            {
                              node.children.filter((c) => c.approval.isOk)
                                .length
                            }
                            /{node.children.length} OK)
                          </span>
                          {childrenAllOk ? (
                            <span className="font-bold text-emerald-700">
                              ✓
                              すべての子要素がOK済みです！責任者としてOKを設定できます
                            </span>
                          ) : (
                            <span className="font-semibold text-amber-800">
                              ※
                              すべての子要素がOKになると、このチームをOKに設定できます
                            </span>
                          )}
                        </div>

                        {node.children.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            子要素がまだ登録されていません（管理者画面から追加してください）。
                          </p>
                        ) : (
                          <ul className="divide-y divide-slate-200/70 rounded-lg border border-slate-200 bg-white px-3">
                            {node.children.map((child) => {
                              const latestChildMemo =
                                child.memos[child.memos.length - 1];
                              return (
                                <li
                                  key={child.id}
                                  className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                                >
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                      <span aria-hidden="true">
                                        {child.type === "team" ? "🏢" : "👤"}
                                      </span>
                                      <span className="font-bold text-slate-800">
                                        {child.name}
                                      </span>
                                      {child.approval.isOk ? (
                                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                                          ✓ OK (
                                          {child.approval.approvedByUserName})
                                        </span>
                                      ) : (
                                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                                          未完了
                                        </span>
                                      )}
                                    </div>
                                    {latestChildMemo && (
                                      <p className="text-[11px] text-slate-600 pl-6">
                                        💬 最新メモ (
                                        {latestChildMemo.authorName}
                                        ): 「{latestChildMemo.content}」
                                      </p>
                                    )}
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    )}

                    {/* Existing Memos & Quick Memo + Approval Action Bar */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-slate-100 items-start">
                      {/* Left: Memos History & Input */}
                      <div className="lg:col-span-7 space-y-2.5">
                        <p className="text-xs font-bold text-slate-700">
                          💬 引き継ぎ・確認報告メモ ({node.memos.length}件)
                        </p>

                        {node.memos.length > 0 && (
                          <ul className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                            {node.memos.map((memo) => (
                              <li
                                key={memo.id}
                                className="rounded-lg border border-amber-200/80 bg-amber-50/50 px-3 py-2 text-xs"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-slate-800">
                                    {memo.authorName}
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <span className="text-[11px] text-slate-500">
                                      {memo.createdAt}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onDeleteMemo(node.id, memo.id)
                                      }
                                      className="text-[11px] text-slate-400 hover:text-rose-600"
                                    >
                                      削除
                                    </button>
                                  </div>
                                </div>
                                <p className="mt-1 text-slate-700 whitespace-pre-wrap">
                                  {memo.content}
                                </p>
                              </li>
                            ))}
                          </ul>
                        )}

                        <div className="flex gap-2">
                          <input
                            type="text"
                            aria-label={`${node.name}への確認メモ`}
                            placeholder={`${currentUser?.name}として確認メモを入力（任意）...`}
                            value={memoDraft}
                            onChange={(e) =>
                              handleMemoChange(node.id, e.target.value)
                            }
                            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={!memoDraft.trim()}
                            onClick={() => handleAddMemoOnly(node.id)}
                            className="shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
                          >
                            メモのみ追加
                          </button>
                        </div>
                      </div>

                      {/* Right: Fulfillment OK Action Box */}
                      <div className="lg:col-span-5 flex flex-col justify-end">
                        {node.approval.isOk ? (
                          <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 flex items-center justify-between gap-3">
                            <div className="text-xs text-emerald-950">
                              <p className="font-bold">✓ 履行OK設定済み</p>
                              <p className="text-[11px] text-emerald-800">
                                {node.approval.approvedByUserName} (
                                {node.approval.approvedAt})
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onUnapproveNode(node.id)}
                              className="shrink-0 rounded-lg border border-emerald-400 bg-white px-3 py-1.5 text-xs font-bold text-emerald-900 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                            >
                              OKを取り消す
                            </button>
                          </div>
                        ) : canApproveNow ? (
                          <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 space-y-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleApproveWithOptionalMemo(node)
                              }
                              className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-emerald-700 transition-colors"
                            >
                              ✓{" "}
                              {memoDraft.trim()
                                ? "メモを残して履行OKにする"
                                : `${
                                    isAssignedToMe
                                      ? currentUser?.name
                                      : (assignedUsers[0]?.name ?? "担当者")
                                  } として履行OKにする`}
                            </button>
                            <p className="text-[11px] text-center text-emerald-900">
                              {isTeam
                                ? "全子要素のOKを確認したため、責任者として承認します"
                                : "担当メンバーとして履行完了（OK）を記録します"}
                            </p>
                          </div>
                        ) : (
                          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 space-y-1">
                            <p className="font-bold">
                              🔒 子要素がすべてOKになると承認できます
                            </p>
                            <p className="text-[11px] text-amber-800">
                              まだ未完了の子要素があります。配下のチーム・メンバーのOK設定が完了するまでお待ちください。
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
