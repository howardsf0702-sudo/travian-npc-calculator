# CSS Design Token Specification

本規格是未來治理目標，不改動目前 Punch 主題。現有 Punch token 是視覺基準；任何結構整理均需維持當前 computed appearance。新主題應只提供 token 值與必要的主題資產，元件 CSS 負責結構及狀態，不各自重設色板。

## 分層契約

1. **Primitive**：色票、比例、字級、間距單位等原始值；僅供 semantic token 引用。
2. **Semantic**：背景、文字、邊框、互動、狀態、陰影等用途語意，功能元件優先使用此層。
3. **Component**：只有無法由語意角色描述的元件差異才建立，如 hero 專屬覆蓋；避免每頁一套色名。
4. **Theme definition**：`[data-theme="punch"]`／預設主題值定義；未來其他主題以相同 token API 覆寫。主題選擇器不可重複實作元件規則。

既有 `--tt-theme-*` 可作為遷移的語意候選；`--tt-raw-color-*` 和歷史前綴變數是相容層，不可未盤引用就移除。

## 建議 token API

| 分類 | Token 命名建議 | 內容／用途 |
|---|---|---|
| 頁面背景 | `--tt-color-bg-page`, `--tt-color-bg-page-raised` | body、頁面 shell、頁面局部底色。 |
| 面板 | `--tt-color-bg-surface`, `--tt-color-bg-surface-raised`, `--tt-color-bg-surface-inset`, `--tt-color-bg-input` | 卡片、浮層、凹槽與表單。 |
| 文字 | `--tt-color-fg-primary`, `--tt-color-fg-secondary`, `--tt-color-fg-muted`, `--tt-color-fg-inverse` | 主要、次要、提示與反白文字。 |
| 邊線 | `--tt-color-border`, `--tt-color-border-strong`, `--tt-color-divider` | 一般/強調邊框與分隔線。 |
| 強調 | `--tt-color-accent`, `--tt-color-accent-hover`, `--tt-color-accent-pressed`, `--tt-color-accent-on` | 品牌/主要操作及其文字、互動狀態。 |
| 狀態 | `--tt-color-success`, `--tt-color-warning`, `--tt-color-danger`, `--tt-color-info` 及 `*-surface`, `*-border`, `*-fg` | 狀態色不只顏色，需提供背景、邊線、前景配對。 |
| 控制項 | `--tt-control-primary-*`, `--tt-control-secondary-*`, `--tt-control-danger-*` | background、foreground、border、hover、active、focus、disabled。 |
| 焦點 | `--tt-focus-color`, `--tt-focus-ring-width`, `--tt-focus-ring-offset` | 鍵盤焦點環；保持可見且不只依賴顏色。 |
| 陰影／光影 | `--tt-shadow-sm`, `--tt-shadow-md`, `--tt-shadow-overlay`, `--tt-glow-accent` | elevation、modal、品牌光暈。裝飾 glow 不可替代焦點環。 |
| 漸層 | `--tt-gradient-page`, `--tt-gradient-brand`, `--tt-gradient-button-primary` | 以語意命名，不按頁名或版本命名。 |
| 圓角 | `--tt-radius-control`, `--tt-radius-card`, `--tt-radius-panel`, `--tt-radius-pill` | 控制項至大面板的固定階梯。 |
| 間距 | `--tt-space-1` 至 `--tt-space-8` | 基本單位的倍數；特例保留區域尺寸但需說明。 |
| 字體 | `--tt-font-family-sans`, `--tt-font-family-mono`, `--tt-font-size-*`, `--tt-font-weight-*`, `--tt-line-height-*` | 字體家族、階層、權重與行距。 |
| 疊層 | `--tt-z-dropdown`, `--tt-z-sticky`, `--tt-z-popover`, `--tt-z-modal`, `--tt-z-toast` | 明確堆疊契約，避免不同功能各自任意 z-index。 |
| 動效 | `--tt-motion-fast`, `--tt-motion-normal`, `--tt-ease-standard` | 共用動態節奏；需服從 `prefers-reduced-motion`。 |
| 圖像 | `--tt-image-brand-hero`, `--tt-image-brand-memorial`, `--tt-image-oasis-*` | 只有主題專屬資產由 theme definition 換；遊戲內容圖保留語意。 |

## 參考 API 草圖（未套用）

```css
:root {
  color-scheme: dark;
  --tt-color-bg-page: var(--tt-theme-bg);
  --tt-color-bg-surface: var(--tt-theme-surface);
  --tt-color-fg-primary: var(--tt-theme-text);
  --tt-color-fg-muted: var(--tt-theme-muted);
  --tt-color-border: var(--tt-theme-border);
  --tt-color-accent: var(--tt-theme-accent);
  --tt-color-success: var(--tt-theme-success);
  --tt-color-warning: var(--tt-theme-warning);
  --tt-color-danger: var(--tt-theme-danger);
  --tt-radius-card: 14px;
  --tt-space-1: 4px;
}

[data-theme="punch"] { /* 現行 Punch values remain source of truth. */ }
[data-theme="future-theme"] { /* future values only; no per-feature CSS fork. */ }
```

範例只描述命名介面，不宣告新主題色值，也不代表可直接替換既有變數。

## 主題覆蓋規則

- 每個 semantic token 在每個主題都必須有值或明確共用值；禁止讓某頁因缺 token 回落至瀏覽器初始值。
- CSS 顏色不得在功能頁散落硬編碼（旗幟、圖表 series、遊戲資源圖標等有登錄例外者除外）。例外表需有 owner、用途和理由。
- JS 不直接寫主題顏色；狀態改 class 或 `data-state`。theme meta color 從同一主題定義同步，或改由受控腳本讀 token。
- 元件狀態使用共用角色；不可假設 hover 是觸控端唯一回饋，也不可用降低 opacity 作 disabled 的唯一訊號。
- Theme CSS 不覆寫佈局、不按功能複製規則；媒體查詢和元件結構留在元件/響應式層。
- `prefers-color-scheme` 不自動改變產品主題；使用者選定主題由 `data-theme` 明確決定。尊重 reduced motion 與原生控制項可用性。

## 轉換與驗收條件

1. 盤點既有變數的定義、引用、fallback、覆蓋值及 Punch computed value，再設 alias mapping。
2. 一次遷移一個元件/功能；每批保留前後截圖和互動狀態結果。
3. 語意 token 不足時先擴充 API 並更新 coverage matrix；不要另造頁面專用 token 逃避映射。
4. 未使用的舊 alias 只有在靜態引用、動態 DOM/樣式、視覺驗收及版本文件均無依賴時才可排程移除；另行審批，不屬本階段。
5. 切換主題後應覆蓋本專案所有 feature row 和 responsive/state checks；零未解的嚴重差異才可宣告完成。
