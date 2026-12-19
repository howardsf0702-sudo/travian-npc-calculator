# CSS Architecture Audit

盤點日期：2026-12-19（V591 主線／V592 CSS 維護分支）。範圍：7 份 CSS、`index.html`、`js/` 動態 DOM／樣式寫入、QA 與主題治理文件。此文件為靜態原始碼盤點；未開啟瀏覽器做計算樣式或視覺比對。正式外觀基準依現有 Punch 主題檔，不提出介面改版。

## 現行樣式載入順序

`index.html:17-23` 順序如下；CSS 正常 cascade 次序使後面檔案能覆寫前面的同等 specificity 宣告：

1. `css/00-foundation.css` — 基礎 reset、頁面與共用元素。檔案仍含淺色舊值，不能單獨代表目前正式外觀。
2. `css/10-theme-and-oasis.css` — 品牌、主題及綠洲樣式。
3. `css/20-feature-components.css` — 回憶錄等功能元件。
4. `css/30-responsive-and-surface-overrides.css` — 多功能頁、響應式與表面覆寫。
5. `css/40-latest-feature-overrides.css` — 後續特定回歸／元件覆寫。
6. `css/50-theme-tokens.css` — Punch 語意色及舊變數相容映射。
7. `css/60-punch-theme-system.css?v=592` — 最後載入的 Punch 全站主題選擇器層；以高 specificity、部分 `!important` 強制統一頁面外觀。

CSS 量級（目前 UTF-8 原始內容 byte 數）：00 123,528；10 52,854；20 33,869；30 269,339；40 135,602；50 41,974；60 269,581；合計 926,747 bytes。CSS 中有 122 個 `@media` 字串命中、309 個互動狀態選擇器命中（同一行多個狀態算一行）、`!important` AST 計數合計 6,626；V590 正式 QA 的散落 HEX 命中為 2,789（不含 50-theme-tokens.css）；!important AST 計數為 6,619。

### V587 債務量測更新

- V586 基準（正式 QA）：6,626 個 !important AST 宣告；散落 HEX 2,823（不含 css/50-theme-tokens.css）。
- V587 第一批精確 token 化後：!important 維持 6,626；散落 HEX 預期 2,810。
- 本批次只把 Enemy Monitor 樣式中的 13 個重複色碼映射到既有且數值完全相同的 Punch 語意 token，沒有調整顏色、specificity、來源順序、media query 或 !important。
- V587 正式量測仍以 CI 中的 PostCSS !important AST 計數及 QA 的 HEX literal 計數為準；若與預估不同，應以 CI 數據更新本文件。

### V588 CSS 債務更新

- V587 基準：6,626 個 !important AST 宣告；散落 HEX 2,810（不含 css/50-theme-tokens.css）。
- V588：!important 仍為 6,626；散落 HEX 為 2,794，減少 16。
- 新增 5 個具明確角色的語意 token（涵蓋 4 種精確色值），集中管理攻擊結果表奇／偶列與 Enemy Monitor 表格底色；computed-style 測試會核對四個 token 的實際 HEX 及表格顯示色。
- 本批次不動 selector、specificity、載入順序、media query、版面或 !important，避免以減債為名改變 cascade。


### V589 responsive/surface overrides audit

- 範圍：`css/30-responsive-and-surface-overrides.css`；加入 PostCSS 報告欄位，列出同一 selector／at-rule context 的重複 selector、完全相同的重複宣告，以及重複 HEX 值及其來源位置。
- 本批只移除 `.oasis-rec-heading` 較早規則中的 `align-items:center`；後段同一 selector 仍明確設定 `display:flex; align-items:center`，桌面與手機 computed-style 回歸會確認最終對齊行為。
- 重複 selector 只列為盤點資料；舊主題、後載入覆寫、媒體查詢與高 specificity 規則不能只憑 selector 相同就合併。
- 重複 HEX 亦只列候選；相同色值可能分別代表頁面底色、卡片層次、表格斑馬列或舊主題殘留。本批不建立新色彩 token、不改解析色值、不移動 selector、不改 specificity／media query／載入順序。
- `!important` 與散落 HEX 基準維持 V588 的 6,626／2,794；預算上限仍為 6,627／2,833。


### V590 latest-feature overrides audit

- 範圍：`css/40-latest-feature-overrides.css`；PostCSS 稽核新增重複 selector、完全重複宣告、重複 HEX 與同 selector／at-rule context 中較早且被後續同等或更高 `!important` 優先級完整取代的宣告清單。
- 清除 40 個可證明被後續同 selector、同 at-rule context 宣告取代的屬性，其中 8 個為 `!important`、5 個為 HEX literal；包含過期桌面 `.wrap` 寬度、綠洲比較卡前代樣式，以及攻擊波次動作列／假波次數量欄位的舊屬性。保留舊單位圖背景 URL 作為 fallback，不移除仍可能被超過三個方案項目使用的來源。
- `40-latest-feature-overrides.css` 的 9 組重複 selector、45 組重複 HEX 仍作為盤點資料；完全重複宣告與符合保守條件的 shadowed declaration 候選均為 0。重複色值可能分屬不同元件或語意，不機械抽成共用 Token.
- 本批不更動 selector、specificity、media query、載入順序或 Punch 顏色；移除的 8 個 `!important` 均屬已被後續宣告完整取代的舊覆寫；桌面 `.wrap` 最終仍由後載入的 1180px 規則擁有。QA 與 Playwright 會確認該計算樣式。
- `!important` 降至 6,618（較 V589 減少 8 個）；散落 HEX 降至 2,789（減少 5 個已由舊覆寫淘汰的色碼 literal）；預算上限維持 6,627／2,833.

## 目前 Punch 主題實作

- `50-theme-tokens.css:1-34` 定義 `:root` 暗色配色、背景／面板／文字／邊框／強調色、語意狀態與焦點色；另有 Punch 品牌、紀念視覺、表格、波次色等細項。
- `50-theme-tokens.css:134` 起的大段相容 alias，將 `--me-*`、`--elf-*`、`--obsidian-*`、`--cy-*`、`--plan-*`、`--ui-*` 等歷史命名映射到目前 token；檔案後段另有 281 個 `--tt-raw-color-*` 過渡色 alias（數量依 V538 文件；本次未重新解析唯一名稱數）。
- `60-punch-theme-system.css` 是最後的主題覆寫層，檔頭標示 Punch Memorial Theme System V536。其背景、共用元件及功能頁選擇器覆蓋基礎層殘留色；例如檔案開頭以 `!important` 設定 body 背景。
- `index.html:8` `theme-color` meta 也直接寫入 Punch 背景色。這不是 CSS token，未來主題切換須同步更新或納入可生成策略。
- `10`、`20`、`30`、`40` 中仍可見歷史硬編碼顏色；V538 audit 記載由 4,294 個散落 HEX 遷移 1,461 個，仍有大量顏色需語意化。Punch 主題目前依賴最後覆寫層及 alias 保持外觀；不得把舊層顏色直接當作可刪的無用規則。

## 結構及責任觀察

- 檔名呈現分層，但 `30`、`40`、`60` 都承載跨功能覆寫；功能元件並非完全只在 `20` 或單一檔案定義。
- `50` 的 token 定義放在載入序列倒數第二，雖然 CSS custom property 在計算時會解析後續定義，但載入契約不直觀；`60` 可直接引用它們。這種安排應由 QA 明確固定，而不是假定檔名次序足夠。
- CSS selectors 混用舊版 class、版本化前綴、功能頁 ID 與高 specificity 長 selector；存在逐步演進的痕跡。
- 未見 CSS preprocessor、CSS module、postcss、utility framework 或打包設定。CSS 直接由 HTML 引用。
- 註解文件的數據基準有版本差異：`THEME-DEBT-REDUCTION-V538.md` 記載 V538 為 6,624 個 `!important`；V586 正式 QA AST 計數為 6,626；V587 的 theme-debt-budget.json 已更新版次，並保留 6,627 的 !important 上限，不藉更新基線放寬門檻。

## DOM 與樣式來源

- 靜態介面在 `index.html`，包含首頁、NPC、綠洲、玩家檔案、戰報、回憶錄、突襲、敵村及訓練等頁面。大量留白不代表無用途。
- 行內 `style=` 文字命中 72 行（包含 HTML 及 JS 字串／模板）；JS `.style.` 命中 45 行。這是搜尋命中行數，不等於元素或宣告總數。
- 動態 `innerHTML`／`createElement` 主要見於 NPC 兵種列與結果／歷史、訓練列與模板、攻擊波次、戰報庫／回憶錄、玩家檔案、儀表板、綠洲野怪列、Village parser preview、首頁切換控制。選擇器與樣式覆蓋需以最終動態 DOM 核對。
- 動態狀態包含 `hidden`、class toggles、按鈕 disabled、行內 display/color/scroll 等；JavaScript 寫入的顏色、狀態文字、尺寸和捲動不會自動被 token lint 完整涵蓋。

## 圖片與視覺裝飾

樣式及 HTML 使用 `assets/images` 中品牌 hero、Punch memorial、綠洲背景／流程圖、資源 SVG 與野怪 PNG；CSS 另有 gradients、glow、shadow、偽元素裝飾及背景定位。資產清單 `assets/images/MANIFEST.json` 有檔案大小、雜湊與尺寸。若要切換主題，需分辨中性的內容圖、主題專屬品牌圖、語意色資源圖示及 CSS filter/mask，不可只換顏色 token。

## 不確定項目

- 沒有執行瀏覽器，因此無法由本盤點證明每條 selector 是否命中、對比度、hover/focus 可見性、斷點實際版面、modal 疊層或 `prefers-reduced-motion` 的整體效果。
- 未做完整 HTML class/id 與 CSS selector 的解析器級交叉比對；文字搜尋不能證明某 selector 未使用。
- 遠端或使用者環境注入的元素／樣式、Travian 實際頁面和瀏覽器原生下拉選單外觀未確認。
- 任何疑似舊色、舊 class、孤立宣告或未找到靜態 DOM 的動態 selector，均須先由瀏覽器 DOM／使用情境確認，不列為可刪除項目。


### V592 responsive cascade cleanup and training preview declutter

- 範圍：`css/30-responsive-and-surface-overrides.css`；擴充 PostCSS audit，列出同一 selector／at-rule context 的後續遮蔽宣告候選，不把不同值或不同 media context 當成可刪項目。
- 移除 35 個可證明後段仍以相同 selector、相同 at-rule context、相同 property/value 覆蓋的宣告；其中 2 個為 `!important`、7 個為 HEX literal。保留後段贏得 cascade 的宣告、其餘不同值的歷史樣式，以及所有斷點差異。
- Punch UI 新增隱藏訓練智慧貼上預覽的原始村莊摘要、資源卡、六欄訓練倒數、全部村莊表格與附註；不移除解析資料或狀態，並保留村莊選擇器與五條生產線實際計算建議。
- V592 預估 CSS QA：`!important` AST 6,616（V590 6,618，減少 2 個）；散落 HEX 2,782（V590 2,789，減少 7 個）；中央 token HEX 維持 369。隱藏規則沿用既有 Punch selector specificity 與來源順序，不新增 `!important`。最終以 CI 為準。
- 不更動 Punch 色票、既有 breakpoint、selector specificity 或資料計算；QA 與 Playwright 覆蓋隱藏區域與保留的排程功能。

### V593 attack timer page shell canvas correction

使用者截圖確認攻擊計時頁的卡片圓角與間距仍露出深藍底色。根因是 CSS30 的歷史共用 `.tool-page:not(#enemyPage)` 規則仍將整個頁面 shell 填成海軍藍；V592 已將卡片本身調回 Punch，但外層間距仍透出舊底板。
只將 `.tool-page:not(#enemyPage)` 共用藍底規則排除 `#attackTimerPage`；讓較早已存在的頁面透明規則生效，顯示全站 Punch 深棕色 body canvas。卡片、GetterTools 面板、貼上目標及按鈕樣式均不改。
新增 Playwright computed-style 回歸，確認攻擊計時頁 shell 的 `background-image:none`、`background-color:transparent`；QA 另確認共用藍底 selector 已排除該頁。
本批僅修改一個 selector 條件，沒有新增 CSS 宣告、色碼或 `!important`；V592 債務量測維持 6,616／2,782／369。
