# CSS Component Coverage Matrix

盤點日期：2026-12-13。這是以 `index.html` 靜態 DOM、JS 文字搜尋（`innerHTML`、`createElement`、class/style 寫入）及 CSS token 引用掃描建立的**元件 inventory**，不是 selector parser 或瀏覽器命中率報告。每列的 token 是區域可用的候選色族；沒有 selector-level CSS parser/computed style，故不宣稱該元件實際命中的每一 token。視覺均未經瀏覽器確認。

欄位縮寫：D/M=桌機/手機；狀態依序列出原始碼可見或應驗收的狀態。主題風險：高=核心表面/大量狀態覆寫，中=局部元件/圖片，待確認=靜態資料不足。表內元素在沒有對應 JS 時標為靜態 DOM。

| # | 功能頁／元件 selector（HTML） | CSS 樣式來源 | JS 動態來源 | 顏色與 token（靜態可知範圍） | 互動狀態 | D/M | 主題切換風險 | 瀏覽器確認 |
|---:|---|---|---|---|---|---|---|---|
| 1 | 首頁品牌 hero `.brand-hero`, `.punch-memorial-art`, `.punch-memorial-signature` | 10、30、60 | 24 控制首頁入口；圖片靜態 | Punch brand/memorial/page、背景圖、overlay gradient/shadow | 靜態、連結/按鈕 focus | 是/是 | 高；品牌圖及文字對比 | 是 |
| 2 | 首頁快捷卡 `#v494-battle-toggle`, `#v494-cloud-jump`, `.v494-feature-card` | 40、60 | 24 toggle、class `v494-open` | accent、panel、brand glow | hover/focus/expanded | 是/是 | 中 | 是 |
| 3 | 儀表板 `#ttCommandCenter`, `.tt-command-head`, `#ttDashboardRefresh` | 40、60 | 20 填值、23 移動刷新按鈕 | command/panel/text/accent、button gradient | hover/focus/refresh/expanded | 是/是 | 高；高 specificity 覆寫 | 是 |
| 4 | 儀表板 metric `.tt-command-metrics`, `.tt-command-metric` | 60 | 20 更新數值 | surface/text/muted/border | 空資料/有資料 | 是/是 | 中 | 是 |
| 5 | 戰績 `.tt-achievements`, `.tt-achievement-card.attack/.defense/.demolish/.casualties` | 60 | 20 計算值 | semantic/category colors、surface | 正常/零值 | 是/是 | 中；類別色不可混成單一 accent | 是 |
| 6 | 最近戰報 `#ttLatestReport`, `#ttDashboardStatus` | 60 | 20 innerHTML 更新文字 | surface/text/status | 空/有戰報、錯誤 | 是/是 | 中 | 是 |
| 7 | 雲端控制列 `#v288-cloud-bar`, `#v288-push`, `#v288-pull`, `#v288-logout` | 30、60 | 10 變更 disabled、status | accent/surface/status | disabled、登入/登出、成功/錯誤 | 是/是 | 高；JS 狀態與文字色 | 是 |
| 8 | 自動同步 label/input `#v306-auto-sync-wrap`, `#v306-auto-sync` | index inline style、30/60 | 10 設定同步行為 | `--tt-theme-border/surface/accent` inline 使用 | checked/focus/disabled | 是/是 | 高；inline token 已存在但狀態不明 | 是 |
| 9 | 登入 modal `#v288-auth-modal`, `#v288-auth-card`, `.v288-actions` | 30、40、60 | 10 顯示/隱藏、狀態訊息 | surface/text/border/shadow/status | open/close/focus/error/disabled | 是/是 | 高；focus trap、z-index | 是 |
| 10 | 共用工具 tab `.tool-tabs`, `.tool-tab[data-page]` | 00、30、40、60 | 11d 改 active；拖曳排序 | surface/accent/border/text | active/hover/focus/drag | 是/是 | 高；導航層級和窄螢幕 | 是 |
| 11 | 玩家檔案 hero `.player-profile-hero`, `#ppHeroName`, `#ppHeroPopulation` | 30、60 | 21 填值 | brand/text/accent/status | 空/有資料 | 是/是 | 中 | 是 |
| 12 | 玩家資料輸入 `.pp-section`, `#ppRawPaste`, `#ppParseBtn`, `#ppImportFile` | 30、60 | 21 parse/import/export/status | surface/input/text/accent/status | focus/parse/error/success/hidden file input | 是/是 | 中 | 是 |
| 13 | 排名卡 `#ppRankPopulation`, `#ppRankAttack`, `#ppRankDefense`, `#ppHeroLevel` | 30、60 | 21 更新欄位 | page panel/text/accent | 無資料/已解析 | 是/是 | 中 | 是 |
| 14 | 村莊表 `#ppVillageRows`, `.pp-village-table` | 30、60 | 21 innerHTML rows | page row/border/text | 空/多筆/排序 | 是/是 | 高；手機表格 | 是 |
| 15 | 玩家 bio/history `#ppBioDisplay`, `#ppHistory` | 30、60 | 21 innerHTML | page surface/text/border | 空/長文字/多筆 | 是/是 | 中 | 是 |
| 16 | NPC 部族 selector `#tribe`, `.tribe-select` | 00、30、60 | 11 core rebuilds unit rows | input/text/border/accent | focus/change/invalid | 是/是 | 中；原生 select | 是 |
| 17 | NPC 村莊匯入 `.npc-village-import`, `#npcVillagePaste`, `#npcVillageClearBtn` | 40、60 | 26 paste/clear/status | page surface/text/border/status | focus/paste/success/warning/hidden preview | 是/是 | 高；動態預覽、捲動 | 是 |
| 18 | NPC parser preview `#npcVillageParsePreview`, `.preview-heading`, `.preview-muted` | 40、60 | 26 renderPreview innerHTML | page text/status/row tokens；精確宣告待 parser | hidden/show/long content | 是/是 | 高 | 是 |
| 19 | NPC resources `.resource-field`, `#grain/#wood/#clay/#iron` | 00、30、60；部分 label inline | 11 core 計算；26 設 wood/clay/iron | input/page/resource glyph、muted/accent inline | focus/invalid/remember | 是/是 | 高；NPC 米特別規則 | 是 |
| 20 | NPC production `#npcProductionSection`, `#units`, `.unitrow`, `.check/.name/.w/.c/.i/.t` | 00、20、30、40、60 | 11 core createElement/innerHTML/sort rows | surface/input/border/accent；cost/status 文字 | selected、fixed、focus、重排 | 是/是 | 高；動態 class 與列數 | 是 |
| 21 | NPC strategy `#npcGoalCard`, `#npcGoalMode`, `#npcGoalSettings`, `#npcGoalUnit`, `#npcGoalShare` | 30、40、60 | 11 更新 hidden/option/disabled | page surface/input/text/status | hidden/show/disabled/focus/change | 是/是 | 高 | 是 |
| 22 | NPC 計算/結果 `#calc`, `#reset`, `#status`, `#result` | 00、20、30、40、60 | 11 disabled/text、結果 innerHTML/scroll | button/status/page tables/accent/semantic results | busy/disabled/error/success/result | 是/是 | 高；結果表和 autoscroll | 是 |
| 23 | NPC 歷史 `#npcHistory`, `.npc-history-item`, `.npc-history-restore`, `#clearNpcHistory` | 30、40、60 | 11 render history、display style、click | surface/border/text/status/danger | 空/有資料/restore/clear | 是/是 | 高；確認 Punch 修正 selector 實際命中 | 是 |
| 24 | 綠洲資料基準 `<details.oasis-data-basis>`, `summary` | 20、30、60 | 無特定動態樣式（HTML details） | surface/text/border/accent | open/closed/focus | 是/是 | 中；原生 disclosure | 是 |
| 25 | 綠洲貼上 `.oasis-paste-box`, `#oasisPaste`, `#oasisClipboardPaste`, `#oasisClearPaste` | 10、20、30、60 | 11d parse/paste/clear/status | oasis/page/input/accent、背景圖 | focus/paste/clear/error/success | 是/是 | 高；剪貼簿拒絕/手機 | 是 |
| 26 | 綠洲座標/野怪 `.oasisManualBeastInputs`, `#oasisX/#oasisY`, `#beastGrid` | 10、20、30、60；座標 inline styles | 11d renderBeasts/createElement | page tokens、beast PNG、inline layout | hidden/show/focus/selected/clear | 是/是 | 高；動態 icon/count | 是 |
| 27 | 綠洲結果 `#oasisTopResult`, `#oasisParseStatus`, 派兵按鈕/方案卡 | 20、30、40、60 | 11d calc/result、11c open window/confirm | semantic success/warning/danger、accent、unit artwork | empty/warning/safe/unsafe/confirm/open | 是/是 | 高；損兵色與 safety label | 是 |
| 28 | 敵村頁 `#enemyPage`, `#enemyPaste`, `#enemyParse`, `#enemyClearPaste`, `#enemyStatus`, `#enemyParsedPreview`, `#enemyOverview`, `#enemyWatchlist`, `#enemyList`, `#enemyDeleteAll` | 00、30、60 | 12 dynamic preview/overview/watchlist/list/delete | page/table/status/danger | empty/focus/parse/add/delete/warning | 是/是 | 高；大量村落/表格與 inline textarea styles | 是 |
| 29 | 訓練模式切換 `.resource-center-switch`, `.resource-mode-btn[data-resource-mode]` | 30、40、60 | 25 createElement/innerHTML、active/aria-pressed/style.display | accent/surface/text/border | active/pressed/focus/hidden panel | 是/是 | 高；JS inline display | 是 |
| 30 | 訓練列 `#trainRows`, `.train-multi-row`, `.train-tribe`, `.train-unit`, `.train-count`, `.train-remove` | 20、30、40、60 | 13 createElement/template innerHTML | input/page/accent/danger | focus/change/remove/disabled | 是/是 | 高；動態欄位與行數 | 是 |
| 31 | 訓練庫存 `#trainStockPanel`, `#trainStockWood`, `#trainStockClay`, `#trainStockIron`, `#trainStockCrop`, `#trainStockClear` | 30、60 | 13 LocalStorage load/clear/render | resource tokens/glyph/status | focus/input/clear | 是/是 | 高；米和 NPC budget 分離 | 是 |
| 32 | 訓練模板 `#trainTemplatePanel`, `#trainTemplateList`, `.train-template-item`, apply/delete | 30、40、60 | 13 renderTemplates innerHTML | surface/border/accent/danger | empty/apply/delete/limit/focus | 是/是 | 高；動態列表 | 是 |
| 33 | 訓練結果/歷史 `#trainResult`, `.train-current-card`, `.train-history-card` | 30、40、60 | 13 renderCurrent/renderHistory innerHTML | success/shortage/page surfaces/charts | 足夠/不足/empty/scroll | 是/是 | 高；四資源狀態色 | 是 |
| 34 | 波次 bridge `#fakeWavePage`, `#fakeWaveTargets`, `#fakeWavesPerTarget`, `#realWaveTargets`, `#realWavesPerTarget`, `#realFollowClubPerWave`, `#realFollowCatPerWave`, `#fakeWaveClubAvailable`, `#fakeWaveCatapultAvailable`, `#fakeWaveResult`, `#fakeWaveCalc`, `#fakeWaveReset` | 20、30、40、60 | 14 template/result; 17 calls allocation | true/fake wave tokens、status | hidden/show/focus/true/fake/error | 是/是（但靜態 hidden bridge 是否面向使用者待確認） | 高；隱藏頁與 JS 動態狀態 | 是 |
| 35 | 突襲輸入 `#attackTimerPage`, `#atk*`, `#rememberAtk*` | 20、30、40、60 | 17 remember/load/date helpers | page/input/status/accent、flag SVG | focus/checked/invalid/remember | 是/是 | 高；date/time/localization | 是 |
| 36 | 突襲波次/國家時間 `#atkResult`, `#atkCountryList`, `#atkCountryResult`, `#attackWaveSummary`, `#atkWaveAllocationStatus`, `.attack-table`, `.attack-type-btn.true/.false`, `.attack-send-countdown.is-imminent`, `.attack-row-wave-plan.fake/.real/.pending`, `.attack-send-row-btn` | 20、30、40、60 | 17 innerHTML rows/groups, inline per-row type style, countdown class toggle, `__travianRestoreAttackTasks` | true/fake/wave/status/flag/category colors | success/error/empty/imminent/disabled/expanded | 是/是 | 高；動態 row、內嵌波次樣式和時區狀態 | 是 |
| 37 | 綠洲戰報 parser/preview `#obdRawInput`, `#obdParseBtn`, `#obdPreview`, `#obdParseStatus` | 20、30、60 | 18 preview/status innerHTML | page/status/text/border | focus/parse/error/success/hidden | 是/是 | 中高 | 是 |
| 38 | 戰報資料庫 head/actions `#obdExportBtn`, `#obdImportMode`, `#obdImportFile` | 20、30、60 | 18 file input, export, confirm | button/input/status | focus/disabled/import mode/confirm | 是/是 | 中高；原生 file/select/dialog | 是 |
| 39 | DB integrity/cleanup `#obdStorageStatus`, `#obdIntegrityStatus`, `#obdBadRecordCleanup` | 30、60；cleanup inline style | 18 style display/status/disabled | status tokens; cleanup amber inline literal | loading/ok/warning/error/disabled | 是/是 | 高；Inline style 与狀態對比 | 是 |
| 40 | DB metrics/records/backup `#obdMetrics`, `#obdRecordList`, safety backup controls | 20、30、60 | 18 dynamic render/backup | page surface/status/semantic states | empty/loading/success/error/confirm | 是/是 | 高；可能大量記錄 | 是 |
| 41 | 戰役回憶錄輸入 `.memoir-input-card`, `#memoirRaw`, `#memoirParseSave`, `#memoirPreview` | 20、30、60 | 19 parse/preview innerHTML | legacy raw aliases、status、danger | focus/parse/preview/error | 是/是 | 高；舊色曾有重要覆寫 | 是 |
| 42 | 回憶錄館 `#memoirMetrics`, `#memoirSearch`, `#memoirSort`, `#memoirList`, `#memoirEmpty` | 20、30、40、60 | 19 innerHTML/render/filter/delete | result semantics/page tokens/legacy colors | search/sort/empty/delete confirm | 是/是 | 高；長卡片、戰役分類 | 是 |
| 43 | 實用網站 `.useful-links-grid`, `.useful-link-card` | 30、60 | 靜態外連 | page surface/text/accent、icons | hover/focus/active | 是/是 | 中；連結可見性 | 是 |
| 44 | 備份完整匯出 `#v301-export-all` | 30、60 | 22 產生下載 blob | button/status | hover/focus/download failure | 是/是 | 中 | 是 |
| 45 | 共用輸入/按鈕/卡片/表格 `.card`, `input`, `select`, `textarea`, `button`, `.scroll` | 00、30、40、60 | 多模組按 class/status 改變 | global `--tt-theme-*`, `--tt-raw-color-*`, semantic state | hover/active/focus/disabled/invalid | 是/是 | 極高；全站基礎 | 是 |
| 46 | 共用提示/浮層 `role=dialog`, `[role=status]`, `[aria-live]`, `<details>`, `title` | 20、30、40、60；部分原生 UI | 各模組文字/display 更新；原生 confirm | surface/text/status/shadow/stack，實際 owner 待核 | open/close/focus/live/error/success | 是/是 | 高；z-index/focus/原生外觀未完整確認 | 是 |

## 需求核對附錄：派兵提醒與資源同步

| 項目 | 目前原始碼可確認行為 | 需求核對 | 視覺／功能驗收 |
|---|---|---|---|
| 重複出兵提醒 | `js/11c-oasis-dispatch.js:26-27` 為 `90 * 60 * 1000`，同座標 90 分鐘內再次開派兵頁時 `confirm` 提醒；按確定仍可繼續。QA `check-project.mjs:243` 也固定檢查 90 分鐘。 | 本次需求目標 1 小時（60 分鐘），現值多 30 分鐘，**不符合目標；本輪不修改**。須確認新規則是否仍為提醒而非鎖定。 | 驗證 59:59、60:00、跨分頁/村莊、localStorage 清理、confirm 繼續/取消及時鐘偏移。 |
| 村莊貼上帶入 | `26` 只將 wood/clay/iron stocks 寫入欄位並觸發事件；crop 只進 preview，NPC grain 不自動寫入。 | 明確保留 NPC 米手動輸入。確認這三項資源在兩種模式是否共用同一欄位。 | 需實測 paste 成功、缺欄/parse fail、grain 欄記憶。 |
| 使用 NPC 計算 | `11` 計算成功時把 tribe/g/w/c/i 存在 `travian_inputs`。`10-cloud-sync.js` allowlist 含 `travian_inputs`；同步是否每次自動上傳受登入/auto sync/conflict 控制。 | 核對 NPC 輸入/結果要同步哪些欄位、時機、哪些裝置可寫。不得與訓練庫存合併。 | 確認欄位及 LocalStorage/雲端狀態。 |
| 不使用 NPC、直接訓練 | `13` 訓練庫存使用獨立 key `travian_training_available_resources_v1`；輸入時寫入，計算後清零並 removeItem。雲端 allowlist 含該 key。 | 核對「不使用 NPC」時是否應只用訓練庫存、計算後是否仍清除、跨裝置同步是否符合預期。 | 需檢查 clean-after-calc、雲端同步競態和重新整理行為。 |
| NPC 結果匯入訓練器 | `13` 有 `window.__travianImportNpcPlan`，會讀 `payload.available` 回填訓練庫存並切換模式；靜態搜尋 HTML/JS 未找到呼叫端。`25` 僅建立模式切換器。 | NPC→訓練匯入是否仍屬產品需求待確認；目前函式存在但呼叫鏈未由靜態原始碼證實。 | 在瀏覽器確認有無隱藏入口/版本殘留，並確認木泥鐵糧的結轉規則。 |

## 覆蓋率口徑

- 文件 inventory：上述 46 個元件群組均有列出所需欄位；因此**文件欄位覆蓋率 46/46=100%**，但不是所有細粒度 DOM 節點或實際 CSS 命中率。
- 實際 CSS selector-to-DOM 覆蓋率：未取得；缺 CSS parser 與 browser computed-style automation。
- 主題視覺/互動驗收率：0 個元件有本輪新增的瀏覽器驗收證據；全部 46 群組仍需 browser confirmation。這表示「本輪未驗證」，不表示先前版本沒有驗收。
