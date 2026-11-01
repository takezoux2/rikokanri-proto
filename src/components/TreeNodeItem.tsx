"use client";

import type { RikoNode } from "@/types/riko";
import { areAllChildrenOk, isDueDateOverdue } from "@/utils/treeUtils";

interface TreeNodeItemProps {
  node: RikoNode;
  inheritedDueDate: string;
  selectedNodeId: string | null;
  currentUserId: string;
  collapsedIds: Set<string>;
  mode: "performer" | "admin";
  onSelectNode: (nodeId: string) => void;
  onToggleCollapse: (nodeId: string) => void;
}

export function TreeNodeItem({
  node,
  inheritedDueDate,
  selectedNodeId,
  currentUserId,
  collapsedIds,
  mode,
  onSelectNode,
  onToggleCollapse,
}: TreeNodeItemProps) {
  const isSelected = selectedNodeId === node.id;
  const isCollapsed = collapsedIds.has(node.id);
  const hasChildren = node.children.length > 0;
  const childrenAllOk = areAllChildrenOk(node);
  const effectiveDueDate = node.dueDate || inheritedDueDate;

  const isAssignedToCurrentUser = node.assignedUserIds.includes(currentUserId);
  const isCompleted = node.approval.isOk;
  const isOverdue = !isCompleted && isDueDateOverdue(effectiveDueDate);

  // 対応者モードでは「自分が担当かつ対応可能な未完了要素（期限超過を除く）」をパステル黄色にする
  const isActionRequiredForPerformer =
    mode === "performer" &&
    !isCompleted &&
    !isOverdue &&
    isAssignedToCurrentUser &&
    (node.type === "member" || childrenAllOk);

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
            className="flex flex-wrap items-center gap-2 min-w-0 flex-1 text-left focus:outline-none"
          >
            <span className="font-bold truncate">{node.name}</span>
            {effectiveDueDate && (
              <span
                className={
                  isOverdue ? "font-bold text-rose-800" : "text-slate-600"
                }
              >
                期限:{effectiveDueDate}
              </span>
            )}
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isCompleted ? (
            <span className="rounded-full border border-emerald-300 bg-emerald-200/70 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
              対応完了
            </span>
          ) : isOverdue ? (
            <span className="rounded-full border border-rose-300 bg-rose-200/80 px-2 py-0.5 text-[11px] font-bold text-rose-900">
              期限超過
            </span>
          ) : isActionRequiredForPerformer ? (
            <span className="rounded-full border border-amber-300 bg-amber-200/80 px-2 py-0.5 text-[11px] font-bold text-amber-900">
              対応必要
            </span>
          ) : (
            <span className="rounded-full border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
              未完了
            </span>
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
              selectedNodeId={selectedNodeId}
              currentUserId={currentUserId}
              collapsedIds={collapsedIds}
              mode={mode}
              onSelectNode={onSelectNode}
              onToggleCollapse={onToggleCollapse}
            />
          ))}
        </ul>
      )}
    </li>
  );
}
