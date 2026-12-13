# CSS !important Declaration Analysis

日期：2026-12-13。**沒有修改任何宣告。**需求指定使用 CSS parser；目前 workspace 沒有 `postcss`、`css-tree`、`css`、Playwright 或 Puppeteer，Windows 的 Python alias 也無法啟動；本次 CUA 無法附加 Edge 視窗。因此本文件只提供可重現的註解剔除後 literal inventory，A–E parser 分類留空，不用文字特徵猜必要性。

## 數量與檔案分布（非 parser 分類）

方法：讀取 `css/*.css` 七檔，先以 `(?s)/\*.*?\*/` 去除 block comment，再以 `!important` literal match 計次。這不解析 CSS 字串、巢狀規則、selector、屬性或 at-rule。原始碼若在字串/非標準語法含該文字，可能仍被算入；類別不因這個數字而確定。

| CSS 檔案 | comment-stripped literal count | Parser 確認宣告數 | A–E 已分類 |
|---|---:|---:|---:|
| 00-foundation.css | 905 | 未取得 | 未分類 |
| 10-theme-and-oasis.css | 419 | 未取得 | 未分類 |
| 20-feature-components.css | 46 | 未取得 | 未分類 |
| 30-responsive-and-surface-overrides.css | 2,397 | 未取得 | 未分類 |
| 40-latest-feature-overrides.css | 1,336 | 未取得 | 未分類 |
| 50-theme-tokens.css | 121 | 未取得 | 未分類 |
| 60-punch-theme-system.css | 1,354 | 未取得 | 未分類 |
| **合計** | **6,578** | **未取得** | **6,578 次文字命中尚未分類** |

先前 V538 文件列 6,624，budget 設 maxV539=6,627；本表是目前檔案內容、排除 CSS block comments 後的文字統計（6,578）。差異可能包含版本變化和統計方法差異；需用 parser 對目標 commit 重跑才能做歷史比較。

## 需求分類 A–E 狀態

| 類別 | parser 分類數 | 分布 | 判斷標準（建立 parser 後使用） |
|---|---:|---|---|
| A. 確實必要的覆寫 | 未取得 | 未取得 | 被第三方/inline/較高優先級規則覆蓋，且在指定 Punch DOM/viewport 中必要；保留 computed-style 證據。 |
| B. Semantic Token 或正常 cascade 可取代 | 未取得 | 未取得 | 宣告差異是色值/外觀角色，改用既有 token 或調整受控 layer 後經視覺驗收等價。僅 token 化不一定可取代 importance。 |
| C. 重複或疑似冗餘 | 未取得 | 未取得 | 同 selector/property/value/at-rule/cascade layer 有後續有效宣告，並證明無中間條件、動態 class 或 source-order 例外。 |
| D. 媒體查詢或特殊狀態相關 | 未取得 | 未取得 | 所在 @media/supports/container/selector state 需要獨立呈現；此類可以同時是必要或可替代，另設交叉標籤。 |
| E. 無法判定、需瀏覽器驗證 | 未取得 | 未取得 | 靜態證據不足、依賴動態 DOM、原生控制項、JS class/inline style、瀏覽器差異或第三方 style。 |

以上 **不能把 6,578 直接填入 E**：E 是經 parser 實際辨識為一條 declaration 後，評估該宣告不明；目前 6,578 連確切宣告數都未由 parser 確認。

## 建立逐宣告清冊所需資料

Parser 輸出至少需包含：來源檔/行列、完整 selector list、property/value、importance flag、selector specificity、巢狀 at-rule stack、CSS cascade layer、selector 重複位置、同 selector/property 後續候選。再與 HTML 靜態 DOM、JS 動態 class/inline style 和瀏覽器 computed style 比對，人工決定 A–E。每筆需另記「Punch 是否受影響、viewport/state 證據、處置風險」。

目前最安全作法：保留全部規則，先建立 parser 報告與視覺基線。不可用 `!important` 總數作為刪除目標。
