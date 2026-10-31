"use client";

import { useMemo, useState } from "react";
import { INITIAL_TASKS, INITIAL_USERS } from "@/data/initialData";
import type { NodeType, RikoNode, RikoTask, User } from "@/types/riko";
import {
  addChildToNode,
  areAllChildrenOk,
  cloneTreeStructure,
  deleteNodeFromTree,
  findNodeById,
  getNodePath,
  getTreeStats,
  updateNodeInTree,
} from "@/utils/treeUtils";
import { NodeDetailPanel } from "./NodeDetailPanel";
import { TreeNodeItem } from "./TreeNodeItem";

const AVATAR_COLORS = [
  "bg-indigo-600",
  "bg-blue-600",
  "bg-emerald-600",
  "bg-teal-600",
  "bg-amber-600",
  "bg-rose-600",
  "bg-violet-600",
  "bg-cyan-600",
];

function formatNow(): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

export function RikoApp() {
  const [users, setUsers] = useState<User[]>(INITIAL_USERS);
  const [tasks, setTasks] = useState<RikoTask[]>(INITIAL_TASKS);
  const [selectedTaskId, setSelectedTaskId] = useState<string>(
    INITIAL_TASKS[0].id,
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    INITIAL_TASKS[0].rootNodes[0]?.children[0]?.children[0]?.id ??
      INITIAL_TASKS[0].rootNodes[0]?.id ??
      null,
  );
  const [currentUserId, setCurrentUserId] = useState<string>(
    INITIAL_USERS[2].id, // 高橋 誠 (プロダクト開発部 部長)
  );
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());

  // Task editing state
  const [isEditingTask, setIsEditingTask] = useState<boolean>(false);
  const [taskTitleDraft, setTaskTitleDraft] = useState<string>("");
  const [taskDescDraft, setTaskDescDraft] = useState<string>("");
  const [taskDueDraft, setTaskDueDraft] = useState<string>("");

  // New Task creation modal state
  const [showNewTaskModal, setShowNewTaskModal] = useState<boolean>(false);
  const [newTaskTitle, setNewTaskTitle] = useState<string>("");
  const [newTaskDesc, setNewTaskDesc] = useState<string>("");
  const [newTaskDue, setNewTaskDue] = useState<string>("2026-12-15");
  const [newTaskTemplateId, setNewTaskTemplateId] = useState<string>(
    INITIAL_TASKS[0].id,
  );

  // Add Node (Child or Root) modal state
  const [addNodeModal, setAddNodeModal] = useState<{
    open: boolean;
    parentId: string | null; // null means root node
    type: NodeType;
  }>({ open: false, parentId: null, type: "member" });
  const [newNodeName, setNewNodeName] = useState<string>("");
  const [newNodeAdditionalDesc, setNewNodeAdditionalDesc] =
    useState<string>("");
  const [newNodeAssignedIds, setNewNodeAssignedIds] = useState<string[]>([]);

  const usersMap = useMemo(() => {
    const map = new Map<string, User>();
    for (const u of users) {
      map.set(u.id, u);
    }
    return map;
  }, [users]);

  const currentTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) ?? tasks[0],
    [tasks, selectedTaskId],
  );

  const selectedNode = useMemo(() => {
    if (!currentTask || !selectedNodeId) return undefined;
    return findNodeById(currentTask.rootNodes, selectedNodeId);
  }, [currentTask, selectedNodeId]);

  const breadcrumbPath = useMemo(() => {
    if (!currentTask || !selectedNodeId) return [];
    return getNodePath(currentTask.rootNodes, selectedNodeId) ?? [];
  }, [currentTask, selectedNodeId]);

  const stats = useMemo(
    () =>
      currentTask
        ? getTreeStats(currentTask.rootNodes)
        : {
            totalNodes: 0,
            okNodes: 0,
            teamCount: 0,
            okTeamCount: 0,
            memberCount: 0,
            okMemberCount: 0,
            readyForTeamApprovalCount: 0,
          },
    [currentTask],
  );

  const updateCurrentTaskNodes = (
    updater: (nodes: RikoNode[]) => RikoNode[],
  ) => {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === currentTask.id
          ? { ...task, rootNodes: updater(task.rootNodes) }
          : task,
      ),
    );
  };

  // Switch task
  const handleSelectTask = (taskId: string) => {
    setSelectedTaskId(taskId);
    setIsEditingTask(false);
    const target = tasks.find((t) => t.id === taskId);
    if (target && target.rootNodes.length > 0) {
      setSelectedNodeId(target.rootNodes[0].id);
    } else {
      setSelectedNodeId(null);
    }
  };

  // Start editing task title/description
  const handleStartEditTask = () => {
    setTaskTitleDraft(currentTask.title);
    setTaskDescDraft(currentTask.description);
    setTaskDueDraft(currentTask.dueDate);
    setIsEditingTask(true);
  };

  const handleSaveTaskMeta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitleDraft.trim()) return;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === currentTask.id
          ? {
              ...t,
              title: taskTitleDraft.trim(),
              description: taskDescDraft.trim(),
              dueDate: taskDueDraft,
            }
          : t,
      ),
    );
    setIsEditingTask(false);
  };

  // Create new RikoTask
  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const templateTask = tasks.find((t) => t.id === newTaskTemplateId);
    const initialNodes: RikoNode[] = templateTask
      ? cloneTreeStructure(templateTask.rootNodes, false)
      : [
          {
            id: `node-root-${Date.now()}`,
            name: "全社統括チーム",
            type: "team",
            additionalDescription: "",
            assignedUserIds: [currentUserId],
            approval: { isOk: false },
            memos: [],
            children: [],
          },
        ];

    const created: RikoTask = {
      id: `task-${Date.now()}`,
      title: newTaskTitle.trim(),
      description: newTaskDesc.trim(),
      dueDate: newTaskDue,
      createdAt: formatNow().slice(0, 10),
      rootNodes: initialNodes,
    };

    setTasks((prev) => [created, ...prev]);
    setSelectedTaskId(created.id);
    setSelectedNodeId(created.rootNodes[0]?.id ?? null);
    setNewTaskTitle("");
    setNewTaskDesc("");
    setShowNewTaskModal(false);
  };

  // Toggle collapse
  const handleToggleCollapse = (nodeId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  };

  // Approve node (mark OK)
  const handleApproveNode = (nodeId: string, actingUserId: string) => {
    const actingUser = usersMap.get(actingUserId);
    if (!actingUser) return;

    updateCurrentTaskNodes((nodes) =>
      updateNodeInTree(nodes, nodeId, (node) => {
        if (node.type === "team" && !areAllChildrenOk(node)) {
          return node;
        }
        return {
          ...node,
          approval: {
            isOk: true,
            approvedByUserId: actingUser.id,
            approvedByUserName: actingUser.name,
            approvedAt: formatNow(),
          },
        };
      }),
    );
  };

  // Quick approve from tree card (uses currentUserId if assigned, otherwise first assigned user)
  const handleQuickApprove = (node: RikoNode) => {
    if (node.assignedUserIds.length === 0) return;
    const actingId = node.assignedUserIds.includes(currentUserId)
      ? currentUserId
      : node.assignedUserIds[0];
    handleApproveNode(node.id, actingId);
    setSelectedNodeId(node.id);
  };

  // Unapprove node (reset OK to false; parent teams automatically reconcile)
  const handleUnapproveNode = (nodeId: string) => {
    updateCurrentTaskNodes((nodes) =>
      updateNodeInTree(nodes, nodeId, (node) => ({
        ...node,
        approval: { isOk: false },
      })),
    );
  };

  // Update node name & additionalDescription
  const handleUpdateNodeMeta = (
    nodeId: string,
    name: string,
    additionalDescription: string,
  ) => {
    updateCurrentTaskNodes((nodes) =>
      updateNodeInTree(nodes, nodeId, (node) => ({
        ...node,
        name,
        additionalDescription,
      })),
    );
  };

  // Add user to node
  const handleAddUserToNode = (nodeId: string, userId: string) => {
    updateCurrentTaskNodes((nodes) =>
      updateNodeInTree(nodes, nodeId, (node) => {
        if (node.assignedUserIds.includes(userId)) return node;
        return {
          ...node,
          assignedUserIds: [...node.assignedUserIds, userId],
        };
      }),
    );
  };

  // Remove user from node
  const handleRemoveUserFromNode = (nodeId: string, userId: string) => {
    updateCurrentTaskNodes((nodes) =>
      updateNodeInTree(nodes, nodeId, (node) => ({
        ...node,
        assignedUserIds: node.assignedUserIds.filter((id) => id !== userId),
      })),
    );
  };

  // Create new user & assign to node
  const handleCreateAndAssignUser = (
    nodeId: string,
    name: string,
    department: string,
  ) => {
    const newUser: User = {
      id: `u-${Date.now()}`,
      name,
      department,
      avatarColor: AVATAR_COLORS[users.length % AVATAR_COLORS.length],
    };
    setUsers((prev) => [...prev, newUser]);
    handleAddUserToNode(nodeId, newUser.id);
  };

  // Add memo to node
  const handleAddMemo = (nodeId: string, authorId: string, content: string) => {
    const author = usersMap.get(authorId);
    if (!author) return;
    const newMemo = {
      id: `memo-${Date.now()}`,
      authorId: author.id,
      authorName: author.name,
      content,
      createdAt: formatNow(),
    };
    updateCurrentTaskNodes((nodes) =>
      updateNodeInTree(nodes, nodeId, (node) => ({
        ...node,
        memos: [...node.memos, newMemo],
      })),
    );
  };

  // Delete memo
  const handleDeleteMemo = (nodeId: string, memoId: string) => {
    updateCurrentTaskNodes((nodes) =>
      updateNodeInTree(nodes, nodeId, (node) => ({
        ...node,
        memos: node.memos.filter((m) => m.id !== memoId),
      })),
    );
  };

  // Open add child / root modal
  const handleOpenAddChildModal = (
    parentId: string | null,
    defaultType: NodeType,
  ) => {
    setAddNodeModal({ open: true, parentId, type: defaultType });
    setNewNodeName("");
    setNewNodeAdditionalDesc("");
    setNewNodeAssignedIds([currentUserId]);
  };

  // Submit add child / root node
  const handleCreateNode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNodeName.trim()) return;

    const newNode: RikoNode = {
      id: `node-${Date.now()}`,
      name: newNodeName.trim(),
      type: addNodeModal.type,
      additionalDescription: newNodeAdditionalDesc.trim(),
      assignedUserIds: newNodeAssignedIds,
      approval: { isOk: false },
      memos: [],
      children: [],
    };

    if (addNodeModal.parentId === null) {
      updateCurrentTaskNodes((nodes) => [...nodes, newNode]);
    } else {
      const parentId = addNodeModal.parentId;
      updateCurrentTaskNodes((nodes) =>
        addChildToNode(nodes, parentId, newNode),
      );
      setCollapsedIds((prev) => {
        const next = new Set(prev);
        next.delete(parentId);
        return next;
      });
    }

    setSelectedNodeId(newNode.id);
    setAddNodeModal({ open: false, parentId: null, type: "member" });
  };

  // Delete node
  const handleDeleteNode = (nodeId: string) => {
    updateCurrentTaskNodes((nodes) => deleteNodeFromTree(nodes, nodeId));
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(currentTask.rootNodes[0]?.id ?? null);
    }
  };

  const progressPercent =
    stats.totalNodes > 0
      ? Math.round((stats.okNodes / stats.totalNodes) * 100)
      : 0;

  const isAllRootOk =
    currentTask.rootNodes.length > 0 &&
    currentTask.rootNodes.every((r) => r.approval.isOk);

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white font-bold shadow-xs">
              履
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                組織ツリー履行管理システム
              </h1>
              <p className="text-xs text-slate-500">
                チーム・メンバー階層のボトムアップ履行確認プロトタイプ
              </p>
            </div>
          </div>

          {/* Current User Switcher */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
              <label
                htmlFor="current-user-switcher"
                className="font-semibold text-slate-600"
              >
                現在の操作ユーザー:
              </label>
              <select
                id="current-user-switcher"
                value={currentUserId}
                onChange={(e) => setCurrentUserId(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}（{u.department}）
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowNewTaskModal(true)}
              className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 transition-colors"
            >
              + 新規履行管理を作成
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col lg:flex-row gap-6 px-4 py-6 sm:px-6">
        {/* Left Navigation: Fulfillment Tasks List */}
        <nav
          aria-label="履行案件一覧"
          className="w-full lg:w-72 shrink-0 space-y-4"
        >
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                履行管理案件 ({tasks.length})
              </h2>
              <button
                type="button"
                onClick={() => setShowNewTaskModal(true)}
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
                      onClick={() => handleSelectTask(task.id)}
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
            <h2 className="font-bold text-slate-900 text-xs">
              履行管理のルール
            </h2>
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
        </nav>

        {/* Center + Right Main Workspace */}
        <main className="flex-1 min-w-0 space-y-5">
          {/* Task Title, Description, Progress Banner */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            {!isEditingTask ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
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
                  {currentTask.description ||
                    "（詳細説明は設定されていません）"}
                </p>
              </div>
            ) : (
              <form
                onSubmit={handleSaveTaskMeta}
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
                    チーム・メンバー ツリー構造
                  </h2>
                  <p className="text-xs text-slate-500">
                    ノードをクリックすると右パネルで詳細・追加説明・メモ・担当者を編集できます
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCollapsedIds(new Set())}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                  >
                    すべて展開
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenAddChildModal(null, "team")}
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
                    onClick={() => handleOpenAddChildModal(null, "team")}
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
                      onSelectNode={setSelectedNodeId}
                      onToggleCollapse={handleToggleCollapse}
                      onQuickApprove={handleQuickApprove}
                      onQuickUnapprove={handleUnapproveNode}
                      onOpenAddChildModal={(parentId, defaultType) =>
                        handleOpenAddChildModal(parentId, defaultType)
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
                  onSelectNode={setSelectedNodeId}
                  onUpdateNodeMeta={handleUpdateNodeMeta}
                  onApproveNode={handleApproveNode}
                  onUnapproveNode={handleUnapproveNode}
                  onAddUserToNode={handleAddUserToNode}
                  onRemoveUserFromNode={handleRemoveUserFromNode}
                  onCreateAndAssignUser={handleCreateAndAssignUser}
                  onAddMemo={handleAddMemo}
                  onDeleteMemo={handleDeleteMemo}
                  onOpenAddChildModal={(parentId, defaultType) =>
                    handleOpenAddChildModal(parentId, defaultType)
                  }
                  onDeleteNode={handleDeleteNode}
                />
              ) : (
                <aside className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                  左のツリーからチームまたはメンバーノードを選択してください。
                </aside>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* Modal: Add Child or Root Node */}
      {addNodeModal.open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-node-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2
                id="add-node-modal-title"
                className="text-base font-bold text-slate-900"
              >
                {addNodeModal.parentId === null
                  ? "ルートノードを追加"
                  : "子要素（チームまたはメンバー）を追加"}
              </h2>
              <button
                type="button"
                onClick={() =>
                  setAddNodeModal({
                    open: false,
                    parentId: null,
                    type: "member",
                  })
                }
                className="text-xs font-semibold text-slate-400 hover:text-slate-600"
              >
                ✕ 閉じる
              </button>
            </div>

            <form onSubmit={handleCreateNode} className="space-y-4">
              {/* Node Type Selection */}
              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-slate-700">
                  ノード種別
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setAddNodeModal((prev) => ({ ...prev, type: "team" }))
                    }
                    className={`rounded-xl border p-3 text-left text-xs transition-all ${
                      addNodeModal.type === "team"
                        ? "border-indigo-600 bg-indigo-50 font-bold text-indigo-900 ring-2 ring-indigo-500/20"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <div className="font-bold">🏢 チームノード</div>
                    <div className="mt-0.5 text-[11px] font-normal text-slate-500">
                      子にチーム・メンバーを持て、全子のOK後に責任者が承認
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setAddNodeModal((prev) => ({ ...prev, type: "member" }))
                    }
                    className={`rounded-xl border p-3 text-left text-xs transition-all ${
                      addNodeModal.type === "member"
                        ? "border-indigo-600 bg-indigo-50 font-bold text-indigo-900 ring-2 ring-indigo-500/20"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <div className="font-bold">👤 メンバーノード</div>
                    <div className="mt-0.5 text-[11px] font-normal text-slate-500">
                      複数ユーザーを登録し、誰か1人がOKすればOK状態
                    </div>
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="new-node-name"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  {addNodeModal.type === "team"
                    ? "チーム名"
                    : "メンバーノード名"}
                </label>
                <input
                  id="new-node-name"
                  type="text"
                  required
                  placeholder={
                    addNodeModal.type === "team"
                      ? "例: 品質保証部 / インフラグループ"
                      : "例: QA担当メンバー / セキュリティ監査担当"
                  }
                  value={newNodeName}
                  onChange={(e) => setNewNodeName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="new-node-desc"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  このノードの追加説明（任意）
                </label>
                <textarea
                  id="new-node-desc"
                  rows={2}
                  placeholder="このノード固有の履行確認ポイントや注意事項を入力..."
                  value={newNodeAdditionalDesc}
                  onChange={(e) => setNewNodeAdditionalDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <span className="block text-xs font-bold text-slate-700 mb-1.5">
                  {addNodeModal.type === "team"
                    ? "責任者を選択（複数選択可・誰か1人がOKで承認）"
                    : "メンバーユーザーを選択（複数選択可・誰か1人がOKで完了）"}
                </span>
                <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 p-2 space-y-1">
                  {users.map((u) => {
                    const checked = newNodeAssignedIds.includes(u.id);
                    return (
                      <label
                        key={u.id}
                        className="flex items-center gap-2 rounded-md px-2 py-1 text-xs hover:bg-slate-50 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setNewNodeAssignedIds((prev) => [...prev, u.id]);
                            } else {
                              setNewNodeAssignedIds((prev) =>
                                prev.filter((id) => id !== u.id),
                              );
                            }
                          }}
                        />
                        <span className="font-semibold text-slate-800">
                          {u.name}
                        </span>
                        <span className="text-slate-500">({u.department})</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    setAddNodeModal({
                      open: false,
                      parentId: null,
                      type: "member",
                    })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  ノードを追加する
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create New Fulfillment Task */}
      {showNewTaskModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-task-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2
                id="new-task-modal-title"
                className="text-base font-bold text-slate-900"
              >
                新規の履行管理案件を作成
              </h2>
              <button
                type="button"
                onClick={() => setShowNewTaskModal(false)}
                className="text-xs font-semibold text-slate-400 hover:text-slate-600"
              >
                ✕ 閉じる
              </button>
            </div>

            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <label
                  htmlFor="new-task-title"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  履行タイトル
                </label>
                <input
                  id="new-task-title"
                  type="text"
                  required
                  placeholder="例: 2026年冬 個人情報保護研修の受講および確認"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="new-task-desc"
                  className="block text-xs font-bold text-slate-700 mb-1"
                >
                  履行の詳細
                </label>
                <textarea
                  id="new-task-desc"
                  rows={3}
                  placeholder="この履行管理の目的や全体の手順・判断基準を入力してください..."
                  value={newTaskDesc}
                  onChange={(e) => setNewTaskDesc(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="new-task-due"
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    履行期限
                  </label>
                  <input
                    id="new-task-due"
                    type="date"
                    value={newTaskDue}
                    onChange={(e) => setNewTaskDue(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="new-task-template"
                    className="block text-xs font-bold text-slate-700 mb-1"
                  >
                    初期ツリー構成
                  </label>
                  <select
                    id="new-task-template"
                    value={newTaskTemplateId}
                    onChange={(e) => setNewTaskTemplateId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    {tasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        「{t.title.slice(0, 18)}...」の組織構成を流用
                      </option>
                    ))}
                    <option value="__empty__">
                      最小構成（ルートチーム1つのみ）で作成
                    </option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewTaskModal(false)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                >
                  履行管理を作成する
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
