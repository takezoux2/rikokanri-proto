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
    INITIAL_USERS[2].id,
  );
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());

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

  const handleCollapseAll = () => {
    if (!currentTask) return;
    const allCollapsibleIds = getAllCollapsibleNodeIds(currentTask.rootNodes);
    setCollapsedIds(new Set(allCollapsibleIds));
  };

  const handleSelectNode = (nodeId: string) => {
    setSelectedNodeId(nodeId);
    if (currentTask) {
      const path = getNodePath(currentTask.rootNodes, nodeId);
      if (path && path.length > 1) {
        setCollapsedIds((prev) => {
          let changed = false;
          const next = new Set(prev);
          for (let i = 0; i < path.length - 1; i += 1) {
            if (next.has(path[i].id)) {
              next.delete(path[i].id);
              changed = true;
            }
          }
          return changed ? next : prev;
        });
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
      avatarColor: "bg-gray-700",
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
      setCollapsedIds((prev) => {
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
    <div className="min-h-screen flex flex-col bg-white text-gray-900 text-xs">
      {/* Compact Header */}
      <header className="border-b border-gray-300 bg-gray-50 px-2 py-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-gray-900">履行管理</span>

            {/* Role Tabs */}
            <div
              role="tablist"
              aria-label="画面モード切り替え"
              onKeyDown={handleTabKeyDown}
              className="flex items-center border border-gray-300 bg-white"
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
                className={`px-2 py-0.5 text-xs ${
                  activeTab === "performer"
                    ? "bg-gray-900 text-white font-bold"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                担当者 ({myActionableCount})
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
                className={`px-2 py-0.5 text-xs border-l border-gray-300 ${
                  activeTab === "admin"
                    ? "bg-gray-900 text-white font-bold"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                管理者 ({stats.okNodes}/{stats.totalNodes})
              </button>
            </div>

            {/* Task Selector */}
            <div className="flex items-center gap-1">
              <label htmlFor="task-switcher" className="text-gray-600">
                案件:
              </label>
              <select
                id="task-switcher"
                value={currentTask.id}
                onChange={(e) => handleSelectTask(e.target.value)}
                className="border border-gray-300 bg-white px-1.5 py-0.5 text-xs text-gray-900 focus:outline-none"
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
                  className="border border-gray-300 bg-white px-1.5 py-0.5 text-xs hover:bg-gray-100"
                >
                  +新規案件
                </button>
              )}
            </div>
          </div>

          {/* Current User Switcher */}
          <div className="flex items-center gap-1">
            <label htmlFor="current-user-switcher" className="text-gray-600">
              ユーザー:
            </label>
            <select
              id="current-user-switcher"
              value={currentUserId}
              onChange={(e) => setCurrentUserId(e.target.value)}
              className="border border-gray-300 bg-white px-1.5 py-0.5 text-xs text-gray-900 focus:outline-none"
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
            onApproveNode={handleApproveNode}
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
            collapsedIds={collapsedIds}
            onSelectNode={handleSelectNode}
            onToggleCollapse={handleToggleCollapse}
            onCollapseAll={handleCollapseAll}
            onExpandAll={() => setCollapsedIds(new Set())}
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
        className="m-auto w-full max-w-md border border-gray-400 bg-white p-3 text-gray-900 text-xs backdrop:bg-black/30"
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between border-b border-gray-200 pb-1">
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
              className="text-gray-500 hover:text-gray-900"
            >
              ✕
            </button>
          </div>

          <form onSubmit={handleCreateNode} className="space-y-2">
            <div className="flex items-center gap-3">
              <span className="text-gray-600">種別:</span>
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
              <label htmlFor="new-node-name" className="block text-gray-600">
                名前
              </label>
              <input
                id="new-node-name"
                type="text"
                required
                value={newNodeName}
                onChange={(e) => setNewNodeName(e.target.value)}
                className="w-full border border-gray-300 px-1.5 py-1 text-xs"
              />
            </div>

            <div>
              <label htmlFor="new-node-due" className="block text-gray-600">
                個別期限 (任意・未設定時は「{addNodeInheritedDue.sourceName}」の{" "}
                {addNodeInheritedDue.dueDate} を継承)
              </label>
              <input
                id="new-node-due"
                type="date"
                value={newNodeDueDate}
                onChange={(e) => setNewNodeDueDate(e.target.value)}
                className="w-full border border-gray-300 px-1.5 py-1 text-xs"
              />
            </div>

            <div>
              <label htmlFor="new-node-desc" className="block text-gray-600">
                追加説明
              </label>
              <textarea
                id="new-node-desc"
                rows={2}
                value={newNodeAdditionalDesc}
                onChange={(e) => setNewNodeAdditionalDesc(e.target.value)}
                className="w-full border border-gray-300 px-1.5 py-1 text-xs"
              />
            </div>

            <div>
              <span className="block text-gray-600">
                {addNodeModal.type === "team" ? "責任者" : "メンバー"}
              </span>
              <div className="max-h-32 overflow-y-auto border border-gray-300 p-1 space-y-0.5">
                {users.map((u) => {
                  const checked = newNodeAssignedIds.includes(u.id);
                  return (
                    <label
                      key={u.id}
                      className="flex items-center gap-1.5 px-1 py-0.5 hover:bg-gray-100 cursor-pointer"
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
                      <span className="text-gray-500">({u.department})</span>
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
                className="border border-gray-300 bg-white px-2 py-1"
              >
                キャンセル
              </button>
              <button
                type="submit"
                className="bg-gray-900 px-2 py-1 font-bold text-white"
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
        className="m-auto w-full max-w-md border border-gray-400 bg-white p-3 text-gray-900 text-xs backdrop:bg-black/30"
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between border-b border-gray-200 pb-1">
            <h2 id="new-task-modal-title" className="font-bold">
              新規案件作成
            </h2>
            <button
              type="button"
              onClick={() => setShowNewTaskModal(false)}
              className="text-gray-500 hover:text-gray-900"
            >
              ✕
            </button>
          </div>

          <form onSubmit={handleCreateTask} className="space-y-2">
            <div>
              <label htmlFor="new-task-title" className="block text-gray-600">
                タイトル
              </label>
              <input
                id="new-task-title"
                type="text"
                required
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                className="w-full border border-gray-300 px-1.5 py-1 text-xs"
              />
            </div>

            <div>
              <label htmlFor="new-task-desc" className="block text-gray-600">
                詳細
              </label>
              <textarea
                id="new-task-desc"
                rows={2}
                value={newTaskDesc}
                onChange={(e) => setNewTaskDesc(e.target.value)}
                className="w-full border border-gray-300 px-1.5 py-1 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="new-task-due" className="block text-gray-600">
                  期限
                </label>
                <input
                  id="new-task-due"
                  type="date"
                  value={newTaskDue}
                  onChange={(e) => setNewTaskDue(e.target.value)}
                  className="w-full border border-gray-300 px-1.5 py-1 text-xs"
                />
              </div>
              <div>
                <label
                  htmlFor="new-task-template"
                  className="block text-gray-600"
                >
                  初期ツリー構成
                </label>
                <select
                  id="new-task-template"
                  value={newTaskTemplateId}
                  onChange={(e) => setNewTaskTemplateId(e.target.value)}
                  className="w-full border border-gray-300 bg-white px-1.5 py-1 text-xs"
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
                className="border border-gray-300 bg-white px-2 py-1"
              >
                キャンセル
              </button>
              <button
                type="submit"
                className="bg-gray-900 px-2 py-1 font-bold text-white"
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
