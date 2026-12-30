# V629 聯盟作戰：突襲計畫匯出與盟友整份目標自動配對

「突襲計畫」是唯一的作戰計畫來源。指揮官可在突襲計畫自行建立目標，或沿用既有 GetterTools 匯入功能；整理完成後按「匯出至聯盟作戰」。聯盟作戰不再建立或編輯第二份目標／波次計畫，只負責盟友邀請、私人回報、所有保存有效出兵村基本資料的盟友都會自動收到整份共同目標清單；已回報兵量者依實際最慢兵種計算，未回報兵量者一律使用 CATA Time，TS 與神器靴直接沿用常用名單設定，並在私人計畫中標示估算提醒。；不需逐筆指派目標。系統依盟友回報的出兵村座標、兵種數量（含衝撞車與投石車）、競技場與神器靴，判斷此兵力組合中的最慢兵種，為每個目標重新計算發兵時間，並發送至該盟友自己的私人頁。兵量仍只供指揮官概估，不會進行兵力分配、跨任務扣除或超額限制。

## 首次啟用／升級

1. 使用 Supabase 專案管理員帳號開啟 SQL Editor。
2. 若尚未啟用聯盟作戰，先執行 `supabase/migrations/202612190002_travian_operations.sql`。
3. 再執行新增的 `supabase/migrations/202612200001_travian_operation_planning.sql`，加入作戰任務資料與安全發布 RPC。
4. 確認 SQL 成功後，重新整理 GitHub Pages。
5. 已執行過的 migration 不要重複執行；不要執行已移除的 V594 raid-room SQL，也不要重跑 V595 migration。

## 盟友私人回報

每位參與者只透過自己的專屬網址使用，不需要登入 Toolkit。每個出兵村莊回報：
- 出兵村莊座標（x|y），不需要村莊名稱。
- 競技場等級。
- 神器靴種類：無神器靴、大型神器靴（×1.5）、小型／唯一神器靴（×2）。
- 種族及該種族攻擊兵種數量。
- 衝撞車與投石車數量。

這裡的「靴子」是 Travian 神器靴，不是英雄穿戴裝備。不收集英雄是否隨軍，也不收集英雄裝備靴子。

## 指揮官操作流程

1. 使用 Toolkit 上方「雲端同步」登入。
2. 開啟「突襲計畫」，沿用現有 GetterTools 匯入功能貼上完整 GT 任務表，或直接手動建立目標；確認每筆任務有正確的出發村、目標座標、真假波與發兵／抵達時間。
3. 按「匯出至聯盟作戰」。系統會以突襲計畫的固定識別碼建立或更新同一場聯盟作戰，不會每次匯出都建立重複作戰。
4. 開啟「聯盟作戰」，輸入盟友名稱並為每位盟友產生獨立私人網址。
5. 盟友打開自己的私人網址，填寫出兵村座標、競技場等級、神器靴、種族、兵力與攻城器。
6. 指揮官按「更新盟友回報」，重新讀取所有盟友最新提交的村莊座標、兵量、競技場與神器靴。
7. 檢查「盟友自動配對預覽」：每位已保存有效出兵村基本資料的盟友會自動配到整份共同目標清單。已回報兵量者依實際回報的最慢兵種計算；未回報兵量者一律以 CATA Time 計算，不分種族。TS 等級與神器靴沿用盟友已選入作戰的常用名單設定。
8. 確認盟友資料無誤後，按一次「直接發布行動計劃給盟友」。所有已保存有效出兵村基本資料的盟友會同時收到整份目標清單；只有沒有有效出兵村座標的盟友才會暫時略過，既有私人資料與連結不變。
9. 修改突襲計畫後，再按一次「匯出至聯盟作戰」；盟友回報更新後，只需再按一次「直接發布行動計劃給盟友」。

## 重要：不做兵力庫存計算

- 不計算「回報兵力－已分配兵力」。
- 不會鎖定、扣除或限制回報兵力。
- 同一村莊可安排破牆、主攻或不同後續波次；指揮官自行判斷實際出兵安排。
- 行軍時間是依指揮官選擇的最慢兵種與盟友回報的村莊條件估算，不會把回報兵數當成實際派兵數。
- 正式出兵前仍應以遊戲內 Rally Point 預覽確認行軍時間。

## 權限與資料隔離

- 指揮官總覽與任務編排 RPC 都檢查作戰建立者的 `auth.uid()`。
- 每位參與者使用獨立 256-bit token 私人網址；公開 RPC 僅回傳該參與者的回報和個人作戰計畫。
- 匯出或同步突襲計畫時，只更新聯盟作戰的計畫 payload 與各參與者的私人任務投影；不覆蓋 `profile_payload`／`army_payload` 的盟友回報，不輪替 token，也不變更既有私人網址。
- 資料表啟用 RLS，瀏覽器角色沒有直接資料表讀寫權限。
- 突襲計畫是唯一編輯來源；聯盟作戰只負責盟友邀請、回報、來源村配對與私人執行頁。


## V809: CATA Time default for unreported allies

All active allies with valid saved source-village profiles may receive the imported action plan without submitting troop counts. For every ally without a valid troop report, the send-time calculator uses Catapult (CATA Time), regardless of tribe. Tournament Square level and Hero Boots are taken directly from the ally's saved frequent-roster village settings and applied unchanged. Allies with valid troop reports continue to use their actual slowest reported unit. The private plan labels the CATA-based time as an estimate and asks the ally to confirm their actual slowest unit before sending.
