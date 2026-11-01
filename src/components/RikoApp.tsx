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
  getAllCollapsibleNodeIds,
  getNodePath,
  getTreeStats,
  getUnrelatedCollapsibleNodeIds,
  resolveInheritedDueDate,
  updateNodeInTree,
} from "@/utils/treeUtils";
import { AdminView } from "./AdminView";
import { PerformerView } from "./PerformerView";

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

function getBestInitialNodeIdForUser(
  nodes: RikoNode[],
  userId: string,
): string | null {
  const flat = flattenTreeWithPaths(nodes);
  const actionableNode = flat.find(
    ({ node }) =>
      node.assignedUserIds.includes(userId) &&
      !node.approval.isOk &&
      (node.type === "member" || areAllChildrenOk(node)),
  );
  if (actionableNode) return actionableNode.node.id;

  const assignedNode = flat.find(({ node }) =>
    node.assignedUserIds.includes(userId),
  );
  if (assignedNode) return assignedNode.node.id;

  return nodes[0]?.id ?? null;
}

export function RikoApp() {
  const initialUserId = INITIAL_USERS[2].id;
  const initialTask = INITIAL_TASKS[0];

  const [activeTab, setActiveTab] = useState<ActiveTab>("performer");
  const [users, setUsers] = useState<User[]>(INITIAL_USERS);
  const [tasks, setTasks] = useState<RikoTask[]>(INITIAL_TASKS);
  const [selectedTaskId, setSelectedTaskId] = useState<string>(initialTask.id);
  const [currentUserId, setCurrentUserId] = useState<string>(initialUserId);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(() =>
    getBestInitialNodeIdForUser(initialTask.rootNodes, initialUserId),
  );

  // 対応者モードでは自分と関係ない要素を閉じた状態を初期値にする
  const [performerCollapsedIds, setPerformerCollapsedIds] = useState<
    Set<string>
  >(
    () =>
      new Set(
        getUnrelatedCollapsibleNodeIds(initialTask.rootNodes, initialUserId),
      ),
  );
  // 管理者モードの折りたたみ状態
  const [adminCollapsedIds, setAdminCollapsedIds] = useState<Set<string>>(
    new Set(),
  );

  const [showNewTaskModal, setShowNewTaskModal] = useState<boolean>(false);
  const [newTaskTitle, setNewTaskTitle] = useState<string>("");
  const [newTaskDesc, setNewTaskDesc] = useState<string>("");
  const [newTaskDue, setNewTaskDue] = useState<string>("2026-12-15");
  const [newTaskTemplateId, setNewTaskTemplateId] = useState<string>(
    INITIAL_TASKS[0].id,
  );

  const [addNodeModal, setAddNodeModal] = useState<{
    open: boolean;
    parentId: string | null;
    type: NodeType;
  }>({ open: false, parentId: null, type: "member" });
  const [newNodeName, setNewNodeName] = useState<string>("");
  const [newNodeDueDate, setNewNodeDueDate] = useState<string>("");
  const [newNodeAdditionalDesc, setNewNodeAdditionalDesc] =
    useState<string>("");
  const [newNodeAssignedIds, setNewNodeAssignedIds] = useState<string[]>([]);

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

  const addNodeInheritedDue = useMemo(() => {
    const parentPath =
      currentTask && addNodeModal.parentId
        ? (getNodePath(currentTask.rootNodes, addNodeModal.parentId) ?? [])
        : [];
    return resolveInheritedDueDate(parentPath, currentTask?.dueDate ?? "");
  }, [currentTask, addNodeModal.parentId]);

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

  const handleSelectTask = (taskId: string) => {
    setSelectedTaskId(taskId);
    const target = tasks.find((t) => t.id === taskId);
    if (target) {
      setPerformerCollapsedIds(
        new Set(
          getUnrelatedCollapsibleNodeIds(target.rootNodes, currentUserId),
        ),
      );
      setAdminCollapsedIds(new Set());
      setSelectedNodeId(
        getBestInitialNodeIdForUser(target.rootNodes, currentUserId),
      );
    } else {
      setSelectedNodeId(null);
    }
  };

  const handleChangeCurrentUser = (nextUserId: string) => {
    setCurrentUserId(nextUserId);
    if (currentTask) {
      setPerformerCollapsedIds(
        new Set(
          getUnrelatedCollapsibleNodeIds(currentTask.rootNodes, nextUserId),
        ),
      );
      setSelectedNodeId(
        getBestInitialNodeIdForUser(currentTask.rootNodes, nextUserId),
      );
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
    setPerformerCollapsedIds(
      new Set(getUnrelatedCollapsibleNodeIds(created.rootNodes, currentUserId)),
    );
    setAdminCollapsedIds(new Set());
    setSelectedNodeId(
      getBestInitialNodeIdForUser(created.rootNodes, currentUserId),
    );
    setNewTaskTitle("");
    setNewTaskDesc("");
    setShowNewTaskModal(false);
  };

  const handleTogglePerformerCollapse = (nodeId: string) => {
    setPerformerCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  };

  const handleToggleAdminCollapse = (nodeId: string) => {
    setAdminCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  };

  const handleCollapseAllPerformer = () => {
    if (!currentTask) return;
    setPerformerCollapsedIds(
      new Set(getAllCollapsibleNodeIds(currentTask.rootNodes)),
    );
  };

  const handleResetPerformerCollapseToRelated = () => {
    if (!currentTask) return;
    setPerformerCollapsedIds(
      new Set(
        getUnrelatedCollapsibleNodeIds(currentTask.rootNodes, currentUserId),
      ),
    );
  };

  const handleCollapseAllAdmin = () => {
    if (!currentTask) return;
    setAdminCollapsedIds(
      new Set(getAllCollapsibleNodeIds(currentTask.rootNodes)),
    );
  };

  const handleSelectNode = (nodeId: string) => {
    setSelectedNodeId(nodeId);
    if (currentTask) {
      const path = getNodePath(currentTask.rootNodes, nodeId);
      if (path && path.length > 1) {
        const expandAncestors = (prev: Set<string>) => {
          let changed = false;
          const next = new Set(prev);
          for (let i = 0; i < path.length - 1; i += 1) {
            if (next.has(path[i].id)) {
              next.delete(path[i].id);
              changed = true;
            }
          }
          return changed ? next : prev;
        };
        setPerformerCollapsedIds(expandAncestors);
        setAdminCollapsedIds(expandAncestors);
      }
    }
  };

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

  const handleQuickApprove = (node: RikoNode) => {
    if (node.assignedUserIds.length === 0) return;
    const actingId = node.assignedUserIds.includes(currentUserId)
      ? currentUserId
      : node.assignedUserIds[0];
    handleApproveNode(node.id, actingId);
    setSelectedNodeId(node.id);
  };

  const handleUnapproveNode = (nodeId: string) => {
    updateCurrentTaskNodes((nodes) =>
      updateNodeInTree(nodes, nodeId, (node) => ({
        ...node,
        approval: { isOk: false },
      })),
    );
  };

  const handleUpdateNodeMeta = (
    nodeId: string,
    name: string,
    additionalDescription: string,
    dueDate?: string,
  ) => {
    updateCurrentTaskNodes((nodes) =>
      updateNodeInTree(nodes, nodeId, (node) => ({
        ...node,
        name,
        additionalDescription,
        dueDate: dueDate || undefined,
      })),
    );
  };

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

  const handleRemoveUserFromNode = (nodeId: string, userId: string) => {
    updateCurrentTaskNodes((nodes) =>
      updateNodeInTree(nodes, nodeId, (node) => ({
        ...node,
        assignedUserIds: node.assignedUserIds.filter((id) => id !== userId),
      })),
    );
  };

  const handleCreateAndAssignUser = (
    nodeId: string,
    name: string,
    department: string,
  ) => {
    const newUser: User = {
      id: `u-${Date.now()}`,
      name,
      department,
      avatarColor: "bg-indigo-500",
    };
    setUsers((prev) => [...prev, newUser]);
    handleAddUserToNode(nodeId, newUser.id);
  };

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

  const handleDeleteMemo = (nodeId: string, memoId: string) => {
    updateCurrentTaskNodes((nodes) =>
      updateNodeInTree(nodes, nodeId, (node) => ({
        ...node,
        memos: node.memos.filter((m) => m.id !== memoId),
      })),
    );
  };

  const handleOpenAddChildModal = (
    parentId: string | null,
    defaultType: NodeType,
  ) => {
    setAddNodeModal({ open: true, parentId, type: defaultType });
    setNewNodeName("");
    setNewNodeDueDate("");
    setNewNodeAdditionalDesc("");
    setNewNodeAssignedIds([currentUserId]);
  };

  const handleCreateNode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNodeName.trim()) return;

    const newNode: RikoNode = {
      id: `node-${Date.now()}`,
      name: newNodeName.trim(),
      type: addNodeModal.type,
      dueDate: newNodeDueDate || undefined,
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
      setAdminCollapsedIds((prev) => {
        const next = new Set(prev);
        next.delete(parentId);
        return next;
      });
      setPerformerCollapsedIds((prev) => {
        const next = new Set(prev);
        next.delete(parentId);
        return next;
      });
    }

    setSelectedNodeId(newNode.id);
    setAddNodeModal({ open: false, parentId: null, type: "member" });
  };

  const handleDeleteNode = (nodeId: string) => {
    updateCurrentTaskNodes((nodes) => deleteNodeFromTree(nodes, nodeId));
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(currentTask.rootNodes[0]?.id ?? null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50/40 text-slate-900 text-xs">
      {/* Compact Pastel Header */}
      <header className="border-b border-slate-200 bg-white px-3 py-1.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-bold text-indigo-950 text-sm">履行管理</span>

            {/* Role Tabs */}
            <div
              role="tablist"
              aria-label="画面モード切り替え"
              onKeyDown={handleTabKeyDown}
              className="flex items-center rounded-md border border-slate-200 bg-slate-100 p-0.5"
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
                className={`rounded px-2.5 py-0.5 text-xs transition-colors ${
                  activeTab === "performer"
                    ? "bg-indigo-100 text-indigo-950 font-bold border border-indigo-300 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                対応者 ({myActionableCount})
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
                className={`rounded px-2.5 py-0.5 text-xs transition-colors ${
                  activeTab === "admin"
                    ? "bg-indigo-100 text-indigo-950 font-bold border border-indigo-300 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                管理者 ({stats.okNodes}/{stats.totalNodes})
              </button>
            </div>

            {/* Task Selector */}
            <div className="flex items-center gap-1.5">
              <label htmlFor="task-switcher" className="text-slate-600">
                案件:
              </label>
              <select
                id="task-switcher"
                value={currentTask.id}
                onChange={(e) => handleSelectTask(e.target.value)}
                className="rounded border border-slate-300 bg-white px-2 py-0.5 text-xs text-slate-900 focus:border-indigo-400 focus:outline-none"
              >
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} (期限:{t.dueDate})
                  </option>
                ))}
              </select>
              {activeTab === "admin" && (
                <button
                  type="button"
                  onClick={() => setShowNewTaskModal(true)}
                  className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-900 hover:bg-indigo-100"
                >
                  +新規案件
                </button>
              )}
            </div>
          </div>

          {/* Current User Switcher */}
          <div className="flex items-center gap-1.5">
            <label htmlFor="current-user-switcher" className="text-slate-600">
              ユーザー:
            </label>
            <select
              id="current-user-switcher"
              value={currentUserId}
              onChange={(e) => handleChangeCurrentUser(e.target.value)}
              className="rounded border border-slate-300 bg-white px-2 py-0.5 text-xs text-slate-900 focus:border-indigo-400 focus:outline-none"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.department})
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative flex-1">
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
            currentTask={currentTask}
            users={users}
            usersMap={usersMap}
            currentUserId={currentUserId}
            selectedNodeId={selectedNodeId}
            selectedNode={selectedNode}
            breadcrumbPath={breadcrumbPath}
            collapsedIds={performerCollapsedIds}
            onSelectNode={handleSelectNode}
            onToggleCollapse={handleTogglePerformerCollapse}
            onCollapseAll={handleCollapseAllPerformer}
            onExpandAll={() => setPerformerCollapsedIds(new Set())}
            onResetCollapseToRelated={handleResetPerformerCollapseToRelated}
            onApproveNode={handleApproveNode}
            onQuickApprove={handleQuickApprove}
            onUnapproveNode={handleUnapproveNode}
            onAddMemo={handleAddMemo}
            onDeleteMemo={handleDeleteMemo}
          />
        </div>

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
            currentTask={currentTask}
            users={users}
            usersMap={usersMap}
            currentUserId={currentUserId}
            selectedNodeId={selectedNodeId}
            selectedNode={selectedNode}
            breadcrumbPath={breadcrumbPath}
            collapsedIds={adminCollapsedIds}
            onSelectNode={handleSelectNode}
            onToggleCollapse={handleToggleAdminCollapse}
            onCollapseAll={handleCollapseAllAdmin}
            onExpandAll={() => setAdminCollapsedIds(new Set())}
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

      {/* Modal: Add Node */}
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
        className="m-auto w-full max-w-md rounded-lg border border-slate-300 bg-white p-3 text-slate-900 text-xs backdrop:bg-black/30"
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between border-b border-slate-200 pb-1">
            <h2 id="add-node-modal-title" className="font-bold">
              {addNodeModal.parentId === null ? "ルート追加" : "子要素追加"}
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
              className="text-slate-500 hover:text-slate-900"
            >
              ✕
            </button>
          </div>

          <form onSubmit={handleCreateNode} className="space-y-2">
            <div className="flex items-center gap-3">
              <span className="text-slate-600">種別:</span>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="radio"
                  name="node-type"
                  checked={addNodeModal.type === "team"}
                  onChange={() =>
                    setAddNodeModal((prev) => ({ ...prev, type: "team" }))
                  }
                />
                チーム
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="radio"
                  name="node-type"
                  checked={addNodeModal.type === "member"}
                  onChange={() =>
                    setAddNodeModal((prev) => ({ ...prev, type: "member" }))
                  }
                />
                メンバー
              </label>
            </div>

            <div>
              <label htmlFor="new-node-name" className="block text-slate-600">
                名前
              </label>
              <input
                id="new-node-name"
                type="text"
                required
                value={newNodeName}
                onChange={(e) => setNewNodeName(e.target.value)}
                className="w-full rounded border border-slate-300 px-1.5 py-1 text-xs"
              />
            </div>

            <div>
              <label htmlFor="new-node-due" className="block text-slate-600">
                個別期限 (任意・未設定時は「{addNodeInheritedDue.sourceName}」の{" "}
                {addNodeInheritedDue.dueDate} を継承)
              </label>
              <input
                id="new-node-due"
                type="date"
                value={newNodeDueDate}
                onChange={(e) => setNewNodeDueDate(e.target.value)}
                className="w-full rounded border border-slate-300 px-1.5 py-1 text-xs"
              />
            </div>

            <div>
              <label htmlFor="new-node-desc" className="block text-slate-600">
                追加説明
              </label>
              <textarea
                id="new-node-desc"
                rows={2}
                value={newNodeAdditionalDesc}
                onChange={(e) => setNewNodeAdditionalDesc(e.target.value)}
                className="w-full rounded border border-slate-300 px-1.5 py-1 text-xs"
              />
            </div>

            <div>
              <span className="block text-slate-600">
                {addNodeModal.type === "team" ? "責任者" : "メンバー"}
              </span>
              <div className="max-h-32 overflow-y-auto rounded border border-slate-300 p-1 space-y-0.5">
                {users.map((u) => {
                  const checked = newNodeAssignedIds.includes(u.id);
                  return (
                    <label
                      key={u.id}
                      className="flex items-center gap-1.5 px-1 py-0.5 hover:bg-slate-100 cursor-pointer"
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
                      <span>{u.name}</span>
                      <span className="text-slate-500">({u.department})</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-1 pt-1">
              <button
                type="button"
                onClick={() =>
                  setAddNodeModal({
                    open: false,
                    parentId: null,
                    type: "member",
                  })
                }
                className="rounded border border-slate-300 bg-white px-2.5 py-1 hover:bg-slate-100"
              >
                キャンセル
              </button>
              <button
                type="submit"
                className="rounded border border-indigo-300 bg-indigo-100 px-3 py-1 font-bold text-indigo-950 hover:bg-indigo-200"
              >
                追加
              </button>
            </div>
          </form>
        </div>
      </dialog>

      {/* Modal: New Task */}
      <dialog
        ref={newTaskDialogRef}
        aria-labelledby="new-task-modal-title"
        onClose={() => setShowNewTaskModal(false)}
        {...({ closedby: "any" } as Record<string, string>)}
        className="m-auto w-full max-w-md rounded-lg border border-slate-300 bg-white p-3 text-slate-900 text-xs backdrop:bg-black/30"
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between border-b border-slate-200 pb-1">
            <h2 id="new-task-modal-title" className="font-bold">
              新規案件作成
            </h2>
            <button
              type="button"
              onClick={() => setShowNewTaskModal(false)}
              className="text-slate-500 hover:text-slate-900"
            >
              ✕
            </button>
          </div>

          <form onSubmit={handleCreateTask} className="space-y-2">
            <div>
              <label htmlFor="new-task-title" className="block text-slate-600">
                タイトル
              </label>
              <input
                id="new-task-title"
                type="text"
                required
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                className="w-full rounded border border-slate-300 px-1.5 py-1 text-xs"
              />
            </div>

            <div>
              <label htmlFor="new-task-desc" className="block text-slate-600">
                詳細
              </label>
              <textarea
                id="new-task-desc"
                rows={2}
                value={newTaskDesc}
                onChange={(e) => setNewTaskDesc(e.target.value)}
                className="w-full rounded border border-slate-300 px-1.5 py-1 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="new-task-due" className="block text-slate-600">
                  期限
                </label>
                <input
                  id="new-task-due"
                  type="date"
                  value={newTaskDue}
                  onChange={(e) => setNewTaskDue(e.target.value)}
                  className="w-full rounded border border-slate-300 px-1.5 py-1 text-xs"
                />
              </div>
              <div>
                <label
                  htmlFor="new-task-template"
                  className="block text-slate-600"
                >
                  初期ツリー構成
                </label>
                <select
                  id="new-task-template"
                  value={newTaskTemplateId}
                  onChange={(e) => setNewTaskTemplateId(e.target.value)}
                  className="w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-xs"
                >
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title.slice(0, 14)}...を流用
                    </option>
                  ))}
                  <option value="__empty__">最小構成</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-1 pt-1">
              <button
                type="button"
                onClick={() => setShowNewTaskModal(false)}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 hover:bg-slate-100"
              >
                キャンセル
              </button>
              <button
                type="submit"
                className="rounded border border-indigo-300 bg-indigo-100 px-3 py-1 font-bold text-indigo-950 hover:bg-indigo-200"
              >
                作成
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </div>
  );
}
