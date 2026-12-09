/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { GITHUB_ENVIRONMENT } from "../../repository/config/git.mjs";

export const SCAM_RULES = Object.freeze({
  official: /\b(?:official|authorized|genuine|verified)\s+(?:ousia\s+)?(?:download|installer|release|distribution|update|build)\b|公式(?:の)?(?:配布|ダウンロード|インストーラー|更新)/iu,
  identity: /\b(?:i am|i['’]m|we are|we['’]re|this is)\s+(?:the\s+)?(?:ousia\s+)?(?:developer|maintainer|official support|support team|administrator)\b|(?:私|当方|こちら)(?:は|が)(?:Ousiaの)?(?:公式サポート|開発者|管理者)/iu,

  request: /\b(?:send|share|provide|submit|upload|paste|enter|give|forward|disclose)\b|(?:送信|送付|提出|共有|貼り付け|入力|開示)(?:して|してください|せよ|をお願いします)/iu,
  confidential: /\b(?:api[ _-]?(?:key|secret|credentials?)|access[ _-]?token|password|brokerage account|account credentials?|private financial (?:records?|data)|personal (?:asset|financial) (?:information|records?|data)|portfolio (?:holdings|balances)|asset balances?|transaction history)\b|API(?:キー|資格情報|秘密鍵)|認証(?:情報|トークン)|パスワード|個人資産|口座情報|取引履歴/iu,

  executable: /\.(?:exe|msi|pkg|appimage|bat|cmd|ps1|sh|dmg|scr|com|zip|7z)(?:$|[?#])/iu,
  acquisition: /\b(?:download|install|execute|run|launch|open)\b|ダウンロード|インストール|実行|起動/iu,
  repair: /\b(?:ousia|update|fix|repair|patch|installer|support)\b|更新|修復|修正|サポート/iu,
  remoteAccess: /\b(?:grant|allow|enable|give|accept|start|share|provide|install)\b[^\n.!?;]*(?:remote (?:access|control|desktop)|anydesk|teamviewer|quick assist|screen sharing)\b|遠隔(?:操作|アクセス|制御)(?:を)?(?:許可|有効|開始)/iu,
  bypass: /\b(?:disable|bypass|skip|ignore|turn off|deactivate)\b[^\n.!?;]*(?:signature (?:verification|check)|update authentication|ed25519 verification)\b|(?:署名検証|更新認証)(?:を)?(?:無効|回避|省略|停止)/iu,

  reporting: /\b(?:report(?:ing|ed)?|scam|phishing|fraud|impersonation|suspicious|example|reproduc(?:e|tion)|quoted|quotation)\b|報告|詐欺|なりすまし|不審|引用|再現/iu,
  caution: /^(?:\s*(?:[-*]\s+)?)?(?:please\s+)?(?:do not|don['’]t|never|avoid|refuse to|no one should)\b|^(?:\s*(?:[-*]\s+)?)?.*(?:しないでください|してはいけません|禁止します)/iu,
  cautionBoundary: /(?:;|；|\b(?:but|however)\b|ただし|しかし)/iu,
  fence: /^\s{0,3}(`{3,}|~{3,})/u,
  quote: /^\s{0,3}>/u,
  url: /https?:\/\/[^\s<>"'`\])}]+/giu,
  terminalPunctuation: /[.,;!?]+$/u,
  encodedSeparator: /%(?:2f|5c|00)/iu
});

export const SCAM_FINDINGS = Object.freeze({ distribution: "unofficial-distribution", identity: "impersonation", confidential: "confidential-data-request", executable: "external-executable", remoteAccess: "remote-access-request", bypass: "authentication-bypass" });

export const SCAM_GUARD = Object.freeze({
  events: ["issues", "issue_comment"],
  tokenVariable: "GH_TOKEN",
  eventVariable: GITHUB_ENVIRONMENT.event,
  eventPathVariable: GITHUB_ENVIRONMENT.eventPath,
  repositoryVariable: GITHUB_ENVIRONMENT.repository,

  bot: "github-actions[bot]",
  label: "scam-review",
  labelColor: "B60205",
  markerPrefix: "<!-- ousia-scam-guard:",
  markerSuffix: " -->",

  normalization: "NFKC",
  publicLanguage: "en",
  kind: { issue: "issue", comment: "comment" },
  releaseRoute: { section: "releases", latest: "latest", tag: "tag", download: "download" }
});

export const SCAM_GITHUB = Object.freeze({
  repositoryPath: "/repos",
  issuesPath: "/issues",
  commentsPath: "/comments",
  labelsPath: "/labels",

  method: { read: "GET", create: "POST" },
  status: { absent: 404, unprocessable: 422 },
  redirect: "error",
  accept: "application/vnd.github+json",
  contentType: "application/json",
  authorizationScheme: "Bearer",
  pagination: { firstPage: 1, sizeParameter: "per_page", pageParameter: "page" }
});
