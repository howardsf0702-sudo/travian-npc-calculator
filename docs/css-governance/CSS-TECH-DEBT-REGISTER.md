# CSS Technical Debt Register

盤點日期：2027-01-01（V824 正式基準；V785 至 V789、V816、V820 至 V824 的增量已列於更新紀錄）。嚴重度：高＝跨頁主題、互動或可讀性回歸風險；中＝持續增加維護成本；低＝文件／治理一致性。風險描述均以靜態檢視為基礎。行號為目前工作副本參考點；在檔案變動後應重新定位。

本登錄共 **12 項治理問題**，不是 12 條 CSS 宣告。V789 GitHub Actions 預期量測為 **16,825 個 CSS 宣告、6,577 個 AST `!important` 宣告、2,327 個散落 HEX（不含 CSS50）、496 個中央 Token HEX**；這是由 V788 僅移除 1 個完全重複的 `!important` 宣告推算，最終以 V789 CI 實測為準。逐條行號請以 `rg -n '!important' css` 取得。沒有一項建議直接移除仍有用途的規則。

| ID | 檔案／行號 | 類型與影響 | 嚴重度 | 建議處理 | 修改風險 | 影響 Punch |
|---|---|---|---|---|---|---|
| CSS-TD-01 | `css/00-foundation.css:6-9`；`css/60-punch-theme-system.css:1-30` | 基礎層保留淺色/舊色宣告，Punch 靠最後主題層覆蓋；新增規則插入位置錯誤會局部復舊色。 | 高 | 建 cascade layer／責任分區；把 Punch 作為唯一預設定義，逐段驗證後才移動宣告。 | 極高；容易改變全站背景、文字和元件對比。 | 是 |
| CSS-TD-02 | 七份 CSS；`00:43`、`10:8`、`20:10`、`30:43`、`40:9`、`60:27` 為例 | `!important` 疊加；V788 正式 QA 計數為 6,578 個 AST 宣告。重要性與 specificity 互相交錯，難以預測覆蓋。 | 高 | 逐條建因果記錄（被覆蓋規則、目的、替代方案），先以 computed-style 驗證後改。只移除可證明冗餘者。 | 極高；可能破壞 Punch、狀態色、手機版或舊元件。 | 是 |
| CSS-TD-03 | `css/50-theme-tokens.css:1-34,134-350`；`352` 起 | Token alias 數量龐大、跨年代命名及原始色混在同一 `:root`，同一角色可能有多個名稱。 | 高 | 建語意 token 字典和 alias owner；以搜尋引用逐批遷移，alias 保留至無引用且視覺驗證通過。 | 高；引用未盤清會令元件變透明/錯色。 | 是 |
| CSS-TD-04 | `css/50-theme-tokens.css:352-632`（raw 色表範圍）；`css/40-latest-feature-overrides.css:9-10` | 原始/歷史 HEX 與現行 Punch token 並存；部分最新覆寫仍硬編碼顏色。散落顏色在切換主題時可能遺漏。 | 高 | 保留圖表、旗幟及語意狀態等刻意例外；其餘逐一判定角色後映射語意 token。 | 高；有些顏色屬狀態或品牌，不宜機械替換。 | 是 |
| CSS-TD-05 | `css/30-responsive-and-surface-overrides.css:1-5119`；`css/40-latest-feature-overrides.css:1-3173`；`css/60-punch-theme-system.css:1-3654` | 多檔同時承擔全站覆寫；相同/相近選擇器可能透過次序、specificity、media 分歧。 | 高 | 建 selector ownership 與分層規範；先產出重複 selector/屬性差異報告，按頁面小批整理。 | 高；cascade 順序是現行 Punch 的一部分。 | 是 |
| CSS-TD-06 | `index.html:8,304`；`js/10-cloud-sync.js` status 更新；`js/25-resource-army-center-integration.js:13`；多個 JS 模板 | Inline style 與 JS style/class 動態寫入，部分顏色、display、邊框和尺寸繞過 token 契約。搜尋約 72 行 `style=`、45 行 `.style.` 命中。 | 中 | 把主題相關值改為 class/data-state/token；保留必要的數值佈局和第三方整合 inline style。 | 中高；動態狀態可能仰賴原 inline specificity。 | 是 |
| CSS-TD-07 | `css/30-responsive-and-surface-overrides.css:6` 起（全檔 122 個 media 命中）；`css/40...`、`60...` | 響應式規則分散，需檢查相同元件於多斷點的順序和覆蓋；手機/桌機可能不一致。 | 高 | 建標準斷點及元件 breakpoint 清單；逐元件做手機、平板、桌機截圖比較。 | 高；目前存在大量手機特別處理。 | 是 |
| CSS-TD-08 | `css/00-foundation.css`、`30`、`40`、`60`；全 CSS 309 行命中互動狀態 | hover/active/focus/disabled/checked 狀態的可見性及語意色分散；靜態文字掃描無法證明鍵盤焦點完整。 | 高 | 建共用狀態 token/規則，對按鈕、輸入、tab、表格選取、錯誤和成功分別驗收鍵盤與觸控。 | 高；狀態辨識和可及性直接受影響。 | 是 |
| CSS-TD-09 | `index.html:330-341`；`js/10-cloud-sync.js`；其他頁面樣式 | 有登入 modal，另有多個確認/匯入流程與選單，但無法只靠 `modal/popover/tooltip/toast` 命名完整證明浮層分類、z-index 與 focus 管理。 | 中 | 建浮層元件清冊，記錄 DOM owner、疊層、focus trap/restore、Escape、背景滾動及手機尺寸。用途不明先標待確認。 | 中高；疊層改動可能遮住內容或讓 modal 不可操作。 | 是 |
| CSS-TD-10 | `css/10-theme-and-oasis.css:8`、`css/60-punch-theme-system.css`；`assets/images/MANIFEST.json` | 主題背景圖、裝飾圖、偽元素、gradient、shadow 等非單一色值。未完成資產是否隨主題變化的對照清單。 | 中 | 為資產標記 semantic role（品牌/內容/狀態/裝飾），把可替換資產列入 theme contract。 | 中；裝飾層可能影響文字對比或造成版面跳動。 | 是 |
| CSS-TD-11 | 七份 CSS 全檔；特別 `30`、`40`、`60` | 潛在未使用 selector、重複宣告和無法確認用途的歷史選擇器尚未經動態 DOM 覆蓋率/瀏覽器檢查。 | 中 | 用 HTML+JS 靜態索引產生候選，再以頁面互動覆蓋率確認；不得直接依未命中靜態 HTML 判死。 | 高；動態生成內容和舊資料狀態可能只在執行時出現。 | 未知；候選規則需逐項核對 |
| CSS-TD-12 | `tools/qa/check-project.mjs:94-156,272-329`；`tools/qa/theme-debt-budget.json:1-20`；`THEME-DEBT-REDUCTION-V538.md` | QA 有 CSS delimiter/token/資產檢查和外觀 hooks，但非 CSS parser、selector 使用率、computed-style 或視覺測試；門檻版本和文件基準落後目前版本。 | 高 | 增加 AST 級 lint/report、token 例外清單、selector 對照與人工視覺驗收證據；更新基線需保留歷史數據。 | 中；QA 若誤報會阻塞工作，若基線放寬會漏報。 | 是 |

## V587 更新（2026-12-19）

- V586 的官方 QA 基準：7 份 CSS 共 6,626 個 AST !important 宣告、2,823 個散落 HEX 命中（不含 50-theme-tokens.css）。
- V587 將 Enemy Monitor 主題層的 13 個重複色碼換成完全等值的既有語意 token：#f4ece2 → --tt-theme-text（9 處）、#30251e → --tt-theme-page-panel（2 處）、#3b2c22 → --tt-theme-page-panel-raised（2 處）。不更動實際解析色值。
- V587 量測目標：!important 維持 6,626；散落 HEX 減至 2,810。預算上限維持 6,627／2,833，不因整理而放寬。
- 本次只完成精確值的 token centralization；其餘顏色需先辨識語意，不以全域搜尋取代設計判斷。

## V588 更新（2026-12-19）

- V587 基準：6,626 個 !important AST 宣告；散落 HEX 2,810（不含 css/50-theme-tokens.css）。
- V588 把攻擊結果表奇／偶列及 Enemy Monitor 表格的 16 個重複 HEX 整理為 5 個語意 token（4 種精確色值）：#261b14 → --tt-theme-attack-row-odd-deep（4 處）、#1d1510 → --tt-theme-attack-row-even-deep（4 處）、#241a14 → --tt-theme-attack-country-panel-deep（1 處）及 --tt-theme-enemy-table-base（4 處）、#35251b → --tt-theme-enemy-table-row-odd（3 處）。解析出的實際色值不變。
- V588 官方量測：!important 維持 6,626；散落 HEX 降至 2,794。相較 V587 減少 16；預算上限仍維持 6,627／2,833。
- 本批次未移動 selector、未變更 specificity、cascade 順序、media query 或任何 !important。


## V589 更新（2026-12-19）

- V588 基準：6,626 個 `!important` AST 宣告；散落 HEX 2,794（不含 css/50-theme-tokens.css）。
- `css/30-responsive-and-surface-overrides.css` 的重複 selector、完全相同宣告與重複 HEX 改由 PostCSS audit 輸出位置清單；重複 selector 不等於可合併，須保留歷史覆寫的 cascade 次序。
- 僅移除 `.oasis-rec-heading` 較早規則中可由後續同 selector 規則完全取代的 `align-items:center`；後續規則保留 `display:flex; align-items:center`。另加入 1280px 與 390px computed-style 回歸。
- 本批不抽取任何新色彩 token，因為重複 HEX 值在不同元件／舊主題中不一定具有相同語意角色；Punch 解析色值維持不變。
- V589 預計維持 6,626 個 `!important`、2,794 個散落 HEX；上限仍為 6,627／2,833，最終數字以 CI 為準。


## V590 更新（2026-12-19）

- V589 基準：6,626 個 `!important` AST 宣告；散落 HEX 2,794（不含 css/50-theme-tokens.css）。
- `css/40-latest-feature-overrides.css` 的 PostCSS 稽核現在分別輸出重複 selector、完全重複宣告、重複 HEX，以及同 selector／at-rule context 中被後續同等或更高優先級宣告取代的候選清單。
- 本批移除 40 個可證明完全被後續宣告遮蔽的屬性，其中 8 個為 `!important`、5 個為 HEX 色碼；保留仍可能作為單位圖 fallback 的 background-image URL，以及所有不在相同 selector／at-rule context 下的歷史樣式。
- 稽核後保留 9 組重複 selector、45 組重複 HEX 作為報告資料；完全重複宣告與同 selector shadowed declaration 候選均為 0。相同 HEX 不等於相同語意，故不新增 Token.
- 目標是零視覺改變：不改 Punch 色值、selector specificity、media query 或來源順序；只移除 8 個已被後續規則取代的 `!important`。V590 `!important` 降至 6,618（較 V589 減少 8 個），散落 HEX 降至 2,789（減少 5 個舊覆寫色碼）；上限仍為 6,627／2,833，最終以 CI 為準。

## 量測註記

- V586 PostCSS AST `!important` 計數為 6,626，逐檔：00 905、10 419、20 46、30 2,400、40 1,336、50 121、60 1,399。
- 舊 V538 文件記 6,624；V586 正式 QA 為 6,626；V587 預算上限保留 6,627。基線更新不提高上限。
- 行數與 literal 命中不是唯一 selector/declaration 數；CSS parser 才能準確區分註解、字串、巢狀 at-rule 與規則。


## V592 更新（2026-12-19）

- V590 基準：6,618 個 `!important` AST 宣告、2,789 個散落 HEX（不含 css/50-theme-tokens.css）。
- CSS30 移除 35 個在相同 selector 與 at-rule context 下、其 property/value 已由後段同值宣告接手的冗餘宣告；包括 2 個舊 `!important` 與 7 個 HEX literal。CSS cascade 中最後有效宣告保留不動。
- 增加 CSS30 shadowed-declaration 報告，作為人工審查清單；不同值的後載入覆蓋、media query 差異及 specificity 差異不會自動刪除。
- 訓練智慧貼上預覽隱藏玩家／村莊 meta、資源卡、六欄倒數與全村表格，但保留解析資料、村莊選擇、智慧貼上狀態與五條生產線計算。此為顯示層整理，不改變數據來源或演算法。
- V592 QA 預估：`!important` 6,616、散落 HEX 2,782；隱藏規則沿用既有 Punch selector specificity／來源順序，不新增 `!important`；預算上限維持 6,627／2,833。正式值以 GitHub CI 為準。

## V593 更新（2026-12-19）

修正攻擊計時頁卡片間隙仍露出海軍藍的底層原因：CSS30 舊共用 `.tool-page:not(#enemyPage)` 藍底規則將 `#attackTimerPage` 外層 shell 一併染藍。
僅將攻擊計時頁排除於該舊共用底色 selector；保留原有透明頁面 shell 規則，讓 Punch 深棕色全站背景透出。頁面卡片與工具元件不改色。
加入 computed-style 瀏覽器回歸，驗證攻擊計時頁外層背景透明。未新增宣告、HEX 或 `!important`，CSS 債務量保持 V592 數值。


## V784 更新（2026-12-28）

- CSS40 訓練資源貼上／佇列功能中，三處次要文字色原本都使用 `var(--tt-theme-muted, #aaa)`，現統一改用既有 `var(--tt-theme-muted)`。
- CSS50 在 CSS40 之後載入，且唯一定義 `--tt-theme-muted: #c7b4a3`；因此正常 Punch 頁面實際解析色值不變。這批只移除三個重複 fallback HEX，不新增 token、不移動 selector、不改 specificity、順序或 `!important`。
- CSS30 稽核仍有 46 組重複 selector、15 組重複 HEX、0 組完全重複宣告；6 個 shadow candidate 都是不同值，故沒有擅自刪除。正式全站債務數字以 V784 CI 的 PostCSS AST／HEX 統計為準。


## V785 更新（2026-12-28）

- CSS60 PostCSS same-selector／same-at-rule 稽核顯示多組後段覆寫候選；本批只處理三組可證明的冗餘，不批次刪除其餘候選。
- Enemy Monitor 的 `html body:not(.light-mode) #enemyPage .enemy-player-jump:not(.enemy-alert-count-jump):not(.enemy-alert-open)` 舊規則已完全被後段相同 selector／條件／specificity、同樣 `!important` 的最終 Punch-gold 規則接手，移除舊規則 4 個宣告（含 4 個 `!important`）。最終 `--punch-gold` 文字、透明背景、無邊框／陰影保持不變。
- 全域 `html body:not(.light-mode)` 的早期 `color` 與 `background-color` 由同 selector 後段重要宣告接手，移除 2 個正常宣告；保留原本的 background-image 與 fixed composition。Alliance Operations 的 `.ops-operation-list` 重複規則原樣出現兩次，移除後段重複的 `display:grid; gap:8px` 共 2 個宣告。
- 本批合計移除 8 個 CSS 宣告，其中 4 個 `!important`；不改色碼、Token、selector、specificity、media query、最終版面值或互動。QA 以 PostCSS AST 固定三個最終樣式 owner。正式債務量以 V785 GitHub CI 量測為準。


## V786 更新（2026-12-28）

- CSS60 逐條比對 exact selector 與完整 media ancestry 後，移除 4 個完全相同且由後段同值宣告接手的重複宣告。
- Alliance Operations 的手機指標格 `.ops-metrics` 保留最後一個 `repeat(2,minmax(0,1fr))`；作戰分配欄 `.ops-plan-assignment .ops-assignment-controls` 保留唯一的兩欄配置。
- 盟友私人計畫座標字級在相同 `@media(max-width:700px)` context 出現 3 次相同的 `font-size:16px`，移除前兩次，保留最後一個手機規則。
- 本批 4 個宣告均為正常宣告，`!important`、HEX、Token、selector specificity、media breakpoint、最終計算值與互動均不變。新增 PostCSS AST QA，確保每個 selector/context 只有一個 canonical owner。正式債務數據以 V786 CI 為準。


## V787 更新（2026-12-28）

- CSS60 cascade audit 找出同 selector／同完整 at-rule context、後段同等或更高重要性宣告已接手的不同值覆寫。本輪精簡兩組舊版元件樣式，共 35 個宣告。
- PUNCHI 紀念橫幅：舊版卡片 display、min-height、padding、border-radius、background 及舊 artwork 的 position／尺寸／object-fit／object-position／opacity，共移除 11 個 base declarations；同一手機斷點舊 border-radius 再移除 1 個。保留後段完整圖片展示的 block／contain 設定與手機 12px 圓角。
- 盟友個人頁面的 arrival-offset 控制：V764 舊尺寸、間距與文字設定已由 V765 及後續 V766／V772 最終規則接手，移除 23 個早期宣告；保留最終緊湊 Punch 控制外觀、按鈕高度與手機斷點設定。
- 本批合計移除 35 個不同值但完全被後段接手的冗餘宣告；不改 selector、specificity、media query、互動或最終計算值，亦不動重要性標記、HEX、Token。QA 以 PostCSS AST 驗證 35 個舊值皆不存在且最終 owner 值仍完整存在。正式債務量以 V787 CI 為準。


## V788 更新（2026-12-29）

- CSS60 Alliance Operations 指標卡與計畫時間列找到 11 個完全重複宣告；比較依據為相同 selector、相同 at-rule context、相同 property/value，且後段已有相同值的最終 owner。
- 移除早期 .ops-metrics 的 display/grid-template-columns/gap 三個宣告；移除早期 .ops-metric 的重複 border/background、small 的重複 color/font-size、b 的重複 tabular-nums，以及 .ops-plan-times 的重複 display/grid-template-columns/gap。
- 保留 .ops-metric 原有不同的 padding、border-radius、文字尺寸與後段正式樣式；保留 .ops-plan-times 的文字顏色、字重與數字對齊；手機 max-width:700px 覆寫完全不變。
- 本批移除 11 個 CSS 宣告；0 個 !important、0 個 HEX、0 個 Token 變更。沒有移動 selector、specificity、載入順序、media query 或 DOM／互動邏輯。
- 新增 PostCSS AST QA，逐項要求 11 個最終宣告各只保留一個 canonical owner；回歸檢查會逐一確認每個值的數量必須剛好為 1，而非只比較合計數。
- V788 合併後 GitHub Actions 實測：16,826 個 CSS 宣告、6,578 個 `!important`、2,327 個散落 HEX、496 個中央 Token HEX。


## V789 更新（2026-12-29）

- CSS30 導覽分頁區塊在早期規則與後段共用導覽樣式中，對相同兩個 selector 重複宣告相同的 `text-shadow:0 1px 2px rgba(0,0,0,.45) !important`。
- 移除早期重複宣告；保留後段涵蓋相同兩個 selector 及 first-child 變體的唯一 canonical owner。陰影值、重要性、顏色、背景、邊框、尺寸及 hover／active 規則均不變。
- 本批移除 1 個 CSS 宣告（其中 1 個 `!important`）；不變更任何 HEX、Token、selector、specificity、at-rule、breakpoint 或互動行為。
- 新增 PostCSS AST QA，分別確認早期 selector 群組不再持有該宣告，且後段共享 selector 群組恰好保留一個 important owner。
- CSS30 HEX 盤點中，15 個重複色值均只出現兩次，且落在不同元件／不同角色或複合漸層中；本批不做機械式顏色合併，避免把狀態色、品牌色及表面色混為單一 Token。

## V816 更新（2026-12-31）

- CSS60 Alliance Operations 參與者操作區整理 5 組可證明重複的宣告：`.ops-participant-access` 的 `display:grid`、其直接按鈕的 `width:100%`／`min-width:0`，以及 `.ops-arrival-tune` 的 `width:100%`／`max-width:228px`。
- 每組均位於相同完整 selector、相同 at-rule ancestry（無額外 at-rule）及相同重要性；後段已有相同值的最終 owner。因此移除前兩個舊副本，保留 CSS60 最後一個 canonical owner，共移除 10 個宣告。
- 未移動規則、未改 selector／specificity／載入順序／media query、Punch token、色值或互動邏輯；既有 Alliance Operations 桌面／手機幾何回歸測試保留，並新增 owner-specific computed-style assertions。PostCSS AST 新增 5 個 owner 數量檢查，要求每個目標宣告恰好保留 1 次。
- 本批不動 `!important`、散落 HEX 或中央 Token；V816 CI 實測數據及全站回歸結果以合併後品質檢查紀錄為準。


## V820 更新（2027-01-01）

- CSS60 主題系統中，針對 14 個可證明完全重複的宣告進行去重：PUNCHI 首頁橫幅 4 個 base declarations 與 1 個手機 margin、Player Profile history value 文字色、Oasis 兵力貼上欄文字色、Oasis 手動兵力卡 padding/background、訓練中心面板及其 select 的 5 個宣告。
- 每個移除項目均以完整 selector、相同 at-rule ancestry、相同 property/value/importance 比對；保留來源順序中最後一個 canonical owner。未合併不同值覆寫，未改 selector、specificity、media breakpoint、Punch token、HEX、!important 或互動邏輯。
- PostCSS CSS audit 新增 14 個 canonical-owner assertions（含手機 max-width:600px context），每項都必須恰好保留一個正常宣告。既有 CSS parser、quality gate、CSS audit 及 Playwright preview regression 全數照常執行。
- 本批為 CSS60 exact duplicate declaration cleanup；最終 AST 宣告數與 !important／HEX 指標以 V820 GitHub Actions 實測為準。


## V821 更新（2027-01-01）

- CSS60 主題系統再移除 42 個完全重複宣告，涵蓋 Alliance Operations／盟友私人計畫顯示、參與者身份與名單、出兵操作按鈕，以及攻擊結果 real-wave 列等元件。
- 每一項均以相同完整 selector、相同 at-rule ancestry、相同 property/value/importance 比對；只移除來源順序較早的副本，保留最後一個 canonical owner。包含一組 `@media (max-width:700px)` 手機版宣告，斷點原樣保留。
- 未變更 selector、specificity、載入順序、media query、Punch token、HEX、`!important`、DOM 或互動邏輯。PostCSS canonical-owner 稽核新增 42 項要求，並驗證各宣告在完整 at-rule context 下恰好保留一次。
- V821 CSS60 exact duplicate cleanup；CSS AST、`!important`、HEX 與總宣告數以 GitHub Actions 實測為準。


## V822 更新（2027-01-01）

- CSS20 Battle Memoir 元件移除 9 個完全重複宣告：早期 `.memoir-card-head` 的 display／justify-content／gap；兩個較早 `.memoir-result-wall` 區塊的 color／background；較早 `.memoir-result-unknown` 區塊的 color／background。
- 每個刪除項目均以相同完整 selector、相同 at-rule ancestry、相同 property/value/importance 確認；較後段相同值 owner 保留，border-color 與其他未重複宣告維持原樣。
- 未改變 Memoir 結果標籤、桌面／手機斷點、light-mode 樣式、selector、specificity、Punch token、色碼或 `!important`。PostCSS canonical-owner 稽核新增 7 項 CSS20 owner assertions。


## V823 更新（2027-01-01）

- CSS50 主題 Token 檔移除 9 個較早重複的 `:root` 自訂屬性定義：`--elf-green`、`--me-emerald`、`--tt-gold`、`--elf-silver`、`--elf-gold-hi`、`--elven-green`、`--elf-emerald`、`--riv-emerald`、`--plan-accent-soft`。
- 每個變數均有完全相同的後段定義，且 selector 均為 `:root`、無 at-rule；只移除較早副本，保留最後 owner 與原本的 `var(--tt-theme-*)` 對應值。
- 不更改任何實際色值、語意 Token、HEX、selector、specificity、media query 或 `!important`。新增 9 個 PostCSS canonical-owner assertions，確保每個 Token 只保留一個正式定義。


## V824 更新（2027-01-01）

- CSS30 的 Alliance Operations 三個區塊移除 8 個完全重複宣告：報告標題操作列的 `display`、`align-items`、`justify-content`、`flex`；常用玩家名單新增按鈕的 `justify-self`、`flex`；報告村莊資訊列的 `display`、`flex-wrap`。
- 每項均與最後載入的 CSS60 在完整 selector、空 at-rule context、property/value/importance 完全相同；只移除 CSS30 較早副本，保留 CSS60 canonical owner。其他不同值的 `gap`、`margin`、`padding`、`align-items` 等版面規則均原樣保留。
- 本批不動 `!important`、HEX、Token、selector、specificity、media query、載入順序或互動邏輯；新增 8 項 PostCSS owner assertions 與 8 項 CSS30 duplicate-absence assertions。

## V825 更新（2027-01-01）

- CSS20 Battle Memoir 元件移除 5 個較早的完全重複宣告：.memoir-card-head 的 align-items、.memoir-defender-group-title 的 color、.memoir-result-wall 的兩個重複 border-color，以及 .memoir-result-unknown 的重複 border-color。
- 每個移除項目均依完整 selector、相同 at-rule ancestry、相同 property/value/importance 比對；只移除較早副本，保留同一 CSS 檔案中最後的 canonical owner。
- 未改變 Memoir 結果色彩、背景、邊框值、Punch token、selector、specificity、載入順序、media query、!important 或互動。新增 4 項 PostCSS canonical-owner assertions，要求這四個屬性各恰好保留一次。
- 本批合計移除 5 個 CSS 宣告；正式 AST 宣告數、重複宣告群組數、!important／HEX 數與 QA／Playwright 結果以 V825 GitHub Actions 實測為準。
