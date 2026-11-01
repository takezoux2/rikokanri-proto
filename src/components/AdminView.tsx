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
    <div className="p-3 space-y-3">
      {/* Task Info & Edit Bar */}
      <section className="rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2">
        {!isEditingTask ? (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-bold text-slate-900 text-sm">
                  {currentTask.title}
                </h2>
                <span className="rounded bg-white border border-slate-200 px-2 py-0.5 text-slate-700">
                  全体期限: {currentTask.dueDate}
                </span>
                <span className="rounded-full border border-emerald-300 bg-emerald-100 px-2.5 py-0.5 font-bold text-emerald-900">
                  進捗: {stats.okNodes}/{stats.totalNodes} ({progressPercent}%)
                </span>
              </div>
              <button
                type="button"
                onClick={handleStartEditTask}
                className="rounded border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-medium text-indigo-900 hover:bg-indigo-100"
              >
                案件編集
              </button>
            </div>
            {currentTask.description && (
              <p className="text-slate-600">{currentTask.description}</p>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmitTaskMeta} className="space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <div className="sm:col-span-3">
                <label
                  htmlFor="task-title-input"
                  className="block text-slate-600 font-medium"
                >
                  タイトル
                </label>
                <input
                  id="task-title-input"
                  type="text"
                  required
                  value={taskTitleDraft}
                  onChange={(e) => setTaskTitleDraft(e.target.value)}
                  className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                />
              </div>
              <div>
                <label
                  htmlFor="task-due-input"
                  className="block text-slate-600 font-medium"
                >
                  全体期限
                </label>
                <input
                  id="task-due-input"
                  type="date"
                  value={taskDueDraft}
                  onChange={(e) => setTaskDueDraft(e.target.value)}
                  className="w-full rounded border border-slate-300 bg-white px-2 py-1"
                />
              </div>
            </div>
            <div>
              <label
                htmlFor="task-desc-input"
                className="block text-slate-600 font-medium"
              >
                詳細説明
              </label>
              <textarea
                id="task-desc-input"
                rows={2}
                value={taskDescDraft}
                onChange={(e) => setTaskDescDraft(e.target.value)}
                className="w-full rounded border border-slate-300 bg-white px-2 py-1"
              />
            </div>
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setIsEditingTask(false)}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 hover:bg-slate-100"
              >
                キャンセル
              </button>
              <button
                type="submit"
                className="rounded border border-indigo-300 bg-indigo-100 px-3 py-1 font-bold text-indigo-950 hover:bg-indigo-200"
              >
                保存
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 2-Column Workspace: Left Tree View & Right Node Detail Panel */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
        {/* Left: Tree View */}
        <section
          aria-label="組織・履行ツリー構造"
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
              {/* Color Legend for Admin */}
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] ml-1">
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
                onClick={onCollapseAll}
                className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700 hover:bg-slate-100"
                title="子ノードを持つすべての階層を折りたたむ"
              >
                全折りたたみ
              </button>
              <button
                type="button"
                onClick={onExpandAll}
                className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700 hover:bg-slate-100"
                title="すべての階層を展開する"
              >
                全展開
              </button>
              <button
                type="button"
                onClick={() => onOpenAddChildModal(null, "team")}
                className="rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-medium text-indigo-900 hover:bg-indigo-100"
              >
                +ルート追加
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
                  mode="admin"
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
        <div className="md:col-span-5">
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
            <aside className="rounded-lg border border-slate-200 bg-white p-4 text-slate-500">
              左のツリーから要素をクリックすると、ここに詳細が表示されます
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
