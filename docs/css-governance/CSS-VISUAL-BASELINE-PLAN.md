# CSS Visual Baseline Plan

本文件規劃 Punch 主題視覺驗收；**本輪沒有宣稱已通過瀏覽器測試**。不改主題、不調色。所有 screenshot 在同一瀏覽器版本、縮放 100%、資料 fixture、字型、viewport 和登入狀態下命名保存，並附 build version。

## 現有測試環境盤點

- QA runner 是 `npm run qa` / `npm test`（後者 alias），GitHub workflow `.github/workflows/quality-check.yml` 在 Ubuntu/Node 22 執行靜態 QA。它不是 browser screenshot 或 Playwright test。
- `package.json` 沒有 `dev`/`preview` script，repo 未見 Playwright、Puppeteer、WebDriver 或視覺回歸套件/lockfile；因此沒有可直接執行的瀏覽器驗收命令。
- 本次應用盤點顯示 Microsoft Edge 已安裝並在使用者工作階段運作，但 CUA browser provider 只列出 IAB/MCPApps；嘗試連結 Edge 視窗時 helper 回報 “foreground window did not report a process id”。Google Chrome 登錄為未執行。故本輪未能操作頁面、取得實際畫面或 computed style。
- 本地以 `file://` 開啟不是可靠方式：`00-pwa-auto-update.js` 會 fetch version.json，瀏覽器 file origin 可能封鎖 fetch；雲端 SDK/登入也需網路。建議在使用者可控、與 Pages 相同路徑基底的本機 HTTP preview 上人工驗收，或未來另行核准建立自動化 preview/test harness。當前 package 沒有提供 preview server。

## Viewport 基準

固定以下尺寸（CSS pixel，device scale factor 1；實機另測）：

| 類別 | Viewport | 重點 |
|---|---|---|
| 桌機 | 1440×900、1280×800 | 完整內容寬度、hero、兩欄/多欄卡片、表格、modal 寬度。 |
| 平板 | 1024×768、768×1024 | 斷點過渡、橫/直向、工具 tab 捲動與卡片重排。 |
| 手機 | 390×844、360×800 | 單欄、觸控尺寸、鍵盤彈出、橫向表格、固定/浮動元素及長文字換行。 |

實際 breakpoints 從 CSS parser inventory 取得；上述尺寸是驗收樣本，不宣稱等於既有 media query 切點。另在每個切點前後 ±1 CSS px 檢查 breakpoint 跳變。

## 頁面與狀態基準集

使用 `CSS-COMPONENT-COVERAGE-MATRIX.md` 全部 46 個元件群組作頁面清單，至少覆蓋：

1. 首頁/hero、個人統計與儀表板、快捷卡、導航/排序。
2. NPC 頁、兩種資源模式、村莊貼上 parse 成功/失敗、NPC 計算結果/空結果/歷史。
3. 綠洲輸入、野怪動態列、三種方案與派兵警告；模擬 repeat alert，不實際向遊戲發兵。
4. 敵村列表、訓練器、模板、庫存充足/不足、波次計算、突襲計時與動態波次。
5. 戰報資料庫、匯入預覽、錯誤/完整覆蓋確認、安全備份、回憶錄列表/搜尋/空狀態、玩家檔案。
6. 雲端登入 modal 的未登入、錯誤訊息、登入中/disabled（不提交真實憑證）；備份匯入/匯出與原生檔案/confirm UI。
7. 實用網站、所有共用按鈕/欄位/卡片/表格/狀態提示及 `<details>` 下拉/折疊。

每個 component row 在 D/M/tablet 至少驗初始及適用互動狀態；密集資料使用固定假資料，並另測空資料、長文字、最大合理列表。浮層記錄 stacking context、遮罩、scroll lock、Escape、焦點進入/返回、窄螢幕內可捲動。

## 互動狀態清單

逐一對有互動的控制測試：

- Hover：僅適用有 hover 指標設備；觸控不得依賴 hover 才看得到功能。
- Focus：Tab/Shift+Tab、select/input/button/link、modal 內焦點順序；焦點環明顯且不被 overflow 裁切。
- Active/Selected/Expanded/Checked：導覽 tab、模式切換、兵種 checkbox、details、篩選/排序、拖曳排序。
- Disabled/Busy：同步、計算、派兵按鈕；與普通按鈕有非顏色單一線索的差別。
- Success/Warning/Error：村莊匯入、計算驗證、同步、戰報 parser、資源不足/安全警告；文字、圖示、前景/底色對比均可辨識。
- Reduced motion：系統偏好開啟時檢查 smooth scrolling、動畫和 transition 的替代效果。

## 人工操作程序

1. 在 Edge 手動啟動本機 HTTP preview 或正式 Pages URL；確認版本為 V545 並記錄 URL/commit/build。避免使用使用者真實雲端資料，採備份副本或匿名 fixture。
2. 對每個 viewport 先截初始頁面，再逐頁切換；按矩陣依序執行互動。外部連結、登入、真實出兵和資料覆蓋不執行。
3. 以鍵盤驗 focus/disabled；以觸控模擬或手機實機驗不依賴 hover 的操作。每張圖記錄 viewport、狀態、資料條件及 expected/actual。
4. 對比基線：版面/字型/色彩/邊框/陰影/圖示/裁切、scroll、狀態對比。新主題調色不在本輪；Punch 差異須先判定是否原有 rendering variance。
5. 記錄結果：Pass / Fail / Blocked；任何 Blocked 寫明設備、步驟、錯誤及待誰處理。QA 靜態 pass 不能替代視覺 pass。

## 自動化前置需求（未執行）

若之後要自動化，需核准加入可重現的本地 static server、Playwright 或同等 browser runner、鎖定依賴與 screenshot storage/比較規則；另外提供測試 fixture、Supabase mock/隔離帳號和 IndexedDB reset 流程。需確保 test harness 不清理使用者資料、不發真實 Travian 出兵、不觸發雲端覆蓋。這些均不在本階段執行。

## 本輪驗收狀態

- 瀏覽器操作：Blocked（Edge 存在，但 CUA 無法附加 window；無可用專案 browser runner）。
- Punch 截圖、computed style、響應式/互動結果：未取得。
- 所有頁面與元件視覺驗收：未執行，不得標示通過。
- 所需人工環境：Microsoft Edge 可用工作階段 + 本機 HTTP preview 或 Pages URL + 測試 fixture + 依矩陣逐 viewport/狀態操作及截圖。
