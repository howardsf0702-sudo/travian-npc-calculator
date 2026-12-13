Travian Toolkit V537 — NPC Result & History Warm-Theme Fix
=========================================================

本版根據 V536 的兩張新截圖，只修正兩處 Punch Memorial 暖色主題遺漏：
1. NPC 計算頁「生產結果」與「最後資源」表格的奇偶列背景，直接對 td 設定暖木色，避免舊版全站 tbody zebra 規則覆蓋成藍色。
2. NPC 最近計算紀錄的每筆標題列、兵種摘要列及明細區，明確套用暖咖啡／胡桃木色。

不修改 JavaScript 功能、NPC 計算公式、綠洲模型、派兵規則、IndexedDB、Supabase 或 543 筆預載戰報。

部署方式
--------
1. 解壓縮 ZIP。
2. 打開 GitHub-upload 資料夾。
3. 全選其中所有檔案與資料夾，拖曳至 GitHub repository 根目錄並覆蓋同名檔案。
4. 保留原本 repository 的 manifest.webmanifest（本 ZIP 不包含它）。
5. Commit changes，等待 GitHub Pages 部署成功。
6. 開啟網站並 Ctrl+F5 強制重新整理，檢查 NPC 生產結果／最後資源表格，以及最近 NPC 計算紀錄。

本機 QA
-------
在 GitHub-upload 根目錄安裝 Node.js 22 或更新版本後執行：
  npm run qa

GitHub Actions 也會在 push 到 main、Pull Request 或手動觸發時執行靜態 QA。

QA 範圍與限制
-------------
目前靜態 QA：22 項通過、0 失敗、3 項既有技術債／部署提醒。
此 QA 會檢查 JS 語法、CSS 結構、HTML ID、本地資產、主題變數、核心載入順序、綠洲關鍵規則、戰報包與 V537 新增的兩項視覺回歸規則。

注意：靜態 QA 不等於實際瀏覽器視覺驗收。本版尚未在受限制的瀏覽器環境完成頁面實際渲染驗證；部署後仍應檢查上述兩處畫面。
