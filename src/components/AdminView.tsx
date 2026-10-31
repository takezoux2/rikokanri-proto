"use client";

import { useMemo, useState } from "react";
import type { NodeType, RikoNode, RikoTask, User } from "@/types/riko";
import { getTreeStats } from "@/utils/treeUtils";
import { NodeDetailPanel } from "./NodeDetailPanel";
import { TreeNodeItem } from "./TreeNodeItem";

interface AdminViewProps {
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
  onSaveTaskMeta: (title: string, description: string, dueDate: string) => void;
  onUpdateNodeMeta: (
    nodeId: string,
    name: string,
    additionalDescription: string,
    dueDate?: string,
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

export function AdminView({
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

  const stats = useMemo(
    () => getTreeStats(currentTask.rootNodes),
    [currentTask.rootNodes],
  );

  const progressPercent =
    stats.totalNodes > 0
      ? Math.round((stats.okNodes / stats.totalNodes) * 100)
      : 0;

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
    <div className="p-2 space-y-2">
      {/* Task Info & Edit Bar */}
      <section className="border border-gray-300 bg-gray-50 px-2 py-1.5">
        {!isEditingTask ? (
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-bold text-gray-900">{currentTask.title}</h2>
                <span className="text-gray-600">
                  全体期限: {currentTask.dueDate}
                </span>
                <span className="text-gray-600">
                  進捗: {stats.okNodes}/{stats.totalNodes} ({progressPercent}%)
                </span>
              </div>
              <button
                type="button"
                onClick={handleStartEditTask}
                className="border border-gray-300 bg-white px-2 py-0.5 hover:bg-gray-100"
              >
                案件編集
              </button>
            </div>
            {currentTask.description && (
              <p className="text-gray-600">{currentTask.description}</p>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmitTaskMeta} className="space-y-1.5">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-1.5">
              <div className="sm:col-span-3">
                <label
                  htmlFor="task-title-input"
                  className="block text-gray-600"
                >
                  タイトル
                </label>
                <input
                  id="task-title-input"
                  type="text"
                  required
                  value={taskTitleDraft}
                  onChange={(e) => setTaskTitleDraft(e.target.value)}
                  className="w-full border border-gray-300 bg-white px-1.5 py-0.5"
                />
              </div>
              <div>
                <label htmlFor="task-due-input" className="block text-gray-600">
                  全体期限
                </label>
                <input
                  id="task-due-input"
                  type="date"
                  value={taskDueDraft}
                  onChange={(e) => setTaskDueDraft(e.target.value)}
                  className="w-full border border-gray-300 bg-white px-1.5 py-0.5"
                />
              </div>
            </div>
            <div>
              <label htmlFor="task-desc-input" className="block text-gray-600">
                詳細説明
              </label>
              <textarea
                id="task-desc-input"
                rows={2}
                value={taskDescDraft}
                onChange={(e) => setTaskDescDraft(e.target.value)}
                className="w-full border border-gray-300 bg-white px-1.5 py-0.5"
              />
            </div>
            <div className="flex justify-end gap-1">
              <button
                type="button"
                onClick={() => setIsEditingTask(false)}
                className="border border-gray-300 bg-white px-2 py-0.5"
              >
                キャンセル
              </button>
              <button
                type="submit"
                className="bg-gray-900 px-2 py-0.5 font-bold text-white"
              >
                保存
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 2-Column Workspace: Tree View & Node Detail Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2 items-start">
        {/* Left: Tree View */}
        <section
          aria-label="組織・履行ツリー構造"
          className="lg:col-span-7 border border-gray-300 bg-white p-2 space-y-1.5"
        >
          <div className="flex items-center justify-between border-b border-gray-200 pb-1">
            <div className="flex items-center gap-2">
              <span className="font-bold text-gray-900">ツリー</span>
              {collapsedIds.size > 0 && (
                <span className="text-[11px] text-gray-500">
                  ({collapsedIds.size}件折りたたみ中)
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onCollapseAll}
                className="border border-gray-300 bg-white px-1.5 py-0.5 hover:bg-gray-100"
                title="子ノードを持つすべての階層を折りたたむ"
              >
                全折りたたみ
              </button>
              <button
                type="button"
                onClick={onExpandAll}
                className="border border-gray-300 bg-white px-1.5 py-0.5 hover:bg-gray-100"
                title="すべての階層を展開する"
              >
                全展開
              </button>
              <button
                type="button"
                onClick={() => onOpenAddChildModal(null, "team")}
                className="border border-gray-300 bg-white px-1.5 py-0.5 hover:bg-gray-100"
              >
                +ルート追加
              </button>
            </div>
          </div>

          {currentTask.rootNodes.length === 0 ? (
            <div className="p-3 text-center text-gray-500">
              ノードがありません
            </div>
          ) : (
            <ul className="space-y-1">
              {currentTask.rootNodes.map((rootNode) => (
                <TreeNodeItem
                  key={rootNode.id}
                  node={rootNode}
                  inheritedDueDate={currentTask.dueDate}
                  usersMap={usersMap}
                  selectedNodeId={selectedNodeId}
                  currentUserId={currentUserId}
                  collapsedIds={collapsedIds}
                  onSelectNode={onSelectNode}
                  onToggleCollapse={onToggleCollapse}
                  onQuickApprove={onQuickApprove}
                  onQuickUnapprove={onUnapproveNode}
                  onOpenAddChildModal={onOpenAddChildModal}
                />
              ))}
            </ul>
          )}
        </section>

        {/* Right: Selected Node Detail Panel */}
        <div className="lg:col-span-5">
          {selectedNode ? (
            <NodeDetailPanel
              node={selectedNode}
              breadcrumbPath={breadcrumbPath}
              taskDueDate={currentTask.dueDate}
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
              onOpenAddChildModal={onOpenAddChildModal}
              onDeleteNode={onDeleteNode}
            />
          ) : (
            <aside className="border border-gray-300 bg-white p-3 text-gray-500">
              ノードを選択してください
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
