# CSS Theme Coverage Matrix

目的：切換主題定義時，逐個頁面／元件驗收 Punch 外觀仍完整，再用同一覆蓋清單驗收其他主題。現有目錄沒有瀏覽器 computed-style / screenshot 證據；因此「來源」欄是程式碼落點，「狀態」均為**靜態盤點，視覺待驗證**。不得把未被靜態掃描到視為沒有樣式。

狀態代碼：`S` 靜態 DOM 可見；`D` JS 動態產生或變更；`?` 具體視覺／用途待瀏覽器確認。每一列檢查：背景、文字、邊框、按鈕、輸入、狀態、陰影、圖示及手機/桌機；列出例外者除外。

| 區域 | DOM / 樣式來源 | 檢查範圍 | 初始狀態／待確認 |
|---|---|---|---|
| 首頁、品牌區與主導覽 | `index.html:1-326`；`10`、`30`、`40`、`60` | 頁面背景、hero 圖片/漸層、標題文字、導覽 tab/button、hover/focus/active、折疊狀態、手機堆疊。 | S；Punch 覆寫集中於 `60`；theme-color meta 獨立於 CSS。手機外觀待驗證。 |
| 個人統計／戰況儀表板 | `index.html:269-295`；`js/20-command-center.js`、`23`、`24`；`60` | 面板、指標卡、狀態 badge、最近戰報、刷新按鈕、折疊／展開、數字及陰影。 | S+D；內容和按鈕位置由 JS 調整。空資料/大量資料狀態待驗證。 |
| NPC 資源計算 | `index.html:375-445`；`js/11-toolkit-core.js`；`25`；`00`、`20`、`30`、`40`、`60` | 卡片層級、資源欄、兵種列/勾選、主題欄、goal 模式、計算/重設、錯誤/結果表、歷史恢復、記憶勾選、捲動定位。 | S+D；兵種列、歷史、結果是動態 DOM。focus、disabled、長表格手機橫向捲動待驗證。 |
| 村莊資料貼上 | `index.html:387-398`；`js/26-travian-village-paste-parser.js`；`60` | 文字區、清除按鈕、status success/warning、預覽中的村莊/資源/產量/兵力、hidden 狀態；貼上成功後畫面捲動。 | S+D；preview `innerHTML` 動態建立並 escape 文字。長預覽/無法解析狀態待驗證。 |
| 綠洲收益及派兵計算 | `index.html:446-499`；`js/11b`、`11c`、`11d`、`01`；`10`、`30`、`60` | 野怪輸入列、座標/部族選擇、計算結果、建議方案、損兵及安全狀態、派兵按鈕、90 分鐘提醒、圖片/背景、混合方案說明。 | S+D；野怪與方案動態呈現。混合估算標示、確認對話框及手機結果卡待驗證。 |
| 敵村人口監控 | `index.html:751-776`；`js/12-enemy-population-monitor.js`；`20`、`30`、`60` | 表單、人口趨勢、時間區間、列表、刪除/清空按鈕、空/錯誤狀態、手機欄位排列。 | S+D；監控列動態生成。大量村莊與圖表/表格寬度待驗證。 |
| 兵力訓練 | `index.html:777-814`；`js/13-training-calculator.js`；`25`；`20`、`30`、`40`、`60` | 兵種/數量列、庫存欄、模板輸入與列表、加列/計算、資源足夠/不足、歷史、匯入 NPC 結果及清空狀態。 | S+D；列/模板/計算結果均可變。焦點、disabled、模板上限及手機資源格待驗證。 |
| 波次計算 | `index.html:735-750`；`js/14-fake-wave-calculator.js`；`17`；對應 `30`/`60` 覆寫 | 頁面隱藏/顯示、真假波標記、兵種列、結果、錯誤及狀態 badge、計算按鈕。 | 靜態頁 `hidden`；D。是否可由導覽／突襲頁開啟及狀態樣式待瀏覽器追蹤。 |
| 突襲排程／抵達計時 | `index.html:617-734`；`js/17-attack-timer.js`；`js/14`；`30`、`40`、`60` | 來源/目標座標、日期時間、伺服器/國家模式、波次分組、真假波、任務儲存、國旗、換算結果、錯誤和 focus。 | S+D；國旗為 inline SVG data URI，波次/任務動態建立。時區日期與窄螢幕長表待驗證。 |
| 綠洲戰報資料庫 | `index.html:572-612`；`js/18-oasis-battle-database.js`；`data/oasis-battle-reports-v287.js`；`60` | 匯入/匯出、資料庫狀態、指標、預覽、表格、空/錯誤/安全備份/覆蓋確認、storage fallback。 | S+D；資料量可達數百筆。模態/confirm、長列表效能與手機表格待驗證。 |
| 戰役回憶錄 | `index.html:500-533`；`js/19-battle-memoir.js`；`20`、`30`、`60` | 貼上/匯入/匯出、解析預覽、戰役群組、雙方兵力 chips、刪除確認、空/錯誤狀態。 | S+D；彙整與預覽動態生成。多戰報、長名稱和手機版群組待驗證。 |
| 玩家檔案 | `index.html:347-374`；`js/21-player-profile.js`；`60` | 個人摘要、排名、人口、村莊表、介紹、歷史、JSON 匯入/匯出、錯誤/覆蓋確認。 | S+D；表格/快照動態生成。無村莊、長文字與確認視窗待驗證。 |
| 雲端同步 | `index.html:298-345`；`js/10-cloud-sync.js`；Supabase SDK 外部載入；`60` | 登入 modal、email/password input、登入/登出、同步按鈕 disabled、狀態/error、統計、手機唯讀、初始化/衝突操作。 | S+D；status 直接改 color/display。Modal focus、錯誤對比、載入失敗及手機狀態待驗證。 |
| 備份與匯入匯出 | `index.html:306` 等；`js/22`，`18`、`19`、`21` | 下載按鈕、檔案選擇、成功/失敗文字、覆蓋/刪除確認、下載期間狀態。 | S+D；多處使用瀏覽器原生 `confirm`/file input。自訂 CSS 覆蓋不到原生對話框，待確認。 |
| 共用卡片、表格、按鈕、欄位、tab | `00`、`20`、`30`、`40`、`50`、`60` | surface elevation、文字階層、邊線、主要/次要/危險按鈕、hover/active/focus/disabled、表格奇偶/選取、placeholder。 | 多層宣告均存在；所有互動狀態需鍵盤、觸控與對比驗收。 |
| 共用下拉選單／Popover／Tooltip／Toast | HTML select、JS `title`、狀態提示與多處提示區 | 原生 select、`title` tooltip、status/live region、確認視窗及浮層 z-index/焦點。 | `?` 未找到一套統一自訂 Popover/Toast 元件契約；勿假設所有提示皆由 CSS 控制。逐個互動確認。 |
| 圖示、資源與裝飾 | `assets/images/MANIFEST.json`、HTML `<img>`、`01`、`11d`、CSS pseudo/background | 資源 SVG、野怪 PNG、品牌/紀念/綠洲 WebP，色彩語意、尺寸、暗底對比、載入/缺圖、裝飾 glow/shadow。 | 資產 manifest 有尺寸/hash。資源圖示是語意/品牌還是主題資產需逐項分類。 |

## 每次主題驗收必測狀態

每個可互動列至少走過：初始、hover（有 hover 裝置時）、keyboard focus、active/selected、disabled、成功、警告、錯誤、空內容、長內容。每個頁面至少 desktop 寬、tablet 斷點附近、mobile 窄寬；模態另測 Escape、焦點進出與背景捲動。無該狀態時記錄「不適用」和理由，而不是略過。
