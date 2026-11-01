import type { RikoTask, User } from "@/types/riko";

export const INITIAL_USERS: User[] = [
  {
    id: "u-sato",
    name: "佐藤 健一",
    department: "経営企画・全社統括",
    avatarColor: "bg-indigo-600",
  },
  {
    id: "u-suzuki",
    name: "鈴木 美咲",
    department: "開発本部 本部長",
    avatarColor: "bg-blue-600",
  },
  {
    id: "u-takahashi",
    name: "高橋 誠",
    department: "プロダクト開発部 部長",
    avatarColor: "bg-sky-600",
  },
  {
    id: "u-tanaka",
    name: "田中 陽子",
    department: "フロントエンドチーム",
    avatarColor: "bg-emerald-600",
  },
  {
    id: "u-ito",
    name: "伊藤 翔太",
    department: "フロントエンドチーム",
    avatarColor: "bg-teal-600",
  },
  {
    id: "u-watanabe",
    name: "渡辺 剛",
    department: "バックエンドチーム",
    avatarColor: "bg-cyan-600",
  },
  {
    id: "u-yamamoto",
    name: "山本 彩",
    department: "バックエンドチーム",
    avatarColor: "bg-amber-600",
  },
  {
    id: "u-nakamura",
    name: "中村 大輔",
    department: "SRE・インフラ担当",
    avatarColor: "bg-violet-600",
  },
  {
    id: "u-kobayashi",
    name: "小林 直樹",
    department: "コーポレート本部 本部長",
    avatarColor: "bg-rose-600",
  },
  {
    id: "u-kato",
    name: "加藤 恵",
    department: "人事総務グループ",
    avatarColor: "bg-pink-600",
  },
  {
    id: "u-yoshida",
    name: "吉田 拓海",
    department: "経理財務グループ",
    avatarColor: "bg-orange-600",
  },
];

export const INITIAL_TASKS: RikoTask[] = [
  {
    id: "task-sec-audit-2026",
    title: "2026年度 下期 情報セキュリティ・アクセス権限棚卸し確認",
    description:
      "半期に一度の全社セキュリティ履行確認です。各メンバーノードにて対象システムのアカウント棚卸しおよび2段階認証設定を確認してOKにし、配下の全要素がOKになった後に各チームの責任者が最終確認（OK設定）を行ってください。",
    dueDate: "2026-11-15",
    createdAt: "2026-10-25",
    rootNodes: [
      {
        id: "node-hq",
        name: "全社セキュリティ統括（本社）",
        type: "team",
        additionalDescription:
          "開発本部およびコーポレート本部の双方がOKになった後、全社統括責任者（佐藤・鈴木）のいずれかが最終承認を行ってください。",
        assignedUserIds: ["u-sato", "u-suzuki"],
        approval: {
          isOk: false,
        },
        memos: [
          {
            id: "memo-hq-1",
            authorId: "u-sato",
            authorName: "佐藤 健一",
            content:
              "今期は外部委託先アカウントの削除漏れ確認も重点項目としています。各本部長は配下チームのメモも確認の上でOK設定をお願いします。",
            createdAt: "2026-10-26 10:00",
          },
        ],
        children: [
          {
            id: "node-dev-div",
            name: "開発本部",
            type: "team",
            dueDate: "2026-11-10",
            additionalDescription:
              "AWS本番環境・GitHub Organizationの権限チェックを含みます。プロダクト開発部およびSRE担当の両方が完了次第、本部長または副責任者がOKにしてください。",
            assignedUserIds: ["u-suzuki", "u-takahashi"],
            approval: {
              isOk: false,
            },
            memos: [
              {
                id: "memo-dev-1",
                authorId: "u-suzuki",
                authorName: "鈴木 美咲",
                content:
                  "プロダクト開発部は全メンバーOK済みで部長承認待ち、SREは完了済みです。",
                createdAt: "2026-10-30 15:20",
              },
            ],
            children: [
              {
                id: "node-prod-dept",
                name: "プロダクト開発部",
                type: "team",
                additionalDescription:
                  "フロントエンド班・バックエンド班の双方がOKになっていることを確認して部長（高橋・鈴木）がOKを設定してください。（現在、子要素すべてがOKのため承認可能です！）",
                assignedUserIds: ["u-takahashi", "u-suzuki"],
                approval: {
                  isOk: false,
                },
                memos: [
                  {
                    id: "memo-prod-1",
                    authorId: "u-takahashi",
                    authorName: "高橋 誠",
                    content:
                      "FE班・BE班ともに棚卸しシートの提出を確認しました。最終チェックしてOKにします。",
                    createdAt: "2026-10-31 11:15",
                  },
                ],
                children: [
                  {
                    id: "node-fe-member",
                    name: "フロントエンド担当メンバー",
                    type: "member",
                    dueDate: "2026-11-05",
                    additionalDescription:
                      "Vercel / npm Organization / Figma の不要アカウント有無を確認し、担当者の誰か1人がOKにしてください。",
                    assignedUserIds: ["u-tanaka", "u-ito"],
                    approval: {
                      isOk: true,
                      approvedByUserId: "u-tanaka",
                      approvedByUserName: "田中 陽子",
                      approvedAt: "2026-10-29 14:30",
                    },
                    memos: [
                      {
                        id: "memo-fe-1",
                        authorId: "u-tanaka",
                        authorName: "田中 陽子",
                        content:
                          "伊藤さんと一緒にVercel・GitHub権限を確認し、退職済み業務委託1名のアカウント削除を確認しました。",
                        createdAt: "2026-10-29 14:29",
                      },
                    ],
                    children: [],
                  },
                  {
                    id: "node-be-member",
                    name: "バックエンド担当メンバー",
                    type: "member",
                    additionalDescription:
                      "DB踏み台サーバーのSSH公開鍵およびAPIキーのローテーション状況を確認してください。",
                    assignedUserIds: ["u-watanabe", "u-yamamoto"],
                    approval: {
                      isOk: true,
                      approvedByUserId: "u-watanabe",
                      approvedByUserName: "渡辺 剛",
                      approvedAt: "2026-10-30 10:12",
                    },
                    memos: [
                      {
                        id: "memo-be-1",
                        authorId: "u-watanabe",
                        authorName: "渡辺 剛",
                        content:
                          "全踏み台サーバーの鍵一覧を監査ログと照合し、問題ないことを確認しました。",
                        createdAt: "2026-10-30 10:11",
                      },
                    ],
                    children: [],
                  },
                ],
              },
              {
                id: "node-sre-member",
                name: "SRE・インフラ担当メンバー",
                type: "member",
                additionalDescription:
                  "AWS IAMルートアカウントのMFAおよびCloudTrailログ保全状況を確認してください。",
                assignedUserIds: ["u-nakamura", "u-watanabe"],
                approval: {
                  isOk: true,
                  approvedByUserId: "u-nakamura",
                  approvedByUserName: "中村 大輔",
                  approvedAt: "2026-10-28 17:45",
                },
                memos: [
                  {
                    id: "memo-sre-1",
                    authorId: "u-nakamura",
                    authorName: "中村 大輔",
                    content:
                      "AWS Organizations配下の全アカウントでIAM Access Analyzerのアラートゼロを確認済みです。",
                    createdAt: "2026-10-28 17:44",
                  },
                ],
                children: [],
              },
              {
                id: "node-vendor-audit",
                name: "外部委託先アカウント棚卸し担当",
                type: "member",
                dueDate: "2026-10-30",
                additionalDescription:
                  "開発本部で契約中の業務委託・パートナー企業向けVPNおよびGitHub外部コラボレーター権限の棚卸しを実施してください。",
                assignedUserIds: ["u-takahashi", "u-nakamura"],
                approval: {
                  isOk: false,
                },
                memos: [
                  {
                    id: "memo-vendor-1",
                    authorId: "u-takahashi",
                    authorName: "高橋 誠",
                    content:
                      "委託先1社のVPNアカウント利用状況の最終回答待ちのため、確認完了次第OKにします。",
                    createdAt: "2026-10-30 18:10",
                  },
                ],
                children: [],
              },
            ],
          },
          {
            id: "node-corp-div",
            name: "コーポレート本部",
            type: "team",
            additionalDescription:
              "人事システム・会計システムの特権IDおよび個人番号（マイナンバー）取扱端末の施錠確認を行ってください。",
            assignedUserIds: ["u-kobayashi", "u-sato"],
            approval: {
              isOk: false,
            },
            memos: [],
            children: [
              {
                id: "node-hr-member",
                name: "人事総務グループ担当",
                type: "member",
                additionalDescription:
                  "労務管理SaaSの管理者ロール棚卸しと入退室カード貸与簿の突合を行ってください。",
                assignedUserIds: ["u-kato", "u-kobayashi"],
                approval: {
                  isOk: true,
                  approvedByUserId: "u-kato",
                  approvedByUserName: "加藤 恵",
                  approvedAt: "2026-10-30 16:05",
                },
                memos: [
                  {
                    id: "memo-hr-1",
                    authorId: "u-kato",
                    authorName: "加藤 恵",
                    content: "カードキー貸与簿との突合完了しました。",
                    createdAt: "2026-10-30 16:04",
                  },
                ],
                children: [],
              },
              {
                id: "node-fin-member",
                name: "経理財務グループ担当",
                type: "member",
                dueDate: "2026-10-31",
                additionalDescription:
                  "ネットバンキング承認用電子証明書の有効期限および保管状況を確認してください。",
                assignedUserIds: ["u-yoshida", "u-kobayashi"],
                approval: {
                  isOk: false,
                },
                memos: [
                  {
                    id: "memo-fin-1",
                    authorId: "u-yoshida",
                    authorName: "吉田 拓海",
                    content:
                      "メインバンク分は確認完了。サブバンク用のトークン確認を本日17時に実施予定です。",
                    createdAt: "2026-10-31 13:00",
                  },
                ],
                children: [],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "task-compliance-2026",
    title: "新コンプライアンス行動規範の読み合わせ・周知完了確認",
    description:
      "改定された「企業倫理・コンプライアンス行動指針（第4版）」について、各メンバーノードでの読み合わせ実施を確認し、全子要素の完了後に各チームの責任者がOKを設定してください。",
    dueDate: "2026-11-30",
    createdAt: "2026-10-28",
    rootNodes: [
      {
        id: "node-c-hq",
        name: "全社コンプライアンス委員会",
        type: "team",
        additionalDescription:
          "全チームの読み合わせ完了を確認後、委員長または副委員長がOKにしてください。",
        assignedUserIds: ["u-sato", "u-kobayashi"],
        approval: { isOk: false },
        memos: [],
        children: [
          {
            id: "node-c-dev",
            name: "開発本部",
            type: "team",
            additionalDescription:
              "OSSライセンス遵守および生成AI利用ガイドラインの改定箇所も併せて周知してください。",
            assignedUserIds: ["u-suzuki", "u-takahashi"],
            approval: { isOk: false },
            memos: [],
            children: [
              {
                id: "node-c-fe",
                name: "フロントエンド・デザイン班",
                type: "member",
                additionalDescription:
                  "週次定例ミーティング内で15分の読み合わせを実施してください。",
                assignedUserIds: ["u-tanaka", "u-ito"],
                approval: {
                  isOk: true,
                  approvedByUserId: "u-ito",
                  approvedByUserName: "伊藤 翔太",
                  approvedAt: "2026-10-30 11:00",
                },
                memos: [
                  {
                    id: "memo-c-fe-1",
                    authorId: "u-ito",
                    authorName: "伊藤 翔太",
                    content: "金曜の定例にて全員参加で読み合わせ完了しました。",
                    createdAt: "2026-10-30 10:58",
                  },
                ],
                children: [],
              },
              {
                id: "node-c-be",
                name: "バックエンド・SRE班",
                type: "member",
                dueDate: "2026-10-31",
                additionalDescription:
                  "外部API連携時のデータ取扱規約セクションを重点確認してください。",
                assignedUserIds: ["u-watanabe", "u-yamamoto", "u-nakamura"],
                approval: { isOk: false },
                memos: [],
                children: [],
              },
            ],
          },
          {
            id: "node-c-corp",
            name: "コーポレート本部",
            type: "team",
            additionalDescription:
              "インサイダー取引防止規程の改定ポイントを含めて確認してください。",
            assignedUserIds: ["u-kobayashi"],
            approval: {
              isOk: true,
              approvedByUserId: "u-kobayashi",
              approvedByUserName: "小林 直樹",
              approvedAt: "2026-10-31 09:30",
            },
            memos: [
              {
                id: "memo-c-corp-1",
                authorId: "u-kobayashi",
                authorName: "小林 直樹",
                content:
                  "人事・経理の全メンバーの受講および確認が完了したため、本部としてOKを設定しました。",
                createdAt: "2026-10-31 09:30",
              },
            ],
            children: [
              {
                id: "node-c-corp-members",
                name: "人事・経理合同メンバー",
                type: "member",
                additionalDescription:
                  "加藤・吉田のいずれかが合同勉強会の完了後にOKを設定してください。",
                assignedUserIds: ["u-kato", "u-yoshida"],
                approval: {
                  isOk: true,
                  approvedByUserId: "u-kato",
                  approvedByUserName: "加藤 恵",
                  approvedAt: "2026-10-30 18:00",
                },
                memos: [],
                children: [],
              },
            ],
          },
        ],
      },
    ],
  },
];
