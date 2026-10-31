"use client";

import { useEffect, useState } from "react";
import type { NodeType, RikoNode, User } from "@/types/riko";
import { areAllChildrenOk } from "@/utils/treeUtils";

interface NodeDetailPanelProps {
  node: RikoNode;
  breadcrumbPath: RikoNode[];
  users: User[];
  usersMap: Map<string, User>;
  currentUserId: string;
  onSelectNode: (nodeId: string) => void;
  onUpdateNodeMeta: (
    nodeId: string,
    name: string,
    additionalDescription: string,
  ) => void;
  onApproveNode: (nodeId: string, actingUserId: string) => void;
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
  onOpenAddChildModal: (parentId: string, defaultType: NodeType) => void;
  onDeleteNode: (nodeId: string) => void;
}

export function NodeDetailPanel({
  node,
  breadcrumbPath,
  users,
  usersMap,
  currentUserId,
  onSelectNode,
  onUpdateNodeMeta,
  onApproveNode,
  onUnapproveNode,
  onAddUserToNode,
  onRemoveUserFromNode,
  onCreateAndAssignUser,
  onAddMemo,
  onDeleteMemo,
  onOpenAddChildModal,
  onDeleteNode,
}: NodeDetailPanelProps) {
  const isTeam = node.type === "team";
  const childrenAllOk = areAllChildrenOk(node);

  const assignedUsers = node.assignedUserIds
    .map((id) => usersMap.get(id))
    .filter((u): u is User => Boolean(u));

  const unassignedUsers = users.filter(
    (u) => !node.assignedUserIds.includes(u.id),
  );

  // Selected acting user for OK approval & memo (defaults to currentUserId if assigned, otherwise first assigned user)
  const defaultActingUserId = node.assignedUserIds.includes(currentUserId)
    ? currentUserId
    : (node.assignedUserIds[0] ?? currentUserId);

  const [actingUserId, setActingUserId] = useState<string>(defaultActingUserId);
  const [memoAuthorId, setMemoAuthorId] = useState<string>(defaultActingUserId);
  const [memoContent, setMemoContent] = useState<string>("");

  // Node name & additionalDescription editing state
  const [editName, setEditName] = useState<string>(node.name);
  const [editAdditionalDesc, setEditAdditionalDesc] = useState<string>(
    node.additionalDescription,
  );
  const [metaSavedToast, setMetaSavedToast] = useState<boolean>(false);

  // Add user state
  const [selectedAddUserId, setSelectedAddUserId] = useState<string>("");
  const [showNewUserForm, setShowNewUserForm] = useState<boolean>(false);
  const [newUserName, setNewUserName] = useState<string>("");
  const [newUserDept, setNewUserDept] = useState<string>("");

  useEffect(() => {
    setEditName(node.name);
    setEditAdditionalDesc(node.additionalDescription);
    const nextActing = node.assignedUserIds.includes(currentUserId)
      ? currentUserId
      : (node.assignedUserIds[0] ?? currentUserId);
    setActingUserId(nextActing);
    setMemoAuthorId(nextActing);
    setMetaSavedToast(false);
  }, [
    node.name,
    node.additionalDescription,
    node.assignedUserIds,
    currentUserId,
  ]);

  const handleSaveMeta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    onUpdateNodeMeta(node.id, editName.trim(), editAdditionalDesc.trim());
    setMetaSavedToast(true);
    setTimeout(() => setMetaSavedToast(false), 2000);
  };

  const handleSubmitMemo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!memoContent.trim() || !memoAuthorId) return;
    onAddMemo(node.id, memoAuthorId, memoContent.trim());
    setMemoContent("");
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim()) return;
    onCreateAndAssignUser(
      node.id,
      newUserName.trim(),
      newUserDept.trim() || (isTeam ? "チーム責任者" : "担当メンバー"),
    );
    setNewUserName("");
    setNewUserDept("");
    setShowNewUserForm(false);
  };

  return (
    <aside
      aria-label="選択ノードの詳細と操作"
      className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      {/* Breadcrumb Navigation */}
      <nav aria-label="ノード階層パス" className="text-xs text-slate-500">
        <ol className="flex flex-wrap items-center gap-1">
          {breadcrumbPath.map((item, idx) => {
            const isLast = idx === breadcrumbPath.length - 1;
            return (
              <li key={item.id} className="flex items-center gap-1">
                {idx > 0 && <span aria-hidden="true">/</span>}
                {isLast ? (
                  <span className="font-bold text-slate-800">{item.name}</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSelectNode(item.id)}
                    className="hover:text-blue-600 hover:underline"
                  >
                    {item.name}
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Node Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-xs font-bold ${
                isTeam
                  ? "bg-indigo-100 text-indigo-800 border border-indigo-200"
                  : "bg-slate-100 text-slate-800 border border-slate-200"
              }`}
            >
              <span aria-hidden="true">{isTeam ? "🏢" : "👤"}</span>
              {isTeam ? "チームノード" : "メンバーノード"}
            </span>
            {node.approval.isOk ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 border border-emerald-300">
                ✓ 履行OK
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 border border-slate-200">
                未完了
              </span>
            )}
          </div>
          <h2 className="text-lg font-bold text-slate-900">{node.name}</h2>
        </div>

        <button
          type="button"
          onClick={() => onDeleteNode(node.id)}
          className="rounded-lg border border-rose-200 bg-rose-50/60 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 transition-colors"
        >
          ノード削除
        </button>
      </div>

      {/* Section 1: 履行確認 (OK設定) セクション */}
      <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            履行OK設定・承認ステータス
          </h3>
        </div>

        {/* Rule description banner */}
        <p className="text-xs text-slate-600 leading-relaxed">
          {isTeam
            ? "【チームの履行条件】子の要素すべてが履行OKであることを確認できた場合のみ、登録されている責任者の誰か1人がOKを設定するとOK状態になります。"
            : "【メンバーの履行条件】このメンバーノードに登録されている複数のユーザーのうち、誰か1人がOKを設定すればOK状態になります。"}
        </p>

        {/* Team Children Checklist */}
        {isTeam && (
          <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-700">
                直下の子要素の履行状況 (
                {node.children.filter((c) => c.approval.isOk).length}/
                {node.children.length} OK)
              </span>
              {childrenAllOk ? (
                <span className="text-emerald-700 font-bold">
                  ✓ 全子要素のOKを確認済み
                </span>
              ) : (
                <span className="text-amber-700 font-bold">
                  ⚠️ 未完了の子要素あり
                </span>
              )}
            </div>

            {node.children.length === 0 ? (
              <div className="rounded-md bg-amber-50 p-2.5 text-xs text-amber-800 border border-amber-200">
                子要素（チームまたはメンバー）がまだありません。下の「子要素を追加」から追加してください。
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 text-xs">
                {node.children.map((child) => (
                  <li
                    key={child.id}
                    className="flex items-center justify-between py-1.5"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectNode(child.id)}
                      className="flex items-center gap-1.5 text-left font-medium text-slate-800 hover:text-blue-600 hover:underline"
                    >
                      <span aria-hidden="true">
                        {child.type === "team" ? "🏢" : "👤"}
                      </span>
                      <span>{child.name}</span>
                    </button>
                    {child.approval.isOk ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                        ✓ OK
                        {child.approval.approvedByUserName
                          ? ` (${child.approval.approvedByUserName})`
                          : ""}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                        未完了
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Approval Action Area */}
        {node.approval.isOk ? (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="text-xs text-emerald-900 space-y-0.5">
                <p className="font-bold text-sm text-emerald-950">
                  ✓ この{isTeam ? "チーム" : "メンバー"}は履行OK状態です
                </p>
                <p>
                  OK設定者:{" "}
                  <span className="font-semibold">
                    {node.approval.approvedByUserName ?? "不明"}
                  </span>{" "}
                  ({node.approval.approvedAt})
                </p>
              </div>
              <button
                type="button"
                onClick={() => onUnapproveNode(node.id)}
                className="rounded-lg border border-emerald-400 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300 transition-colors"
              >
                OKを取り消す
              </button>
            </div>
          </div>
        ) : assignedUsers.length === 0 ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            {isTeam
              ? "責任者が1人も登録されていません。下の「責任者の登録管理」から責任者を追加してください。"
              : "メンバーが1人も登録されていません。下の「メンバーの登録管理」からユーザーを追加してください。"}
          </div>
        ) : isTeam && !childrenAllOk ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
            <p className="font-bold">
              🔒 子要素すべてが履行OKになっていないため、まだOKに設定できません
            </p>
            <p className="text-amber-800">
              上のリストの未完了の子要素をクリックし、先に子要素の履行OKを完了させてください。
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-blue-200 bg-white p-3.5 space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="acting-user-select"
                className="block text-xs font-bold text-slate-700"
              >
                {isTeam
                  ? "OKを設定する責任者を選択 (誰か1人の設定でOKになります):"
                  : "OKを設定するメンバーを選択 (誰か1人の設定でOKになります):"}
              </label>
              <select
                id="acting-user-select"
                value={actingUserId}
                onChange={(e) => setActingUserId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-blue-500 focus:outline-none"
              >
                {assignedUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}（{u.department}）
                    {u.id === currentUserId ? " ★現在の操作ユーザー" : ""}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => onApproveNode(node.id, actingUserId)}
              className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition-colors"
            >
              ✓ {usersMap.get(actingUserId)?.name ?? "担当者"}{" "}
              として「OK」に設定する
            </button>
          </div>
        )}
      </section>

      {/* Section 2: 責任者（チーム）/ メンバー（メンバーノード）の複数ユーザー登録管理 */}
      <section className="space-y-3 border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {isTeam
                ? "チームの責任者（複数登録可）"
                : "メンバーノードの登録ユーザー（複数登録可）"}
            </h3>
            <p className="text-[11px] text-slate-500">
              {isTeam
                ? "登録された責任者の誰か1人がOKを設定すればチームがOKになります"
                : "登録されたユーザーの誰か1人がOKを設定すればこのノードがOKになります"}
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
            {assignedUsers.length}名
          </span>
        </div>

        {/* Registered Users List */}
        {assignedUsers.length > 0 && (
          <ul className="space-y-1.5">
            {assignedUsers.map((user) => {
              const isApprover =
                node.approval.isOk &&
                node.approval.approvedByUserId === user.id;
              return (
                <li
                  key={user.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white ${user.avatarColor}`}
                    >
                      {user.name.slice(0, 1)}
                    </span>
                    <div>
                      <span className="font-bold text-slate-800">
                        {user.name}
                      </span>
                      <span className="ml-1.5 text-slate-500">
                        ({user.department})
                      </span>
                      {isApprover && (
                        <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          ✓ OK設定者
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemoveUserFromNode(node.id, user.id)}
                    className="text-slate-400 hover:text-rose-600 font-medium px-1.5 py-0.5"
                    title="このノードの担当から外す"
                  >
                    解除
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {/* Add existing user */}
        <div className="flex items-center gap-2">
          <select
            aria-label={
              isTeam ? "追加する責任者を選択" : "追加するメンバーを選択"
            }
            value={selectedAddUserId}
            onChange={(e) => setSelectedAddUserId(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
          >
            <option value="">
              + 既存ユーザーから{isTeam ? "責任者" : "メンバー"}を追加...
            </option>
            {unassignedUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.department})
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!selectedAddUserId}
            onClick={() => {
              if (!selectedAddUserId) return;
              onAddUserToNode(node.id, selectedAddUserId);
              setSelectedAddUserId("");
            }}
            className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-40"
          >
            追加
          </button>
        </div>

        {/* Or create a brand new user */}
        {!showNewUserForm ? (
          <button
            type="button"
            onClick={() => setShowNewUserForm(true)}
            className="text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline"
          >
            + 新規ユーザーを登録してこのノードに割り当てる
          </button>
        ) : (
          <form
            onSubmit={handleCreateUser}
            className="rounded-lg border border-blue-200 bg-blue-50/40 p-3 space-y-2"
          >
            <p className="text-xs font-bold text-slate-800">
              新規ユーザー作成＆割り当て
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                required
                placeholder="氏名 (例: 山田 太郎)"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
              <input
                type="text"
                placeholder="役職・所属 (例: 監査室)"
                value={newUserDept}
                onChange={(e) => setNewUserDept(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewUserForm(false)}
                className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-600"
              >
                キャンセル
              </button>
              <button
                type="submit"
                className="rounded-md bg-blue-600 px-3 py-1 text-xs font-semibold text-white hover:bg-blue-700"
              >
                作成して追加
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Section 3: ノード名 ＆ ノードごとの追加説明 */}
      <section className="space-y-3 border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            ノード名・追加説明の設定
          </h3>
          {metaSavedToast && (
            <span className="text-xs font-bold text-emerald-600">
              ✓ 保存しました
            </span>
          )}
        </div>

        <form onSubmit={handleSaveMeta} className="space-y-2.5">
          <div>
            <label
              htmlFor="node-name-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              {isTeam ? "チーム名" : "メンバーノード名"}
            </label>
            <input
              id="node-name-input"
              type="text"
              required
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="node-additional-desc"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              このノードへの追加説明（確認のポイント・手順など）
            </label>
            <textarea
              id="node-additional-desc"
              rows={3}
              placeholder="このチーム/メンバー固有の確認事項や追加説明を入力..."
              value={editAdditionalDesc}
              onChange={(e) => setEditAdditionalDesc(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 transition-colors"
            >
              ノード説明を保存
            </button>
          </div>
        </form>
      </section>

      {/* Section 4: 履行担当者によるメモ */}
      <section className="space-y-3 border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              履行担当者メモ ({node.memos.length}件)
            </h3>
            <p className="text-[11px] text-slate-500">
              確認状況の報告や引き継ぎ事項をメモとして残せます
            </p>
          </div>
        </div>

        {/* Memo List */}
        {node.memos.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 p-3 text-center text-xs text-slate-400">
            まだメモはありません
          </p>
        ) : (
          <ul className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {node.memos.map((memo) => (
              <li
                key={memo.id}
                className="rounded-lg border border-amber-200/80 bg-amber-50/50 p-3 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">
                    💬 {memo.authorName}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-500">
                      {memo.createdAt}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteMemo(node.id, memo.id)}
                      className="text-[11px] text-slate-400 hover:text-rose-600"
                      title="メモを削除"
                    >
                      削除
                    </button>
                  </div>
                </div>
                <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {memo.content}
                </p>
              </li>
            ))}
          </ul>
        )}

        {/* Add Memo Form */}
        <form
          onSubmit={handleSubmitMemo}
          className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2"
        >
          <div className="flex items-center gap-2">
            <label
              htmlFor="memo-author-select"
              className="text-xs font-semibold text-slate-700 shrink-0"
            >
              記入担当者:
            </label>
            <select
              id="memo-author-select"
              value={memoAuthorId}
              onChange={(e) => setMemoAuthorId(e.target.value)}
              className="flex-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
            >
              {assignedUsers.length > 0 && (
                <optgroup
                  label={
                    isTeam ? "このチームの責任者" : "このノードの登録メンバー"
                  }
                >
                  {assignedUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.department})
                    </option>
                  ))}
                </optgroup>
              )}
              {unassignedUsers.length > 0 && (
                <optgroup label="その他のユーザー">
                  {unassignedUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.department})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
          <textarea
            rows={2}
            required
            placeholder="確認結果や連絡メモを入力してください..."
            value={memoContent}
            onChange={(e) => setMemoContent(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
          />
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!memoContent.trim()}
              className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-40 transition-colors"
            >
              メモを残す
            </button>
          </div>
        </form>
      </section>

      {/* Section 5: チームノードの場合の子要素追加 */}
      {isTeam && (
        <section className="space-y-2 border-t border-slate-100 pt-4">
          <h3 className="text-xs font-bold text-slate-700">
            このチーム配下に子要素を追加
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onOpenAddChildModal(node.id, "team")}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs font-bold text-indigo-800 hover:bg-indigo-100 transition-colors"
            >
              <span aria-hidden="true">🏢</span>+ 子チームを追加
            </button>
            <button
              type="button"
              onClick={() => onOpenAddChildModal(node.id, "member")}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 transition-colors"
            >
              <span aria-hidden="true">👤</span>+ 子メンバーを追加
            </button>
          </div>
        </section>
      )}
    </aside>
  );
}
