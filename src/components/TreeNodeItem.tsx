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
  currentUserId,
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

  const isCurrentUserAssigned = node.assignedUserIds.includes(currentUserId);

  return (
    <li className="relative">
      <div
        className={`group relative flex flex-col gap-2.5 rounded-xl border p-3.5 transition-all text-left ${
          isSelected
            ? "border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/20 shadow-sm"
            : node.approval.isOk
              ? "border-emerald-200 bg-emerald-50/30 hover:border-emerald-300 hover:bg-emerald-50/50"
              : isTeam && childrenAllOk
                ? "border-amber-300 bg-amber-50/40 hover:border-amber-400"
                : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
        }`}
      >
        {/* Top Row: Node Type, Name, Status Badge, Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {isTeam ? (
              <button
                type="button"
                onClick={() => onToggleCollapse(node.id)}
                aria-label={isCollapsed ? "子要素を展開" : "子要素を折りたたむ"}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
              >
                <span aria-hidden="true" className="text-xs font-bold">
                  {node.children.length === 0 ? "・" : isCollapsed ? "▶" : "▼"}
                </span>
              </button>
            ) : (
              <span
                aria-hidden="true"
                className="flex h-6 w-6 shrink-0 items-center justify-center text-slate-400"
              >
                •
              </span>
            )}

            <button
              type="button"
              onClick={() => onSelectNode(node.id)}
              className="flex items-center gap-2 min-w-0 flex-1 text-left focus:outline-none"
            >
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${
                  isTeam
                    ? "bg-indigo-100 text-indigo-800 border border-indigo-200"
                    : "bg-slate-100 text-slate-700 border border-slate-200"
                }`}
              >
                <span aria-hidden="true">{isTeam ? "🏢" : "👤"}</span>
                {isTeam ? "チーム" : "メンバー"}
              </span>

              <span className="font-bold text-slate-900 text-sm sm:text-base truncate group-hover:text-blue-700">
                {node.name}
              </span>
            </button>
          </div>

          {/* Right Status & Quick Action */}
          <div className="flex items-center gap-2 shrink-0">
            {node.approval.isOk ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 border border-emerald-300">
                <span aria-hidden="true">✓</span>
                <span>OK</span>
                {node.approval.approvedByUserName && (
                  <span className="font-normal text-emerald-700">
                    ({node.approval.approvedByUserName})
                  </span>
                )}
              </span>
            ) : isTeam ? (
              childrenAllOk ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900 border border-amber-300">
                  <span aria-hidden="true">⚡</span>
                  子要素すべてOK・責任者承認待ち
                </span>
              ) : totalChildrenCount === 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 border border-slate-200">
                  子要素なし (未完了)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 border border-slate-200">
                  子要素確認中 ({okChildrenCount}/{totalChildrenCount} OK)
                </span>
              )
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 border border-slate-200">
                未完了
              </span>
            )}

            {/* Quick OK / Cancel button */}
            {node.approval.isOk ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickUnapprove(node.id);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors"
                title="OK状態を取り消して未完了に戻す"
              >
                OK解除
              </button>
            ) : canMarkOk ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickApprove(node);
                }}
                className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition-colors"
                title={
                  isTeam
                    ? "子要素がすべてOKのため、責任者としてOKに設定します"
                    : "メンバーとしてOKに設定します"
                }
              >
                ✓ OKにする
              </button>
            ) : null}
          </div>
        </div>

        {/* Additional Description if present */}
        {node.additionalDescription && (
          <p className="ml-8 text-xs text-slate-600 bg-slate-100/80 rounded-lg px-3 py-1.5 border-l-2 border-slate-400">
            <span className="font-semibold text-slate-700">追加説明: </span>
            {node.additionalDescription}
          </p>
        )}

        {/* Bottom Meta Row: Assigned Users (Managers or Members) & Memos & Add Child */}
        <div className="ml-8 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-slate-500">
              {isTeam ? "責任者:" : "登録メンバー:"}
            </span>
            {assignedUsers.length === 0 ? (
              <span className="text-rose-600 font-medium">
                未登録（詳細パネルから追加してください）
              </span>
            ) : (
              assignedUsers.map((user) => {
                const isApprovedByThisUser =
                  node.approval.isOk &&
                  node.approval.approvedByUserId === user.id;
                const isMe = user.id === currentUserId;
                return (
                  <span
                    key={user.id}
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${
                      isApprovedByThisUser
                        ? "bg-emerald-600 text-white font-semibold"
                        : isMe
                          ? "bg-blue-100 text-blue-900 font-semibold border border-blue-300"
                          : "bg-slate-100 text-slate-700 border border-slate-200"
                    }`}
                  >
                    <span>{user.name}</span>
                    {isApprovedByThisUser && (
                      <span aria-hidden="true" title="この担当者がOKを設定">
                        ✓
                      </span>
                    )}
                  </span>
                );
              })
            )}
            {isCurrentUserAssigned && !node.approval.isOk && (
              <span className="text-[11px] font-semibold text-blue-700">
                (あなたが担当に含まれています)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {node.memos.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 border border-amber-200">
                <span aria-hidden="true">💬</span>
                メモ {node.memos.length}件
              </span>
            )}

            {isTeam && (
              <div className="flex items-center gap-1 opacity-85 group-hover:opacity-100">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenAddChildModal(node.id, "team");
                  }}
                  className="rounded border border-indigo-200 bg-indigo-50/70 px-2 py-0.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100"
                >
                  + 子チーム
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenAddChildModal(node.id, "member");
                  }}
                  className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  + 子メンバー
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Render Children Recursively for Team Node */}
      {isTeam && !isCollapsed && node.children.length > 0 && (
        <ul className="mt-2 ml-5 space-y-2 border-l-2 border-slate-200 pl-4">
          {node.children.map((child) => (
            <TreeNodeItem
              key={child.id}
              node={child}
              usersMap={usersMap}
              selectedNodeId={selectedNodeId}
              currentUserId={currentUserId}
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
