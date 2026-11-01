"use client";

import type { NodeType, RikoNode, User } from "@/types/riko";
import { areAllChildrenOk, isDueDateOverdue } from "@/utils/treeUtils";

interface TreeNodeItemProps {
  node: RikoNode;
  inheritedDueDate: string;
  usersMap: Map<string, User>;
  selectedNodeId: string | null;
  currentUserId: string;
  collapsedIds: Set<string>;
  mode: "performer" | "admin";
  onSelectNode: (nodeId: string) => void;
  onToggleCollapse: (nodeId: string) => void;
  onQuickApprove: (node: RikoNode) => void;
  onQuickUnapprove: (nodeId: string) => void;
  onOpenAddChildModal?: (parentId: string, defaultType: NodeType) => void;
}

export function TreeNodeItem({
  node,
  inheritedDueDate,
  usersMap,
  selectedNodeId,
  currentUserId,
  collapsedIds,
  mode,
  onSelectNode,
  onToggleCollapse,
  onQuickApprove,
  onQuickUnapprove,
  onOpenAddChildModal,
}: TreeNodeItemProps) {
  const isSelected = selectedNodeId === node.id;
  const isCollapsed = collapsedIds.has(node.id);
  const isTeam = node.type === "team";
  const hasChildren = node.children.length > 0;
  const childrenAllOk = areAllChildrenOk(node);
  const okChildrenCount = node.children.filter((c) => c.approval.isOk).length;
  const totalChildrenCount = node.children.length;
  const effectiveDueDate = node.dueDate || inheritedDueDate;
  const isInheritedDue = !node.dueDate;

  const assignedUsers = node.assignedUserIds
    .map((id) => usersMap.get(id))
    .filter((u): u is User => Boolean(u));

  const isAssignedToCurrentUser = node.assignedUserIds.includes(currentUserId);
  const isCompleted = node.approval.isOk;
  const isOverdue = !isCompleted && isDueDateOverdue(effectiveDueDate);
  const isActionable =
    !isCompleted &&
    node.assignedUserIds.length > 0 &&
    (node.type === "member" || childrenAllOk);

  // 対応者モードでは「自分が担当かつ対応可能な未完了要素（期限超過を除く）」をパステル黄色にする
  const isActionRequiredForPerformer =
    mode === "performer" &&
    !isCompleted &&
    !isOverdue &&
    isAssignedToCurrentUser &&
    (node.type === "member" || childrenAllOk);

  const canMarkOk =
    mode === "admin" ? isActionable : isActionable && isAssignedToCurrentUser;

  // パステル調の背景色・枠線クラスを決定
  const getColorClasses = () => {
    if (isCompleted) {
      // 対応完了: パステル緑
      return isSelected
        ? "bg-emerald-100 border-emerald-500 ring-2 ring-emerald-400/80 text-emerald-950"
        : "bg-emerald-100/75 border-emerald-300 hover:bg-emerald-100 text-emerald-950";
    }
    if (isOverdue) {
      // 期限超過: パステル赤
      return isSelected
        ? "bg-rose-100 border-rose-500 ring-2 ring-rose-400/80 text-rose-950"
        : "bg-rose-100/75 border-rose-300 hover:bg-rose-100 text-rose-950";
    }
    if (isActionRequiredForPerformer) {
      // 対応必要（対応者モード）: パステル黄
      return isSelected
        ? "bg-amber-100 border-amber-500 ring-2 ring-amber-400/80 text-amber-950"
        : "bg-amber-100/80 border-amber-300 hover:bg-amber-100 text-amber-950";
    }
    // 通常（未完了・期限内）
    return isSelected
      ? "bg-sky-50 border-sky-400 ring-2 ring-sky-300/80 text-slate-900"
      : "bg-white border-slate-200 hover:bg-slate-50 text-slate-800";
  };

  return (
    <li>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: inner button handles keyboard selection */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: row click convenience wrapper */}
      <div
        onClick={() => onSelectNode(node.id)}
        className={`flex flex-wrap items-center justify-between gap-1.5 rounded-md border px-2.5 py-1.5 transition-colors cursor-pointer ${getColorClasses()}`}
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollapse(node.id);
              }}
              aria-label={
                isCollapsed
                  ? `${node.name}の配下を展開`
                  : `${node.name}の配下を折りたたむ`
              }
              title={isCollapsed ? "展開する" : "折りたたむ"}
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-slate-600 hover:bg-black/10 hover:text-slate-900"
            >
              <span className="text-[10px] select-none font-bold">
                {isCollapsed ? "▶" : "▼"}
              </span>
            </button>
          ) : (
            <span
              aria-hidden="true"
              className="inline-flex h-5 w-5 shrink-0 items-center justify-center text-slate-400"
            >
              ・
            </span>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectNode(node.id);
            }}
            className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1 text-left focus:outline-none"
          >
            <span
              className={`rounded border px-1.5 py-0.2 text-[11px] font-medium ${
                isTeam
                  ? "border-indigo-200 bg-indigo-50 text-indigo-800"
                  : "border-slate-200 bg-white/80 text-slate-700"
              }`}
            >
              {isTeam ? "チーム" : "メンバー"}
            </span>
            <span className="font-bold truncate">{node.name}</span>
            <span className="text-slate-600 truncate">
              ({assignedUsers.map((u) => u.name).join("・") || "未割当"})
            </span>
            {isAssignedToCurrentUser && mode === "performer" && (
              <span className="rounded bg-indigo-100/90 border border-indigo-200 px-1 py-0.2 text-[10px] font-semibold text-indigo-800">
                自分担当
              </span>
            )}
            {effectiveDueDate && (
              <span
                className={
                  isOverdue
                    ? "font-bold text-rose-800"
                    : isInheritedDue
                      ? "text-slate-500"
                      : "font-semibold text-slate-700"
                }
              >
                期限:{effectiveDueDate}
                {isInheritedDue ? "(継承)" : ""}
              </span>
            )}
            {node.memos.length > 0 && (
              <span className="text-slate-500">[メモ:{node.memos.length}]</span>
            )}
            {isCollapsed && hasChildren && (
              <span
                className="rounded border border-slate-300 bg-white/80 px-1.5 py-0.2 text-[10px] text-slate-600"
                title="配下の子要素が折りたたまれています"
              >
                +子{node.children.length}件 (折りたたみ中)
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isCompleted ? (
            <>
              <span className="rounded-full border border-emerald-300 bg-emerald-200/70 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
                完了
                {node.approval.approvedByUserName
                  ? ` (${node.approval.approvedByUserName})`
                  : ""}
              </span>
              {(mode === "admin" || isAssignedToCurrentUser) && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickUnapprove(node.id);
                  }}
                  className="rounded border border-emerald-300 bg-white/90 px-1.5 py-0.5 text-[11px] text-emerald-900 hover:bg-emerald-50"
                >
                  解除
                </button>
              )}
            </>
          ) : (
            <>
              {isOverdue && (
                <span className="rounded-full border border-rose-300 bg-rose-200/80 px-2 py-0.5 text-[11px] font-bold text-rose-900">
                  期限超過
                </span>
              )}
              {isActionRequiredForPerformer && (
                <span className="rounded-full border border-amber-300 bg-amber-200/80 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                  対応必要
                </span>
              )}
              <span className="text-slate-600 text-[11px]">
                {isTeam
                  ? childrenAllOk
                    ? "承認可"
                    : `子:${okChildrenCount}/${totalChildrenCount}`
                  : !isOverdue && !isActionRequiredForPerformer
                    ? "未完了"
                    : ""}
              </span>
              {canMarkOk && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickApprove(node);
                  }}
                  className="rounded border border-emerald-400 bg-emerald-200 px-2 py-0.5 font-bold text-emerald-950 hover:bg-emerald-300"
                >
                  OKにする
                </button>
              )}
            </>
          )}

          {isTeam && onOpenAddChildModal && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenAddChildModal(node.id, "member");
              }}
              className="rounded border border-slate-300 bg-white/90 px-1.5 py-0.5 text-slate-700 hover:bg-slate-100"
            >
              +子
            </button>
          )}
        </div>
      </div>

      {hasChildren && !isCollapsed && (
        <ul className="mt-1 ml-3.5 space-y-1 border-l-2 border-slate-200 pl-2.5">
          {node.children.map((child) => (
            <TreeNodeItem
              key={child.id}
              node={child}
              inheritedDueDate={effectiveDueDate}
              usersMap={usersMap}
              selectedNodeId={selectedNodeId}
              currentUserId={currentUserId}
              collapsedIds={collapsedIds}
              mode={mode}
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
