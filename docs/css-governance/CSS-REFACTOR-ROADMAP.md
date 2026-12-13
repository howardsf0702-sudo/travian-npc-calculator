# CSS Refactor Roadmap

本路線圖只規劃後續工作。本階段不執行任何 HTML/CSS/JS/設定變更；Punch 視覺保持基準，無用途證據的舊規則不刪除。

## Phase 0 — 固定基線與證據

- 確認正式 Pages 網址、分支/發布來源、實際 Punch 畫面及支援裝置寬度；本地目錄未含 Git metadata，需由 repository owner/部署設定確認。
- 以 CSS parser 輸出每個 selector/declaration、at-rule ancestry、specificity、`!important`、重複 selector/屬性及 token 引用；保留當前數字與版本。
- 建 browser screenshot 基線：首頁及每頁初始、錯誤、結果、展開、modal、手機狀態；同時登錄字型、圖片及網路資源。
- 更新過時 V538/V539 CSS 記錄和 QA 數據時保留歷史值、計算方法及日期。

**完成條件：** 有可重現的 CSS inventory、實際 Punch 截圖和明確部署來源；`!important` 現況差異已有解釋。

## Phase 1 — 主題契約與覆蓋清冊

- 由 `50-theme-tokens.css` 盤點現行 Punch semantic token 和歷史 alias，繪製 alias → semantic mapping；列出 raw color、inline style、JS 動態顏色與資產例外。
- 採用 `CSS-DESIGN-TOKEN-SPECIFICATION.md` API 作為提案，逐一映射現行 Punch 值；先對照值，不調色。
- 完成 coverage matrix 各列的 DOM selector、樣式 owner、互動狀態、viewport、截圖與檢查人。
- 設定 cascade/layer 和命名規範提案，暫不移動規則。

**完成條件：** 每個頁面與動態元件有 owner、主題 token 映射或有理由的例外；Punch 無視覺差異。

## Phase 2 — 低風險入口治理

- 建 CSS lint/QA 報告：token 引用、禁止新增未登錄硬編碼顏色、`!important` 新增預算、未定義 token、樣式資產引用、HTML/JS 元件 selector 對照。
- 把新增功能要求導入 semantic tokens；對新元件優先建立共用按鈕、欄位、卡片、表格、狀態和浮層 contract。
- 對 inline / JS style 先分類，優先處理主題顏色和狀態；保留必要的 runtime 幾何值。

**完成條件：** 新增 CSS 不再擴張 legacy debt；QA 有可檢查的例外清單和明確報告。

## Phase 3 — 元件級整理（逐批 PR）

順序建議：共用輸入/按鈕與 tab → 卡片/表格 → 首頁/儀表板 → NPC/村莊貼上 → 綠洲 → 訓練/敵村 → 突襲/波次 → 戰報/回憶錄/玩家檔案 → 雲端 modal/備份流程。

每批流程：selector 依賴盤點 → 對映 token → 規則搬移/合併（若有明確等價證據）→ computed style 比較 → desktop/mobile 截圖 → hover/focus/disabled/success/error 測試 → 人工審核。不得以 selector 未出現在靜態 HTML 為唯一刪除依據。

**完成條件：** 該元件沒有未解的嚴重 diff；改動只影響預定範圍；全站 Punch 回歸通過。

## Phase 4 — 覆寫與 `!important` 分批降債

- 先記錄每個重要宣告的用途、被壓制規則、重要性來源及依賴它的視圖。
- 只處理可證明被相同 selector/property/at-rule 的後續宣告完全取代，或更清晰 cascade 層已等價承接的個案。
- 每批記錄減少數量、仍保留原因與視覺 diff；不得設「清零」目標。
- 待分層穩定後再決定是否搬移 stylesheet/建立 cascade layers；若導入 layers，先測試未分層 inline/important 對 cascade priority 的影響。

**完成條件：** 覆寫鏈更短且有證據，保留下來的 `!important` 都有理由；Punch 視覺與狀態不變。

## Phase 5 — 未用候選與主題切換驗收

- 以 selector coverage 與實際各狀態 DOM 樣本產生候選，再由功能 owner 確認使用情境。用途未知者繼續標記待確認。
- 若產品確實需要多主題，實作主題選擇器和持久化之前先補所有功能/狀態的第二主題設計與驗收；本階段只規劃，未授權實作。
- 用同一 coverage matrix 完整驗 Punch 與候選主題的對比、focus、狀態、圖像、 responsive 和浮層。

**完成條件：** 所有 feature/state/viewports 都有驗收證據，沒有任何頁面依賴舊 token 偶然值；無法確認的項目明列，不宣稱已完成。

## 風險控管與回退

- 每批限制在一個共用元件或一個功能模組，保存差異前後截圖和 token mapping。
- 高風險項（全域背景/文字、表單、cascade order、media query、modal）獨立變更，不與色票調整混在同一批。
- 任何 Punch regression 即回退該批，不靠新增更多 `!important` 隱藏差異。
- 本文件與其他四份均為治理計畫，不代表核准實作或刪除舊樣式。
