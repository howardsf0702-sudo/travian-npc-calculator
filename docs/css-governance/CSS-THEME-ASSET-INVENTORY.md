# CSS Theme Asset Inventory

盤點日期：2026-12-13。分類依檔名、使用位置與 HTML alt/title 的靜態線索；非設計 owner 核准標籤。無法確定目的者標為待確認。沒有變更資產或樣式。

## 圖像、SVG 與字型

| 分類 | 資產／來源 | 使用線索 | Theme 切換注意／狀態 |
|---|---|---|---|
| 主題品牌資產 | `assets/images/brand-hero-background.webp` | `.brand-hero` 背景 | 明確用於品牌 hero；Punch 品牌氛圍。替換需驗文字對比/裁切。 |
| 主題品牌資產 | `assets/images/punch-memorial-tribute.webp` | `index.html` Punch 紀念插畫 | 文件/alt 清楚指向 Punch memorial；屬主題身份資產，不是普通背景。 |
| 全站背景資產（用途/品牌歸屬待 owner 確認） | `middle-earth-background.webp` | `css/30-responsive-and-surface-overrides.css:3644` 的 body background-image | 已確認有靜態 CSS 引用；圖片是否為 Punch 必要品牌資產、是否只是背景裝飾待確認。 |
| 綠洲功能內容圖 | `oasis-topflow-art.webp`, `oasis-result-unit-art.webp`, `oasis-plan-art-01.webp`, `oasis-plan-art-02.webp`, `oasis-unit-art-and-card-background.webp` | 綠洲流程/結果/方案、`js/01-oasis-unit-art.js` | 需確認是內容插圖或主題背景；圖片內嵌顏色不受 CSS token 影響。 |
| 遊戲內容資產 | `beast-rat.png`, `beast-spider.png`, `beast-snake.png`, `beast-bat.png`, `beast-boar.png`, `beast-wolf.png`, `beast-bear.png`, `beast-croc.png`, `beast-tiger.png`, `beast-elephant.png` | `js/11d-oasis-ui.js` 野怪卡 | 遊戲辨識圖，預期跨主題保留；驗證暗亮背景邊緣。 |
| 遊戲資源圖示 | `resource-wood.svg`, `resource-clay.svg`, `resource-iron.svg`, `resource-grain.svg` | NPC/訓練資源標籤 | 語意內容圖；SVG 是否使用 currentColor/固定填色需檢查 SVG 內容，本輪未解構。 |
| 國旗／語意內容圖 | `js/17-attack-timer.js` 內 embeddedFlagSvg、`flagImg()` data URI | 國家時間換算結果 | SVG 字串在 JS，不是外部 CSS asset；應保持國籍辨識而非改成 theme accent。 |
| 字型 | CSS `font-family` 系統 fallback | 00 foundation | 未看到本地 webfont 檔或 @font-face；不同 OS 字型會造成換行差異。需實機比對。 |

資產實際檔案數以目錄：8 個 WebP、10 個野怪 PNG、4 個資源 SVG，共 22 個圖像檔；不包含 JS 內嵌 SVG。`assets/images/MANIFEST.json` 經 JSON 讀取有 18 個 entries；逐檔比對發現 4 個資源 SVG（wood/clay/iron/grain）未列入 manifest。這是清單覆蓋差異，不判定 SVG 無效或可刪。

## CSS 特效掃描（詞法命中，不是 parser 解析數）

對七份 CSS 先用 block comment regex 剔除註解，再以字串 regex 掃描。下列是**文字出現次數**；可能包含重複宣告，同一規則多次使用也多次計。請勿解讀為獨立元件或有效 computed effect 數。

| 視覺效果 | literal 命中數 | 主題化處理方式／風險 |
|---|---:|---|
| linear-gradient( | 934 | 需判斷為背景表面、狀態、品牌或裝飾；不宜全數替成單一漸層 token。 |
| radial-gradient( | 89 | 多為局部 glow/背景效果候選；需檢查不遮文字及手機裁切。 |
| conic-gradient( | 0 | 本次掃描未見該字串，不能推斷執行期 CSS 無注入。 |
| box-shadow: | 527 | 包含 elevation、inset 邊線/光影；應按層級語意分類。 |
| text-shadow: | 112 | 多為標題/品牌對比候選；需檢查小字可讀性。 |
| filter: | 103 | 可能是圖片、色彩、blur 等不同用途；逐條確認目標元素。 |
| backdrop-filter: | 3 | 浮層/玻璃效果候選；需瀏覽器支援與 fallback 驗收。 |
| mask / mask-image declaration | 0 | 使用 pattern `mask(-image)?\s*:` 未命中；不含 SVG 自身 mask 或 JS 注入。 |
| ::before/::after/:before/:after | 127 | 偽元素可能承載分隔、狀態、裝飾；需 selector parser 與 rendered DOM 驗證。 |
| url( | 8 | CSS URL references 數；需讀取各 declaration 確認圖片/其他資源及 theme ownership。 |

## 資產責任分類

- **主題品牌**：Punch memorial 插圖與 hero 背景（品牌圖是否會在不同主題更換，後續規格需保留可選資產槽位）。
- **遊戲內容**：資源 glyph、野怪圖、戰鬥旗幟、綠洲單位圖。維持內容語意；可在必要時提供不同底色版，但不由主題任意改色。
- **語意狀態資產**：沒有找到獨立狀態圖片檔；success/warning/error 目前主要以文字、class、CSS 色彩表示。旗幟是國家身份而非成功/錯誤狀態。
- **純裝飾**：背景 WebP、gradient、shadow、glow、pseudo-element 的判定需逐 selector 確認；本表不把所有 gradient 自動判為純裝飾。
- **尚未確認**：middle-earth 背景目前引用情況、MANIFEST 是否完整、部分 oasis artwork 是資料插畫或 Punch theme 依賴，以及 SVG 填色模式。

## 清查限制

CSS pattern 命中無法指出最終顯示順序、selector 是否命中或 pseudo-element 是否有 content。下一步應用 parser 列出 CSS url()、background-image、gradient、shadow、filter、mask 與 pseudo declarations 的檔案/行/selector/at-rule，再與頁面截圖和 asset manifest 對照。
