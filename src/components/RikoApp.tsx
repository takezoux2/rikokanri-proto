"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { INITIAL_TASKS, INITIAL_USERS } from "@/data/initialData";
import type { NodeType, RikoNode, RikoTask, User } from "@/types/riko";
import {
  addChildToNode,
  areAllChildrenOk,
  cloneTreeStructure,
  deleteNodeFromTree,
  findNodeById,
  flattenTreeWithPaths,
  getNodePath,
  getTreeStats,
  updateNodeInTree,
} from "@/utils/treeUtils";
import { AdminView } from "./AdminView";
import { PerformerView } from "./PerformerView";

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

type ActiveTab = "performer" | "admin";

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
  const [activeTab, setActiveTab] = useState<ActiveTab>("performer");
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
    parentId: string | null;
    type: NodeType;
  }>({ open: false, parentId: null, type: "member" });
  const [newNodeName, setNewNodeName] = useState<string>("");
  const [newNodeAdditionalDesc, setNewNodeAdditionalDesc] =
    useState<string>("");
  const [newNodeAssignedIds, setNewNodeAssignedIds] = useState<string[]>([]);

  // Refs for accessible tab switching and native <dialog> modals
  const performerTabRef = useRef<HTMLButtonElement>(null);
  const adminTabRef = useRef<HTMLButtonElement>(null);
  const performerPanelRef = useRef<HTMLDivElement>(null);
  const adminPanelRef = useRef<HTMLDivElement>(null);
  const addNodeDialogRef = useRef<HTMLDialogElement>(null);
  const newTaskDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = addNodeDialogRef.current;
    if (!dialog) return;
    if (addNodeModal.open && !dialog.open) {
      dialog.showModal();
    } else if (!addNodeModal.open && dialog.open) {
      dialog.close();
    }
  }, [addNodeModal.open]);

  useEffect(() => {
    const dialog = newTaskDialogRef.current;
    if (!dialog) return;
    if (showNewTaskModal && !dialog.open) {
      dialog.showModal();
    } else if (!showNewTaskModal && dialog.open) {
      dialog.close();
    }
  }, [showNewTaskModal]);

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

  // Count how many nodes assigned to currentUserId can be acted on right now
  const myActionableCount = useMemo(() => {
    if (!currentTask) return 0;
    const flat = flattenTreeWithPaths(currentTask.rootNodes);
    let count = 0;
    for (const { node } of flat) {
      if (
        node.assignedUserIds.includes(currentUserId) &&
        !node.approval.isOk &&
        (node.type === "member" || areAllChildrenOk(node))
      ) {
        count += 1;
      }
    }
    return count;
  }, [currentTask, currentUserId]);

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

  // Switch tab with focus management
  const handleSwitchTab = (nextTab: ActiveTab, moveFocusToPanel = false) => {
    setActiveTab(nextTab);
    if (moveFocusToPanel) {
      requestAnimationFrame(() => {
        if (nextTab === "performer") {
          performerPanelRef.current?.focus();
        } else {
          adminPanelRef.current?.focus();
        }
      });
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const next: ActiveTab = activeTab === "performer" ? "admin" : "performer";
      setActiveTab(next);
      if (next === "performer") {
        performerTabRef.current?.focus();
      } else {
        adminTabRef.current?.focus();
      }
    } else if (e.key === "Home") {
      e.preventDefault();
      setActiveTab("performer");
      performerTabRef.current?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      setActiveTab("admin");
      adminTabRef.current?.focus();
    }
  };

  // Switch task
  const handleSelectTask = (taskId: string) => {
    setSelectedTaskId(taskId);
    const target = tasks.find((t) => t.id === taskId);
    if (target && target.rootNodes.length > 0) {
      setSelectedNodeId(target.rootNodes[0].id);
    } else {
      setSelectedNodeId(null);
    }
  };

  const handleSaveTaskMeta = (
    title: string,
    description: string,
    dueDate: string,
  ) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === currentTask.id
          ? {
              ...t,
              title,
              description,
              dueDate,
            }
          : t,
      ),
    );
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

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900">
      {/* Header with Role View Tabs */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto max-w-[1440px] px-4 pt-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white font-bold shadow-xs">
                履
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                  組織ツリー履行管理システム
                </h1>
                <p className="text-xs text-slate-500">
                  履行する人（担当者・責任者）と管理者の画面をタブで切り替えられます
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
            </div>
          </div>

          {/* Primary Tab Navigation: Performer Screen vs Admin Screen */}
          <div
            role="tablist"
            aria-label="画面モード切り替え"
            onKeyDown={handleTabKeyDown}
            className="flex flex-wrap gap-2 border-t border-slate-100 pt-2"
          >
            <button
              ref={performerTabRef}
              id="tab-performer"
              type="button"
              role="tab"
              aria-selected={activeTab === "performer"}
              aria-controls="panel-performer"
              tabIndex={activeTab === "performer" ? 0 : -1}
              onClick={() => handleSwitchTab("performer", true)}
              className={`group relative flex items-center gap-2.5 rounded-t-xl border-b-3 px-4 py-2.5 text-xs sm:text-sm font-bold transition-all ${
                activeTab === "performer"
                  ? "border-emerald-600 bg-emerald-50/70 text-emerald-950"
                  : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <span aria-hidden="true" className="text-base">
                👤
              </span>
              <span>履行する人の画面（メンバー・チーム責任者）</span>
              {myActionableCount > 0 ? (
                <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-extrabold text-white">
                  要対応 {myActionableCount}件
                </span>
              ) : (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                  対応待ち 0件
                </span>
              )}
            </button>

            <button
              ref={adminTabRef}
              id="tab-admin"
              type="button"
              role="tab"
              aria-selected={activeTab === "admin"}
              aria-controls="panel-admin"
              tabIndex={activeTab === "admin" ? 0 : -1}
              onClick={() => handleSwitchTab("admin", true)}
              className={`group relative flex items-center gap-2.5 rounded-t-xl border-b-3 px-4 py-2.5 text-xs sm:text-sm font-bold transition-all ${
                activeTab === "admin"
                  ? "border-indigo-600 bg-indigo-50/70 text-indigo-950"
                  : "border-transparent text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <span aria-hidden="true" className="text-base">
                🛡️
              </span>
              <span>履行を確認する管理者の画面（全体確認・ツリー設定）</span>
              <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-800">
                全体進捗 {progressPercent}%
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Landmark housing both cached SPA Tab Panels */}
      <main className="relative flex-1">
        {/* Tab Panel 1: Performer Screen */}
        <div
          ref={performerPanelRef}
          id="panel-performer"
          role="tabpanel"
          aria-labelledby="tab-performer"
          tabIndex={-1}
          inert={activeTab !== "performer" ? true : undefined}
          className={`spa-view focus:outline-none ${
            activeTab !== "performer" ? "inactive" : ""
          }`}
        >
          <PerformerView
            tasks={tasks}
            currentTask={currentTask}
            users={users}
            usersMap={usersMap}
            currentUserId={currentUserId}
            onSelectTask={handleSelectTask}
            onChangeCurrentUser={setCurrentUserId}
            onApproveNode={handleApproveNode}
            onUnapproveNode={handleUnapproveNode}
            onAddMemo={handleAddMemo}
            onDeleteMemo={handleDeleteMemo}
          />
        </div>

        {/* Tab Panel 2: Administrator Screen */}
        <div
          ref={adminPanelRef}
          id="panel-admin"
          role="tabpanel"
          aria-labelledby="tab-admin"
          tabIndex={-1}
          inert={activeTab !== "admin" ? true : undefined}
          className={`spa-view focus:outline-none ${
            activeTab !== "admin" ? "inactive" : ""
          }`}
        >
          <AdminView
            tasks={tasks}
            currentTask={currentTask}
            users={users}
            usersMap={usersMap}
            currentUserId={currentUserId}
            selectedNodeId={selectedNodeId}
            selectedNode={selectedNode}
            breadcrumbPath={breadcrumbPath}
            collapsedIds={collapsedIds}
            onSelectTask={handleSelectTask}
            onSelectNode={setSelectedNodeId}
            onToggleCollapse={handleToggleCollapse}
            onExpandAll={() => setCollapsedIds(new Set())}
            onOpenNewTaskModal={() => setShowNewTaskModal(true)}
            onSaveTaskMeta={handleSaveTaskMeta}
            onUpdateNodeMeta={handleUpdateNodeMeta}
            onApproveNode={handleApproveNode}
            onQuickApprove={handleQuickApprove}
            onUnapproveNode={handleUnapproveNode}
            onAddUserToNode={handleAddUserToNode}
            onRemoveUserFromNode={handleRemoveUserFromNode}
            onCreateAndAssignUser={handleCreateAndAssignUser}
            onAddMemo={handleAddMemo}
            onDeleteMemo={handleDeleteMemo}
            onOpenAddChildModal={handleOpenAddChildModal}
            onDeleteNode={handleDeleteNode}
          />
        </div>
      </main>

      {/* Native Modal Dialog: Add Child or Root Node */}
      <dialog
        ref={addNodeDialogRef}
        aria-labelledby="add-node-modal-title"
        onClose={() =>
          setAddNodeModal((prev) => ({
            ...prev,
            open: false,
          }))
        }
        {...({ closedby: "any" } as Record<string, string>)}
        className="m-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-xs"
      >
        <div className="space-y-4">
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
                {addNodeModal.type === "team" ? "チーム名" : "メンバーノード名"}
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
      </dialog>

      {/* Native Modal Dialog: Create New Fulfillment Task */}
      <dialog
        ref={newTaskDialogRef}
        aria-labelledby="new-task-modal-title"
        onClose={() => setShowNewTaskModal(false)}
        {...({ closedby: "any" } as Record<string, string>)}
        className="m-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-xs"
      >
        <div className="space-y-4">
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
      </dialog>
    </div>
  );
}
