"use client";

import { useMemo, useState } from "react";
import type { NodeType, RikoNode, RikoTask, User } from "@/types/riko";
import {
  areAllChildrenOk,
  flattenTreeWithPaths,
  getTreeStats,
} from "@/utils/treeUtils";
import { NodeDetailPanel } from "./NodeDetailPanel";
import { TreeNodeItem } from "./TreeNodeItem";

interface AdminViewProps {
  tasks: RikoTask[];
  currentTask: RikoTask;
  users: User[];
  usersMap: Map<string, User>;
  currentUserId: string;
  selectedNodeId: string | null;
  selectedNode: RikoNode | undefined;
  breadcrumbPath: RikoNode[];
  collapsedIds: Set<string>;
  onSelectTask: (taskId: string) => void;
  onSelectNode: (nodeId: string) => void;
  onToggleCollapse: (nodeId: string) => void;
  onExpandAll: () => void;
  onOpenNewTaskModal: () => void;
  onSaveTaskMeta: (title: string, description: string, dueDate: string) => void;
  onUpdateNodeMeta: (
    nodeId: string,
    name: string,
    additionalDescription: string,
  ) => void;
  onApproveNode: (nodeId: string, actingUserId: string) => void;
  onQuickApprove: (node: RikoNode) => void;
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
  onOpenAddChildModal: (parentId: string | null, defaultType: NodeType) => void;
  onDeleteNode: (nodeId: string) => void;
}

type AdminTableFilter = "all" | "incomplete" | "ready_team" | "ok";

export function AdminView({
  tasks,
  currentTask,
  users,
  usersMap,
  currentUserId,
  selectedNodeId,
  selectedNode,
  breadcrumbPath,
  collapsedIds,
  onSelectTask,
  onSelectNode,
  onToggleCollapse,
  onExpandAll,
  onOpenNewTaskModal,
  onSaveTaskMeta,
  onUpdateNodeMeta,
  onApproveNode,
  onQuickApprove,
  onUnapproveNode,
  onAddUserToNode,
  onRemoveUserFromNode,
  onCreateAndAssignUser,
  onAddMemo,
  onDeleteMemo,
  onOpenAddChildModal,
  onDeleteNode,
}: AdminViewProps) {
  const [isEditingTask, setIsEditingTask] = useState<boolean>(false);
  const [taskTitleDraft, setTaskTitleDraft] = useState<string>("");
  const [taskDescDraft, setTaskDescDraft] = useState<string>("");
  const [taskDueDraft, setTaskDueDraft] = useState<string>("");
  const [tableFilter, setTableFilter] = useState<AdminTableFilter>("all");

  const stats = useMemo(
    () => getTreeStats(currentTask.rootNodes),
    [currentTask.rootNodes],
  );

  const flattenedNodes = useMemo(
    () => flattenTreeWithPaths(currentTask.rootNodes),
    [currentTask.rootNodes],
  );

  const filteredTableNodes = useMemo(() => {
    return flattenedNodes.filter(({ node }) => {
      if (tableFilter === "all") return true;
      if (tableFilter === "ok") return node.approval.isOk;
      if (tableFilter === "incomplete") return !node.approval.isOk;
      if (tableFilter === "ready_team") {
        return (
          node.type === "team" && !node.approval.isOk && areAllChildrenOk(node)
        );
      }
      return true;
    });
  }, [flattenedNodes, tableFilter]);

  const progressPercent =
    stats.totalNodes > 0
      ? Math.round((stats.okNodes / stats.totalNodes) * 100)
      : 0;

  const isAllRootOk =
    currentTask.rootNodes.length > 0 &&
    currentTask.rootNodes.every((r) => r.approval.isOk);

  const handleStartEditTask = () => {
    setTaskTitleDraft(currentTask.title);
    setTaskDescDraft(currentTask.description);
    setTaskDueDraft(currentTask.dueDate);
    setIsEditingTask(true);
  };

  const handleSubmitTaskMeta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitleDraft.trim()) return;
    onSaveTaskMeta(taskTitleDraft.trim(), taskDescDraft.trim(), taskDueDraft);
    setIsEditingTask(false);
  };

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col lg:flex-row gap-6 px-4 py-6 sm:px-6">
      {/* Left Navigation: Fulfillment Tasks List & Admin Controls */}
      <aside
        aria-label="管理者用・履行案件一覧"
        className="w-full lg:w-72 shrink-0 space-y-4"
      >
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2 py-0.5 text-[11px] font-bold text-white">
              🛡️ 管理者モード
            </span>
          </div>
          <p className="text-xs text-slate-700 leading-relaxed">
            全体の履行進捗のモニタリング、未完了ノードの特定、組織ツリー構造・担当者・追加説明の編集が行えます。
          </p>
          <button
            type="button"
            onClick={onOpenNewTaskModal}
            className="w-full rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 transition-colors"
          >
            + 新規履行管理を作成
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              履行管理案件 ({tasks.length})
            </h2>
            <button
              type="button"
              onClick={onOpenNewTaskModal}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
            >
              + 追加
            </button>
          </div>

          <ul className="space-y-2">
            {tasks.map((task) => {
              const tStats = getTreeStats(task.rootNodes);
              const pct =
                tStats.totalNodes > 0
                  ? Math.round((tStats.okNodes / tStats.totalNodes) * 100)
                  : 0;
              const isSelected = task.id === currentTask.id;
              const rootCompleted =
                task.rootNodes.length > 0 &&
                task.rootNodes.every((r) => r.approval.isOk);

              return (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingTask(false);
                      onSelectTask(task.id);
                    }}
                    className={`w-full rounded-xl border p-3 text-left transition-all space-y-2 ${
                      isSelected
                        ? "border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-500/20"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 line-clamp-2">
                        {task.title}
                      </span>
                      {rootCompleted ? (
                        <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          完了
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                          {pct}%
                        </span>
                      )}
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full bg-emerald-500 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        OK: {tStats.okNodes}/{tStats.totalNodes} ノード
                      </span>
                      <span>期限: {task.dueDate}</span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* System Rule Legend Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2.5 text-xs text-slate-600">
          <h2 className="font-bold text-slate-900 text-xs">履行管理のルール</h2>
          <ul className="space-y-2 leading-relaxed">
            <li className="flex gap-2">
              <span aria-hidden="true" className="shrink-0">
                👤
              </span>
              <span>
                <strong className="text-slate-800">メンバーノード:</strong>{" "}
                複数ユーザーを登録でき、<strong>誰か1人がOK設定</strong>
                すればOK状態になります。
              </span>
            </li>
            <li className="flex gap-2">
              <span aria-hidden="true" className="shrink-0">
                🏢
              </span>
              <span>
                <strong className="text-slate-800">チームノード:</strong>{" "}
                子にチームかメンバーを持てます。
                <strong>子の要素すべてがOK</strong>
                を確認できた場合のみ、複数登録できる
                <strong>責任者の誰か1人がOK設定</strong>
                することでOK状態になります。
              </span>
            </li>
            <li className="flex gap-2">
              <span aria-hidden="true" className="shrink-0">
                📝
              </span>
              <span>
                <strong className="text-slate-800">追加説明・メモ:</strong>{" "}
                履行ごとのタイトル・詳細に加え、各ノードに追加説明を設定でき、担当者がメモを残せます。
              </span>
            </li>
          </ul>
        </div>
      </aside>

      {/* Center + Right Main Workspace */}
      <div className="flex-1 min-w-0 space-y-5">
        {/* Task Title, Description, Progress Banner */}
        <section
          aria-label="履行案件の全体進捗と設定"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
        >
          {!isEditingTask ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-100 px-3 py-0.5 text-xs font-bold text-indigo-900 border border-indigo-300">
                      🛡️ 管理者の画面（履行確認・ツリー設定）
                    </span>
                    {isAllRootOk ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-bold text-emerald-800 border border-emerald-300">
                        ✓ 全社履行完了
                      </span>
                    ) : stats.readyForTeamApprovalCount > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-0.5 text-xs font-bold text-amber-900 border border-amber-300">
                        ⚡ 責任者承認可能なチームが{" "}
                        {stats.readyForTeamApprovalCount} 件あります
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-0.5 text-xs font-semibold text-blue-700 border border-blue-200">
                        履行確認 進行中
                      </span>
                    )}
                    <span className="text-xs text-slate-500">
                      期限: <strong>{currentTask.dueDate}</strong>
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {currentTask.title}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={handleStartEditTask}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  ✎ 履行のタイトル・詳細を編集
                </button>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed bg-slate-50 rounded-xl p-3.5 border border-slate-200/80">
                {currentTask.description || "（詳細説明は設定されていません）"}
              </p>
            </div>
          ) : (
            <form
              onSubmit={handleSubmitTaskMeta}
              className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/30 p-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  履行のタイトル・詳細の編集
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-3">
                  <label
                    htmlFor="task-title-input"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    履行タイトル
                  </label>
                  <input
                    id="task-title-input"
                    type="text"
                    required
                    value={taskTitleDraft}
                    onChange={(e) => setTaskTitleDraft(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="task-due-input"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    履行期限
                  </label>
                  <input
                    id="task-due-input"
                    type="date"
                    value={taskDueDraft}
                    onChange={(e) => setTaskDueDraft(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="task-desc-input"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  履行の詳細説明
                </label>
                <textarea
                  id="task-desc-input"
                  rows={3}
                  value={taskDescDraft}
                  onChange={(e) => setTaskDescDraft(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditingTask(false)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  保存する
                </button>
              </div>
            </form>
          )}

          {/* Summary Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
              <p className="text-[11px] font-semibold text-slate-500">
                全体進捗率
              </p>
              <p className="text-lg font-bold text-slate-900">
                {progressPercent}%{" "}
                <span className="text-xs font-normal text-slate-500">
                  ({stats.okNodes}/{stats.totalNodes})
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
              <p className="text-[11px] font-semibold text-slate-500">
                メンバーノード履行
              </p>
              <p className="text-lg font-bold text-slate-900">
                {stats.okMemberCount} / {stats.memberCount}{" "}
                <span className="text-xs font-normal text-slate-500">OK</span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
              <p className="text-[11px] font-semibold text-slate-500">
                チームノード承認
              </p>
              <p className="text-lg font-bold text-slate-900">
                {stats.okTeamCount} / {stats.teamCount}{" "}
                <span className="text-xs font-normal text-slate-500">OK</span>
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-3.5 py-2.5">
              <p className="text-[11px] font-semibold text-amber-800">
                承認可能（子すべてOK）
              </p>
              <p className="text-lg font-bold text-amber-900">
                {stats.readyForTeamApprovalCount}{" "}
                <span className="text-xs font-normal text-amber-800">
                  チーム
                </span>
              </p>
            </div>
          </div>
        </section>

        {/* Admin Status Overview Table (Quick Bottleneck Finder) */}
        <section
          aria-label="全ノード履行状況一覧"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                全ノード履行状況・未完了チェック一覧
              </h2>
              <p className="text-xs text-slate-500">
                どのチーム・メンバーが未完了か、誰がいつOKにしたか、どんなメモが残されているかを一覧で確認できます
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTableFilter("all")}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                  tableFilter === "all"
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                すべて ({flattenedNodes.length})
              </button>
              <button
                type="button"
                onClick={() => setTableFilter("incomplete")}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                  tableFilter === "incomplete"
                    ? "bg-rose-600 text-white"
                    : "bg-rose-50 text-rose-800 hover:bg-rose-100"
                }`}
              >
                未完了のみ ({stats.totalNodes - stats.okNodes})
              </button>
              <button
                type="button"
                onClick={() => setTableFilter("ready_team")}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                  tableFilter === "ready_team"
                    ? "bg-amber-600 text-white"
                    : "bg-amber-50 text-amber-900 hover:bg-amber-100"
                }`}
              >
                責任者承認待ち ({stats.readyForTeamApprovalCount})
              </button>
              <button
                type="button"
                onClick={() => setTableFilter("ok")}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                  tableFilter === "ok"
                    ? "bg-emerald-600 text-white"
                    : "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                }`}
              >
                OK完了済み ({stats.okNodes})
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <caption className="sr-only">
                現在の履行案件における全チームおよびメンバーノードの履行状況一覧
              </caption>
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th scope="col" className="px-3.5 py-2.5 font-bold">
                    ノード名・階層
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-bold">
                    種別
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-bold">
                    責任者 / 登録メンバー
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-bold">
                    履行ステータス
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-bold">
                    最新メモ
                  </th>
                  <th scope="col" className="px-3 py-2.5 font-bold text-right">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTableNodes.map(({ node, depth }) => {
                  const isTeam = node.type === "team";
                  const childrenAllOk = areAllChildrenOk(node);
                  const assignedUsers = node.assignedUserIds
                    .map((id) => usersMap.get(id))
                    .filter((u): u is User => Boolean(u));
                  const latestMemo = node.memos[node.memos.length - 1];
                  const isSelected = node.id === selectedNodeId;

                  return (
                    <tr
                      key={node.id}
                      className={`transition-colors ${
                        isSelected ? "bg-blue-50/70" : "hover:bg-slate-50/80"
                      }`}
                    >
                      <th
                        scope="row"
                        className="px-3.5 py-2.5 font-bold text-slate-900"
                      >
                        <div
                          className="flex items-center gap-1.5"
                          style={{ paddingLeft: `${depth * 14}px` }}
                        >
                          {depth > 0 && (
                            <span
                              aria-hidden="true"
                              className="text-slate-400 font-normal"
                            >
                              └
                            </span>
                          )}
                          <span>{node.name}</span>
                        </div>
                      </th>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                            isTeam
                              ? "bg-indigo-50 text-indigo-800 border border-indigo-200"
                              : "bg-slate-100 text-slate-700 border border-slate-200"
                          }`}
                        >
                          <span aria-hidden="true">{isTeam ? "🏢" : "👤"}</span>
                          {isTeam ? "チーム" : "メンバー"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {assignedUsers.map((u) => (
                            <span
                              key={u.id}
                              className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700"
                            >
                              {u.name}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {node.approval.isOk ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                              ✓ OK ({node.approval.approvedByUserName})
                            </span>
                            <div className="text-[10px] text-slate-500 pl-1">
                              {node.approval.approvedAt}
                            </div>
                          </div>
                        ) : isTeam && childrenAllOk ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                            ⚡ 子すべてOK・責任者承認待ち
                          </span>
                        ) : isTeam ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                            子要素確認中 (
                            {
                              node.children.filter((c) => c.approval.isOk)
                                .length
                            }
                            /{node.children.length} OK)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-800">
                            未完了
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 max-w-xs">
                        {latestMemo ? (
                          <div className="truncate text-slate-600">
                            <span className="font-semibold text-slate-800">
                              {latestMemo.authorName}:
                            </span>{" "}
                            {latestMemo.content}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectNode(node.id)}
                          aria-label={`${node.name}の詳細・設定を開く`}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                        >
                          詳細・編集
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* 2-Column Workspace: Tree View (Left) & Node Detail Panel (Right) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Tree View Column */}
          <section
            aria-label="組織・履行ツリー構造"
            className="xl:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  チーム・メンバー ツリー構造の編集
                </h2>
                <p className="text-xs text-slate-500">
                  ノードをクリックすると右パネルで詳細・追加説明・メモ・担当者を管理できます
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onExpandAll}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  すべて展開
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAddChildModal(null, "team")}
                  className="rounded-lg bg-slate-800 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-700"
                >
                  + ルートチーム追加
                </button>
              </div>
            </div>

            {currentTask.rootNodes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center space-y-3">
                <p className="text-sm text-slate-600">
                  まだツリーにノードがありません。
                </p>
                <button
                  type="button"
                  onClick={() => onOpenAddChildModal(null, "team")}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
                >
                  + 最初のチームノードを追加
                </button>
              </div>
            ) : (
              <ul className="space-y-3">
                {currentTask.rootNodes.map((rootNode) => (
                  <TreeNodeItem
                    key={rootNode.id}
                    node={rootNode}
                    usersMap={usersMap}
                    selectedNodeId={selectedNodeId}
                    currentUserId={currentUserId}
                    collapsedIds={collapsedIds}
                    onSelectNode={onSelectNode}
                    onToggleCollapse={onToggleCollapse}
                    onQuickApprove={onQuickApprove}
                    onQuickUnapprove={onUnapproveNode}
                    onOpenAddChildModal={(parentId, defaultType) =>
                      onOpenAddChildModal(parentId, defaultType)
                    }
                  />
                ))}
              </ul>
            )}
          </section>

          {/* Right Inspector Column: Selected Node Details */}
          <div className="xl:col-span-5 xl:sticky xl:top-20">
            {selectedNode ? (
              <NodeDetailPanel
                node={selectedNode}
                breadcrumbPath={breadcrumbPath}
                users={users}
                usersMap={usersMap}
                currentUserId={currentUserId}
                onSelectNode={onSelectNode}
                onUpdateNodeMeta={onUpdateNodeMeta}
                onApproveNode={onApproveNode}
                onUnapproveNode={onUnapproveNode}
                onAddUserToNode={onAddUserToNode}
                onRemoveUserFromNode={onRemoveUserFromNode}
                onCreateAndAssignUser={onCreateAndAssignUser}
                onAddMemo={onAddMemo}
                onDeleteMemo={onDeleteMemo}
                onOpenAddChildModal={(parentId, defaultType) =>
                  onOpenAddChildModal(parentId, defaultType)
                }
                onDeleteNode={onDeleteNode}
              />
            ) : (
              <aside className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                左のツリーからチームまたはメンバーノードを選択してください。
              </aside>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
