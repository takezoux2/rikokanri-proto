"use client";

import type { NodeType, RikoNode, User } from "@/types/riko";
import { areAllChildrenOk } from "@/utils/treeUtils";

interface TreeNodeItemProps {
  node: RikoNode;
  usersMap: Map<string, User>;
  selectedNodeId: string | null;
  currentUserId: string;
  collapsedIds: Set<string>;
  onSelectNode: (nodeId: string) => void;
  onToggleCollapse: (nodeId: string) => void;
  onQuickApprove: (node: RikoNode) => void;
  onQuickUnapprove: (nodeId: string) => void;
  onOpenAddChildModal: (parentId: string, defaultType: NodeType) => void;
}

export function TreeNodeItem({
  node,
  usersMap,
  selectedNodeId,
  collapsedIds,
  onSelectNode,
  onToggleCollapse,
  onQuickApprove,
  onQuickUnapprove,
  onOpenAddChildModal,
}: TreeNodeItemProps) {
  const isSelected = selectedNodeId === node.id;
  const isCollapsed = collapsedIds.has(node.id);
  const isTeam = node.type === "team";
  const childrenAllOk = areAllChildrenOk(node);
  const okChildrenCount = node.children.filter((c) => c.approval.isOk).length;
  const totalChildrenCount = node.children.length;

  const assignedUsers = node.assignedUserIds
    .map((id) => usersMap.get(id))
    .filter((u): u is User => Boolean(u));

  const canMarkOk =
    !node.approval.isOk &&
    node.assignedUserIds.length > 0 &&
    (node.type === "member" || childrenAllOk);

  return (
    <li>
      <div
        className={`flex flex-wrap items-center justify-between gap-1 border px-2 py-1 ${
          isSelected
            ? "border-gray-900 bg-gray-100"
            : node.approval.isOk
              ? "border-gray-300 bg-gray-50"
              : "border-gray-300 bg-white"
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {isTeam ? (
            <button
              type="button"
              onClick={() => onToggleCollapse(node.id)}
              aria-label={isCollapsed ? "展開" : "折りたたむ"}
              className="w-4 text-center text-gray-600 hover:text-gray-900"
            >
              {node.children.length === 0 ? "・" : isCollapsed ? "▶" : "▼"}
            </button>
          ) : (
            <span aria-hidden="true" className="w-4 text-center text-gray-400">
              ・
            </span>
          )}

          <button
            type="button"
            onClick={() => onSelectNode(node.id)}
            className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1 text-left focus:outline-none"
          >
            <span className="border border-gray-300 bg-white px-1 text-[11px] text-gray-600">
              {isTeam ? "チーム" : "メンバー"}
            </span>
            <span className="font-bold text-gray-900 truncate">
              {node.name}
            </span>
            <span className="text-gray-500 truncate">
              ({assignedUsers.map((u) => u.name).join("・") || "未割当"})
            </span>
            {node.memos.length > 0 && (
              <span className="text-gray-500">[メモ:{node.memos.length}]</span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {node.approval.isOk ? (
            <>
              <span className="font-bold text-gray-900">
                OK
                {node.approval.approvedByUserName
                  ? `(${node.approval.approvedByUserName})`
                  : ""}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickUnapprove(node.id);
                }}
                className="border border-gray-300 bg-white px-1.5 py-0.2 hover:bg-gray-200"
              >
                解除
              </button>
            </>
          ) : (
            <>
              <span className="text-gray-600">
                {isTeam
                  ? childrenAllOk
                    ? "承認可"
                    : `子:${okChildrenCount}/${totalChildrenCount}`
                  : "未"}
              </span>
              {canMarkOk && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickApprove(node);
                  }}
                  className="bg-gray-900 px-1.5 py-0.2 font-bold text-white hover:bg-gray-700"
                >
                  OK
                </button>
              )}
            </>
          )}

          {isTeam && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenAddChildModal(node.id, "member");
              }}
              className="border border-gray-300 bg-white px-1.5 py-0.2 text-gray-700 hover:bg-gray-200"
            >
              +子
            </button>
          )}
        </div>
      </div>

      {isTeam && !isCollapsed && node.children.length > 0 && (
        <ul className="mt-1 ml-3 space-y-1 border-l border-gray-300 pl-2">
          {node.children.map((child) => (
            <TreeNodeItem
              key={child.id}
              node={child}
              usersMap={usersMap}
              selectedNodeId={selectedNodeId}
              currentUserId=""
              collapsedIds={collapsedIds}
              onSelectNode={onSelectNode}
              onToggleCollapse={onToggleCollapse}
              onQuickApprove={onQuickApprove}
              onQuickUnapprove={onQuickUnapprove}
              onOpenAddChildModal={onOpenAddChildModal}
            />
          ))}
        </ul>
      )}
    </li>
  );
}
