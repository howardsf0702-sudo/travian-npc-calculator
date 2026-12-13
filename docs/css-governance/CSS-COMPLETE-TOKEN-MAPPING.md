# CSS Complete Token Mapping

盤點日期：2026-12-13。以下完整列出七份 CSS 中掃描到的 custom property 定義與 var() 使用。環境未提供 postcss、css-tree、css 或瀏覽器自動化套件；本表不是 CSS parser 輸出。採註解剔除後的詞法掃描：定義 (--[\w-]+)\s*:\s*([^;{}]+)，引用 var\(\s*(--[\w-]+)，行號由來源索引換算。表內是宣告的原始 value；遇 var() 時不等同最終顏色值。簡化掃描對 escaped identifier、字串及非標準 CSS 的解析限制需由 parser 重跑確認。

## 統計方法

- 定義位置筆數：896；跨七檔去重變數：608；50-theme-tokens.css 定義：580。
- 184 個唯一 token 在多處有定義（不同 selector/at-rule 仍分別保留）；需由 parser 按 cascade context 比較，不能把重複定義直接視為冗餘。
- CSS var() 引用的唯一變數：448；中央 token 檔也定義者：431/448（96.2%）。這是「中央檔定義覆蓋率」，不是語意映射完成率。
- 僅由其他 CSS 定義的已引用變數：17；詞法掃描未定義引用：0。
- 160 個變數定義在七份 CSS 中未見 var() 引用；可能是 JS/HTML、外部或動態用途，也可能是歷史殘留，未確認前不判定可刪。
- 其中依名稱 pattern 確認有 281 個 --tt-raw-color-* token，281 個都至少有一處 CSS var() 引用。這 281 個目前「尚未有名稱可直接對應語意角色」，須沿引用 selector/宣告人工分類；這是待映射數，不代表永遠無法映射。另有 175 個符合歷史前綴 pattern 的唯一變數（不等於 175 個都未映射）。
- 重複定義逐位置列出。cascade 的最終有效值仍需 CSS parser、頁面 selector、at-rule 和瀏覽器條件確認。

## 完整逐變數清冊

Semantic 欄是名稱啟發式候選，非已確認角色。CSS 引用檔列出引用位置所在檔案。

| Token | 定義位置與原始 CSS value（列出所有位置） | CSS 引用檔案 | 新 Semantic Token 候選 | 歷史 alias | 特殊用途／待確認 |
|---|---|---|---|---|---|
| --champagne | 30-responsive-and-surface-overrides.css:191 → var(--tt-raw-color-c5a66b)<br>50-theme-tokens.css:170 → var(--tt-theme-accent) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --champagne-bright | 30-responsive-and-surface-overrides.css:192 → #e4ca91<br>50-theme-tokens.css:171 → var(--tt-theme-accent-bright) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --champagne-line | 30-responsive-and-surface-overrides.css:194 → rgba(177,148,94,.40)<br>50-theme-tokens.css:173 → var(--tt-theme-border) | （CSS 中未見 var() 引用） | color.border.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --champagne-muted | 30-responsive-and-surface-overrides.css:193 → #9e8659<br>50-theme-tokens.css:172 → var(--tt-theme-accent-deep) | （CSS 中未見 var() 引用） | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --cy-bg | 30-responsive-and-surface-overrides.css:4274 → var(--tt-raw-color-060d17)<br>30-responsive-and-surface-overrides.css:4634 → var(--tt-raw-color-060d17)<br>50-theme-tokens.css:284 → var(--tt-theme-bg-deep) | 30-responsive-and-surface-overrides.css | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --cy-bg2 | 30-responsive-and-surface-overrides.css:4274 → #091625<br>50-theme-tokens.css:285 → var(--tt-theme-bg) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --cy-blue | 10-theme-and-oasis.css:838 → #438cff<br>30-responsive-and-surface-overrides.css:4276 → #268bd0<br>30-responsive-and-surface-overrides.css:4635 → #268bd0<br>50-theme-tokens.css:292 → var(--tt-theme-accent-deep) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --cy-border | 10-theme-and-oasis.css:838 → rgba(75,190,255,.42)<br>50-theme-tokens.css:298 → var(--tt-theme-border) | （CSS 中未見 var() 引用） | color.border.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --cy-cyan | 10-theme-and-oasis.css:838 → #55eaff<br>30-responsive-and-surface-overrides.css:4276 → var(--tt-raw-color-65e7ff)<br>30-responsive-and-surface-overrides.css:4635 → var(--tt-raw-color-65e7ff)<br>50-theme-tokens.css:291 → var(--tt-theme-accent-bright) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --cy-gold | 10-theme-and-oasis.css:838 → #e8c77a<br>30-responsive-and-surface-overrides.css:4276 → var(--tt-raw-color-d8bd79)<br>30-responsive-and-surface-overrides.css:4636 → var(--tt-raw-color-d8bd79)<br>50-theme-tokens.css:293 → var(--tt-theme-accent) | 30-responsive-and-surface-overrides.css | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --cy-green | 30-responsive-and-surface-overrides.css:4277 → #65dfbd<br>30-responsive-and-surface-overrides.css:4636 → #65dfbd<br>50-theme-tokens.css:296 → var(--tt-theme-success) | （CSS 中未見 var() 引用） | status.success 候選 | 是 | 未見特殊標記，仍待確認 |
| --cy-line | 30-responsive-and-surface-overrides.css:4275 → #294c67<br>30-responsive-and-surface-overrides.css:4635 → #294c67<br>50-theme-tokens.css:289 → var(--tt-theme-border) | （CSS 中未見 var() 引用） | color.border.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --cy-line2 | 30-responsive-and-surface-overrides.css:4275 → var(--tt-raw-color-3a7898)<br>30-responsive-and-surface-overrides.css:4635 → var(--tt-raw-color-3a7898)<br>50-theme-tokens.css:290 → var(--tt-theme-border-strong) | （CSS 中未見 var() 引用） | color.border.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --cy-muted | 30-responsive-and-surface-overrides.css:4277 → #9bb3c6<br>30-responsive-and-surface-overrides.css:4636 → #9bb3c6<br>50-theme-tokens.css:295 → var(--tt-theme-muted) | 30-responsive-and-surface-overrides.css | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --cy-panel | 10-theme-and-oasis.css:838 → #101b2a<br>30-responsive-and-surface-overrides.css:4274 → var(--tt-raw-color-0d1b2b)<br>30-responsive-and-surface-overrides.css:4634 → var(--tt-raw-color-0d1b2b)<br>50-theme-tokens.css:286 → var(--tt-theme-surface) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --cy-panel2 | 30-responsive-and-surface-overrides.css:4274 → #112338<br>30-responsive-and-surface-overrides.css:4634 → #112338<br>50-theme-tokens.css:287 → var(--tt-theme-surface-raised) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --cy-panel3 | 30-responsive-and-surface-overrides.css:4275 → #172d43<br>30-responsive-and-surface-overrides.css:4634 → #172d43<br>50-theme-tokens.css:288 → var(--tt-theme-surface-soft) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --cy-red | 30-responsive-and-surface-overrides.css:4277 → #ff7888<br>50-theme-tokens.css:297 → var(--tt-theme-danger) | （CSS 中未見 var() 引用） | status.danger 候選 | 是 | 未見特殊標記，仍待確認 |
| --cy-text | 30-responsive-and-surface-overrides.css:4277 → var(--tt-raw-color-e7f3fc)<br>30-responsive-and-surface-overrides.css:4636 → var(--tt-raw-color-e7f3fc)<br>50-theme-tokens.css:294 → var(--tt-theme-text) | 30-responsive-and-surface-overrides.css | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dawho-cream | 30-responsive-and-surface-overrides.css:3082 → var(--tt-raw-color-f3ebdd)<br>50-theme-tokens.css:220 → var(--tt-theme-text) | 30-responsive-and-surface-overrides.css | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dawho-gold | 30-responsive-and-surface-overrides.css:3079 → var(--tt-raw-color-c9a66b)<br>50-theme-tokens.css:217 → var(--tt-theme-accent) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dawho-gold-deep | 30-responsive-and-surface-overrides.css:3081 → #9C7740<br>50-theme-tokens.css:219 → var(--tt-theme-accent-deep) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dawho-gold-light | 30-responsive-and-surface-overrides.css:3080 → var(--tt-raw-color-e8d1a0)<br>50-theme-tokens.css:218 → var(--tt-theme-accent-bright) | 30-responsive-and-surface-overrides.css | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dawho-ink | 30-responsive-and-surface-overrides.css:3076 → var(--tt-raw-color-171717)<br>50-theme-tokens.css:214 → var(--tt-theme-bg) | （CSS 中未見 var() 引用） | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dawho-muted | 30-responsive-and-surface-overrides.css:3083 → #BDB3A3<br>50-theme-tokens.css:221 → var(--tt-theme-muted) | 30-responsive-and-surface-overrides.css | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dawho-panel | 30-responsive-and-surface-overrides.css:3077 → var(--tt-raw-color-242321)<br>50-theme-tokens.css:215 → var(--tt-theme-surface) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dawho-panel-soft | 30-responsive-and-surface-overrides.css:3078 → var(--tt-raw-color-302d28)<br>50-theme-tokens.css:216 → var(--tt-theme-surface-soft) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dw-bg | 30-responsive-and-surface-overrides.css:3156 → var(--tt-raw-color-171717)<br>30-responsive-and-surface-overrides.css:3229 → var(--tt-raw-color-171717)<br>50-theme-tokens.css:222 → var(--tt-theme-bg) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dw-border | 30-responsive-and-surface-overrides.css:3229 → rgba(201,166,107,.38)<br>50-theme-tokens.css:231 → var(--tt-theme-border) | 30-responsive-and-surface-overrides.css | color.border.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dw-cream | 30-responsive-and-surface-overrides.css:3156 → var(--tt-raw-color-f3ebdd) | （CSS 中未見 var() 引用） | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dw-edge | 30-responsive-and-surface-overrides.css:3156 → var(--tt-raw-color-806b49)<br>50-theme-tokens.css:232 → var(--tt-theme-accent-deep) | （CSS 中未見 var() 引用） | color.border.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dw-gold | 30-responsive-and-surface-overrides.css:3156 → var(--tt-raw-color-c9a66b)<br>30-responsive-and-surface-overrides.css:3229 → var(--tt-raw-color-c9a66b)<br>50-theme-tokens.css:226 → var(--tt-theme-accent) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dw-gold-hi | 30-responsive-and-surface-overrides.css:3156 → var(--tt-raw-color-e8d1a0)<br>50-theme-tokens.css:227 → var(--tt-theme-accent-bright) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dw-gold2 | 30-responsive-and-surface-overrides.css:3229 → var(--tt-raw-color-e8d1a0)<br>50-theme-tokens.css:228 → var(--tt-theme-accent-bright) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dw-input | 30-responsive-and-surface-overrides.css:3229 → var(--tt-raw-color-151514)<br>50-theme-tokens.css:225 → var(--tt-theme-input) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dw-muted | 30-responsive-and-surface-overrides.css:3156 → var(--tt-raw-color-b9afa1)<br>30-responsive-and-surface-overrides.css:3229 → var(--tt-raw-color-b9afa1)<br>50-theme-tokens.css:230 → var(--tt-theme-muted) | （CSS 中未見 var() 引用） | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dw-panel | 30-responsive-and-surface-overrides.css:3156 → var(--tt-raw-color-242321) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dw-panel-soft | 30-responsive-and-surface-overrides.css:3156 → var(--tt-raw-color-302d28) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dw-surface | 30-responsive-and-surface-overrides.css:3229 → var(--tt-raw-color-242321)<br>50-theme-tokens.css:223 → var(--tt-theme-surface) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dw-surface2 | 30-responsive-and-surface-overrides.css:3229 → var(--tt-raw-color-302d28)<br>50-theme-tokens.css:224 → var(--tt-theme-surface-raised) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --dw-text | 30-responsive-and-surface-overrides.css:3229 → var(--tt-raw-color-f3ebdd)<br>50-theme-tokens.css:229 → var(--tt-theme-text) | 30-responsive-and-surface-overrides.css | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-bg | 10-theme-and-oasis.css:33 → #101a17<br>30-responsive-and-surface-overrides.css:3892 → #0b1713<br>50-theme-tokens.css:137 → var(--tt-theme-bg) | 10-theme-and-oasis.css | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-bg-deep | 10-theme-and-oasis.css:33 → #0b1411<br>50-theme-tokens.css:138 → var(--tt-theme-bg-deep) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-deep | 30-responsive-and-surface-overrides.css:3626 → #10211d<br>50-theme-tokens.css:248 → var(--tt-theme-bg) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --elf-emerald | 30-responsive-and-surface-overrides.css:3895 → #397b59<br>50-theme-tokens.css:271 → var(--tt-theme-punch-moss)<br>50-theme-tokens.css:335 → var(--tt-theme-punch-moss) | （CSS 中未見 var() 引用） | status.success 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-emerald-hi | 30-responsive-and-surface-overrides.css:3895 → var(--tt-raw-color-4b936b)<br>50-theme-tokens.css:272 → var(--tt-theme-success) | （CSS 中未見 var() 引用） | status.success 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-gold | 10-theme-and-oasis.css:34 → #c8aa70<br>30-responsive-and-surface-overrides.css:3626 → var(--tt-raw-color-c9ad70)<br>30-responsive-and-surface-overrides.css:3893 → var(--tt-raw-color-c9ad70)<br>50-theme-tokens.css:142 → var(--tt-theme-accent) | 10-theme-and-oasis.css, 30-responsive-and-surface-overrides.css | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-gold-bright | 10-theme-and-oasis.css:34 → #ead5a0<br>50-theme-tokens.css:143 → var(--tt-theme-accent-bright) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-gold-hi | 30-responsive-and-surface-overrides.css:3626 → #f0dba5<br>50-theme-tokens.css:251 → var(--tt-theme-accent-bright)<br>50-theme-tokens.css:270 → var(--tt-theme-accent-bright) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-green | 10-theme-and-oasis.css:36 → #39775c<br>30-responsive-and-surface-overrides.css:3626 → #2d7658<br>50-theme-tokens.css:148 → var(--tt-theme-punch-moss)<br>50-theme-tokens.css:332 → var(--tt-theme-punch-moss) | （CSS 中未見 var() 引用） | status.success 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-green-bright | 10-theme-and-oasis.css:36 → var(--tt-raw-color-72b895)<br>50-theme-tokens.css:149 → var(--tt-theme-success) | 10-theme-and-oasis.css | status.success 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-green-hi | 30-responsive-and-surface-overrides.css:3626 → #4a9b73<br>50-theme-tokens.css:252 → var(--tt-theme-success) | （CSS 中未見 var() 引用） | status.success 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-line | 30-responsive-and-surface-overrides.css:3626 → rgba(166,190,174,.30)<br>30-responsive-and-surface-overrides.css:3893 → var(--tt-raw-color-496b56)<br>50-theme-tokens.css:249 → var(--tt-theme-border)<br>50-theme-tokens.css:267 → var(--tt-theme-border-strong) | 30-responsive-and-surface-overrides.css | color.border.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-line-soft | 30-responsive-and-surface-overrides.css:3893 → #344e40<br>50-theme-tokens.css:268 → var(--tt-theme-border) | （CSS 中未見 var() 引用） | color.border.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-mithril | 10-theme-and-oasis.css:35 → #9eaaa5<br>50-theme-tokens.css:144 → var(--tt-theme-steel) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --elf-mithril-soft | 10-theme-and-oasis.css:35 → #64736d<br>50-theme-tokens.css:145 → var(--tt-theme-steel-deep) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --elf-muted | 10-theme-and-oasis.css:36 → #b7b6a8<br>30-responsive-and-surface-overrides.css:3626 → #a6b8ae<br>30-responsive-and-surface-overrides.css:3894 → #b8c4b8<br>50-theme-tokens.css:147 → var(--tt-theme-muted) | 30-responsive-and-surface-overrides.css | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-night | 30-responsive-and-surface-overrides.css:3626 → #0b1513<br>50-theme-tokens.css:247 → var(--tt-theme-bg-deep) | 30-responsive-and-surface-overrides.css | 待人工映射 | 是 | 是：名稱不足以判定 |
| --elf-panel | 10-theme-and-oasis.css:33 → #1b2923<br>30-responsive-and-surface-overrides.css:3626 → #172923<br>30-responsive-and-surface-overrides.css:3892 → #14251d<br>50-theme-tokens.css:139 → var(--tt-theme-surface) | 10-theme-and-oasis.css | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-panel-2 | 10-theme-and-oasis.css:33 → #202f28<br>50-theme-tokens.css:140 → var(--tt-theme-surface-raised) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-panel-hi | 30-responsive-and-surface-overrides.css:3892 → #1b3025 | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-panel-soft | 10-theme-and-oasis.css:34 → #26372e<br>50-theme-tokens.css:141 → var(--tt-theme-surface-soft) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-panel2 | 30-responsive-and-surface-overrides.css:3626 → #1d3029<br>50-theme-tokens.css:266 → var(--tt-theme-surface-raised) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-red | 10-theme-and-oasis.css:37 → #713d43<br>50-theme-tokens.css:150 → var(--tt-theme-crimson) | （CSS 中未見 var() 引用） | status.danger 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-red-bright | 10-theme-and-oasis.css:37 → #a96b70<br>50-theme-tokens.css:151 → var(--tt-theme-crimson-bright) | （CSS 中未見 var() 引用） | status.danger 候選 | 是 | 未見特殊標記，仍待確認 |
| --elf-silver | 30-responsive-and-surface-overrides.css:3626 → #c7d4ce<br>30-responsive-and-surface-overrides.css:3894 → #9eafa7<br>50-theme-tokens.css:250 → var(--tt-theme-steel)<br>50-theme-tokens.css:269 → var(--tt-theme-steel) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --elf-text | 10-theme-and-oasis.css:35 → var(--tt-raw-color-eee9dc)<br>30-responsive-and-surface-overrides.css:3626 → var(--tt-raw-color-eee9dc)<br>30-responsive-and-surface-overrides.css:3894 → var(--tt-raw-color-eee9dc)<br>50-theme-tokens.css:146 → var(--tt-theme-text) | 10-theme-and-oasis.css, 30-responsive-and-surface-overrides.css | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elven-bg | 30-responsive-and-surface-overrides.css:3664 → #0b1713<br>50-theme-tokens.css:253 → var(--tt-theme-bg-deep) | 30-responsive-and-surface-overrides.css | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elven-bg2 | 30-responsive-and-surface-overrides.css:3664 → #101e18<br>50-theme-tokens.css:254 → var(--tt-theme-bg) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elven-gold | 30-responsive-and-surface-overrides.css:3665 → #c9aa68<br>50-theme-tokens.css:259 → var(--tt-theme-accent) | 30-responsive-and-surface-overrides.css | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elven-gold-soft | 30-responsive-and-surface-overrides.css:3665 → #e2c98f<br>50-theme-tokens.css:260 → var(--tt-theme-accent-bright) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elven-green | 30-responsive-and-surface-overrides.css:3666 → #3c8a65<br>50-theme-tokens.css:264 → var(--tt-theme-punch-moss)<br>50-theme-tokens.css:334 → var(--tt-theme-punch-moss) | （CSS 中未見 var() 引用） | status.success 候選 | 是 | 未見特殊標記，仍待確認 |
| --elven-green2 | 30-responsive-and-surface-overrides.css:3666 → #245b43<br>50-theme-tokens.css:265 → var(--tt-theme-punch-moss-deep) | （CSS 中未見 var() 引用） | status.success 候選 | 是 | 未見特殊標記，仍待確認 |
| --elven-line | 30-responsive-and-surface-overrides.css:3665 → var(--tt-raw-color-496653)<br>50-theme-tokens.css:257 → var(--tt-theme-border-strong) | 30-responsive-and-surface-overrides.css | color.border.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elven-line-soft | 30-responsive-and-surface-overrides.css:3665 → #344b3d<br>50-theme-tokens.css:258 → var(--tt-theme-border) | （CSS 中未見 var() 引用） | color.border.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elven-muted | 30-responsive-and-surface-overrides.css:3666 → #b4b9a9<br>50-theme-tokens.css:263 → var(--tt-theme-muted) | （CSS 中未見 var() 引用） | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elven-panel | 30-responsive-and-surface-overrides.css:3664 → #17251e<br>50-theme-tokens.css:255 → var(--tt-theme-surface) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elven-panel2 | 30-responsive-and-surface-overrides.css:3664 → #1b2b22<br>50-theme-tokens.css:256 → var(--tt-theme-surface-raised) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --elven-silver | 30-responsive-and-surface-overrides.css:3666 → #9eafa7<br>50-theme-tokens.css:261 → var(--tt-theme-steel) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --elven-text | 30-responsive-and-surface-overrides.css:3666 → var(--tt-raw-color-eee9dc)<br>50-theme-tokens.css:262 → var(--tt-theme-text) | 30-responsive-and-surface-overrides.css | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --me-crimson | 10-theme-and-oasis.css:6 → #792d32<br>50-theme-tokens.css:134 → var(--tt-theme-crimson) | （CSS 中未見 var() 引用） | status.danger 候選 | 是 | 未見特殊標記，仍待確認 |
| --me-crimson-light | 10-theme-and-oasis.css:6 → #b64a50<br>50-theme-tokens.css:135 → var(--tt-theme-crimson-bright) | （CSS 中未見 var() 引用） | status.danger 候選 | 是 | 未見特殊標記，仍待確認 |
| --me-emerald | 10-theme-and-oasis.css:189 → #397b59<br>50-theme-tokens.css:163 → var(--tt-theme-punch-moss)<br>50-theme-tokens.css:333 → var(--tt-theme-punch-moss) | （CSS 中未見 var() 引用） | status.success 候選 | 是 | 未見特殊標記，仍待確認 |
| --me-emerald-hi | 10-theme-and-oasis.css:190 → var(--tt-raw-color-4b936b)<br>50-theme-tokens.css:164 → var(--tt-theme-success) | （CSS 中未見 var() 引用） | status.success 候選 | 是 | 未見特殊標記，仍待確認 |
| --me-forest-0 | 10-theme-and-oasis.css:178 → #0b1711<br>50-theme-tokens.css:153 → var(--tt-theme-bg-deep) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --me-forest-1 | 10-theme-and-oasis.css:179 → var(--tt-raw-color-102219)<br>50-theme-tokens.css:154 → var(--tt-theme-bg) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --me-forest-2 | 10-theme-and-oasis.css:180 → #172d20<br>50-theme-tokens.css:155 → var(--tt-theme-surface) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --me-forest-3 | 10-theme-and-oasis.css:181 → var(--tt-raw-color-203a29)<br>50-theme-tokens.css:156 → var(--tt-theme-surface-raised) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --me-forest-4 | 10-theme-and-oasis.css:182 → #294733<br>50-theme-tokens.css:157 → var(--tt-theme-surface-soft) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --me-gold | 10-theme-and-oasis.css:6 → var(--tt-raw-color-c6a36b)<br>10-theme-and-oasis.css:185 → var(--tt-raw-color-c9ad70)<br>50-theme-tokens.css:129 → var(--tt-theme-accent) | 10-theme-and-oasis.css | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --me-gold-hi | 10-theme-and-oasis.css:186 → var(--tt-raw-color-ead7a5)<br>50-theme-tokens.css:160 → var(--tt-theme-accent-bright) | 10-theme-and-oasis.css | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --me-gold-light | 10-theme-and-oasis.css:6 → #f0d9a0<br>50-theme-tokens.css:130 → var(--tt-theme-accent-bright) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --me-ink | 10-theme-and-oasis.css:6 → #111416<br>50-theme-tokens.css:133 → var(--tt-theme-bg) | （CSS 中未見 var() 引用） | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --me-ivory | 10-theme-and-oasis.css:187 → var(--tt-raw-color-eee9dc)<br>50-theme-tokens.css:161 → var(--tt-theme-text) | 10-theme-and-oasis.css | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --me-mithril | 10-theme-and-oasis.css:183 → var(--tt-raw-color-58745c)<br>50-theme-tokens.css:158 → var(--tt-theme-steel) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --me-mithril-soft | 10-theme-and-oasis.css:184 → rgba(135,166,137,.34)<br>50-theme-tokens.css:159 → var(--tt-theme-border-soft) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --me-muted | 10-theme-and-oasis.css:188 → var(--tt-raw-color-b8c4b5)<br>50-theme-tokens.css:162 → var(--tt-theme-muted) | （CSS 中未見 var() 引用） | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --me-stone | 10-theme-and-oasis.css:6 → var(--tt-raw-color-202326)<br>50-theme-tokens.css:131 → var(--tt-theme-surface) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --me-stone-2 | 10-theme-and-oasis.css:6 → var(--tt-raw-color-292d30)<br>50-theme-tokens.css:132 → var(--tt-theme-surface-raised) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --obsidian-bg | 30-responsive-and-surface-overrides.css:187 → #11110f<br>50-theme-tokens.css:166 → var(--tt-theme-bg) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --obsidian-field | 30-responsive-and-surface-overrides.css:190 → var(--tt-raw-color-171715)<br>50-theme-tokens.css:169 → var(--tt-theme-input) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --obsidian-panel | 30-responsive-and-surface-overrides.css:188 → var(--tt-raw-color-211f1a)<br>50-theme-tokens.css:167 → var(--tt-theme-surface) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --obsidian-panel-deep | 30-responsive-and-surface-overrides.css:189 → var(--tt-raw-color-171715)<br>50-theme-tokens.css:168 → var(--tt-theme-inset) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --plan-accent | 40-latest-feature-overrides.css:627 → #ffb45c<br>40-latest-feature-overrides.css:643 → #ff716c<br>40-latest-feature-overrides.css:659 → #b69aff<br>40-latest-feature-overrides.css:773 → #3d9bd1<br>40-latest-feature-overrides.css:780 → var(--tt-raw-color-65e7ff)<br>40-latest-feature-overrides.css:787 → #8aaec4<br>40-latest-feature-overrides.css:2894 → #55baf0<br>40-latest-feature-overrides.css:2904 → #52d5c8<br>40-latest-feature-overrides.css:2914 → #9aa8f5<br>50-theme-tokens.css:301 → var(--tt-theme-accent-bright)<br>50-theme-tokens.css:337 → var(--tt-theme-punch-orange)<br>50-theme-tokens.css:801 → var(--tt-theme-accent)<br>60-punch-theme-system.css:546 → var(--tt-theme-punch-orange) !important<br>60-punch-theme-system.css:552 → var(--tt-theme-punch-blossom) !important<br>60-punch-theme-system.css:553 → var(--tt-theme-punch-moss) !important<br>60-punch-theme-system.css:2487 → var(--tt-theme-accent) !important | 40-latest-feature-overrides.css | color.accent.* 候選 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --plan-accent-soft | 40-latest-feature-overrides.css:2895 → rgba(85,186,240,.22)<br>40-latest-feature-overrides.css:2905 → rgba(82,213,200,.20)<br>40-latest-feature-overrides.css:2915 → rgba(154,168,245,.20)<br>50-theme-tokens.css:314 → var(--tt-theme-punch-blossom-glow)<br>50-theme-tokens.css:344 → var(--tt-theme-punch-blossom-glow)<br>60-punch-theme-system.css:548 → var(--tt-theme-punch-glow) !important<br>60-punch-theme-system.css:2488 → rgba(219,140,86,.18) !important | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --plan-bg-a | 40-latest-feature-overrides.css:629 → #382719<br>40-latest-feature-overrides.css:645 → #381f26<br>40-latest-feature-overrides.css:661 → #2d2740<br>50-theme-tokens.css:305 → var(--tt-theme-surface-raised) | 40-latest-feature-overrides.css | color.background.* 候選 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --plan-bg-b | 40-latest-feature-overrides.css:630 → #1b1715<br>40-latest-feature-overrides.css:646 → #1d171b<br>40-latest-feature-overrides.css:662 → #191722<br>50-theme-tokens.css:306 → var(--tt-theme-inset) | 40-latest-feature-overrides.css | color.background.* 候選 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --plan-border | 40-latest-feature-overrides.css:628 → rgba(255,166,76,.72)<br>40-latest-feature-overrides.css:644 → rgba(239,91,91,.72)<br>40-latest-feature-overrides.css:660 → rgba(161,130,237,.72)<br>40-latest-feature-overrides.css:774 → rgba(73,165,210,.60)<br>40-latest-feature-overrides.css:781 → rgba(101,231,255,.72)<br>40-latest-feature-overrides.css:788 → rgba(138,174,196,.60)<br>50-theme-tokens.css:302 → var(--tt-theme-border-strong)<br>50-theme-tokens.css:802 → var(--tt-theme-border-strong)<br>60-punch-theme-system.css:547 → var(--tt-theme-border-strong) !important | 40-latest-feature-overrides.css | color.border.* 候選 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --plan-button-a | 40-latest-feature-overrides.css:633 → #c77b31<br>40-latest-feature-overrides.css:649 → #b64d56<br>40-latest-feature-overrides.css:665 → #795caf<br>50-theme-tokens.css:309 → #7d3036<br>50-theme-tokens.css:338 → var(--tt-theme-crimson-bright) | 40-latest-feature-overrides.css | 待人工映射 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --plan-button-b | 40-latest-feature-overrides.css:634 → #713b19<br>40-latest-feature-overrides.css:650 → #682832<br>40-latest-feature-overrides.css:666 → #45316f<br>50-theme-tokens.css:310 → #4e2025<br>50-theme-tokens.css:339 → var(--tt-theme-crimson-deep) | 40-latest-feature-overrides.css | 待人工映射 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --plan-glow | 40-latest-feature-overrides.css:637 → rgba(255,180,92,.16)<br>40-latest-feature-overrides.css:653 → rgba(255,113,108,.16)<br>40-latest-feature-overrides.css:669 → rgba(182,154,255,.16)<br>40-latest-feature-overrides.css:775 → rgba(38,139,208,.12)<br>40-latest-feature-overrides.css:782 → rgba(101,231,255,.12)<br>40-latest-feature-overrides.css:789 → rgba(111,166,198,.10)<br>50-theme-tokens.css:303 → rgba(201, 173, 112, .20)<br>50-theme-tokens.css:342 → var(--tt-theme-punch-glow)<br>50-theme-tokens.css:803 → rgba(201,173,112,.12) | 40-latest-feature-overrides.css | effect.* 候選 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --plan-hover | 40-latest-feature-overrides.css:639 → rgba(255,166,76,.25)<br>40-latest-feature-overrides.css:655 → rgba(239,91,91,.25)<br>40-latest-feature-overrides.css:671 → rgba(161,130,237,.25)<br>50-theme-tokens.css:313 → var(--tt-theme-crimson-bright)<br>50-theme-tokens.css:343 → var(--tt-theme-brand-inner-highlight) | 40-latest-feature-overrides.css | 待人工映射 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --plan-label | 40-latest-feature-overrides.css:636 → #d8b98e<br>40-latest-feature-overrides.css:652 → #d9a5a2<br>40-latest-feature-overrides.css:668 → #bdb0df<br>50-theme-tokens.css:312 → var(--tt-theme-muted)<br>50-theme-tokens.css:341 → var(--tt-theme-muted-strong) | 40-latest-feature-overrides.css | 待人工映射 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --plan-stat-a | 40-latest-feature-overrides.css:631 → #332419<br>40-latest-feature-overrides.css:647 → #351f25<br>40-latest-feature-overrides.css:663 → #29243a<br>50-theme-tokens.css:307 → var(--tt-theme-surface) | 40-latest-feature-overrides.css | 待人工映射 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --plan-stat-b | 40-latest-feature-overrides.css:632 → #211915<br>40-latest-feature-overrides.css:648 → #22171c<br>40-latest-feature-overrides.css:664 → #1c1929<br>50-theme-tokens.css:308 → var(--tt-theme-inset) | 40-latest-feature-overrides.css | 待人工映射 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --plan-stat-border | 40-latest-feature-overrides.css:638 → rgba(255,166,76,.48)<br>40-latest-feature-overrides.css:654 → rgba(239,91,91,.48)<br>40-latest-feature-overrides.css:670 → rgba(161,130,237,.48)<br>40-latest-feature-overrides.css:776 → rgba(78,163,202,.52)<br>40-latest-feature-overrides.css:783 → rgba(101,210,235,.58)<br>40-latest-feature-overrides.css:790 → rgba(107,164,197,.52)<br>50-theme-tokens.css:304 → var(--tt-theme-border)<br>50-theme-tokens.css:804 → var(--tt-theme-border) | 40-latest-feature-overrides.css | color.border.* 候選 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --plan-title | 40-latest-feature-overrides.css:635 → #ffe0ad<br>40-latest-feature-overrides.css:651 → #ffd0cb<br>40-latest-feature-overrides.css:667 → #e2d5ff<br>50-theme-tokens.css:311 → var(--tt-theme-accent-bright)<br>50-theme-tokens.css:340 → var(--tt-theme-brand-text) | 40-latest-feature-overrides.css | 待人工映射 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-gold | 60-punch-theme-system.css:2306 → #e5bd82 | 60-punch-theme-system.css | color.accent.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-line | 60-punch-theme-system.css:2302 → rgba(210, 157, 111, .43) | 60-punch-theme-system.css | color.border.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-line-soft | 50-theme-tokens.css:16 → rgba(210, 157, 111, .24) | 60-punch-theme-system.css | color.border.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-line-strong | 60-punch-theme-system.css:2303 → rgba(235, 190, 145, .72) | 60-punch-theme-system.css | color.border.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-muted | 60-punch-theme-system.css:2305 → #cdb9a6 | 60-punch-theme-system.css | color.foreground.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-orange | 60-punch-theme-system.css:2307 → #db8c56 | 60-punch-theme-system.css | 待人工映射 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-surface-0 | 60-punch-theme-system.css:2297 → #1b1511 | （CSS 中未見 var() 引用） | color.background.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-surface-1 | 60-punch-theme-system.css:2298 → #251b15 | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-surface-2 | 60-punch-theme-system.css:2299 → var(--tt-raw-color-302219) | 60-punch-theme-system.css | color.background.* 候選 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-surface-3 | 60-punch-theme-system.css:2300 → #3b2a1e | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-surface-4 | 60-punch-theme-system.css:2301 → #493326 | （CSS 中未見 var() 引用） | color.background.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-text | 60-punch-theme-system.css:2304 → #f5eadd | 60-punch-theme-system.css | color.foreground.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-v531-copy | 60-punch-theme-system.css:2856 → #f3e7d9 | 60-punch-theme-system.css | 待人工映射 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-v531-gold | 60-punch-theme-system.css:2855 → #e7c18e | 60-punch-theme-system.css | color.accent.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-v531-inset | 60-punch-theme-system.css:2850 → var(--tt-raw-color-1b1410) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-v531-line | 60-punch-theme-system.css:2853 → rgba(211, 157, 111, .48) | 60-punch-theme-system.css | color.border.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-v531-line-strong | 60-punch-theme-system.css:2854 → rgba(232, 190, 145, .78) | 60-punch-theme-system.css | color.border.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-v531-panel | 60-punch-theme-system.css:2848 → #33251c | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-v531-panel-2 | 60-punch-theme-system.css:2849 → #402d21 | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-v531-row-a | 60-punch-theme-system.css:2851 → #3a281e | （CSS 中未見 var() 引用） | color.background.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --punch-v531-row-b | 60-punch-theme-system.css:2852 → var(--tt-raw-color-281b14) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --riv-emerald | 30-responsive-and-surface-overrides.css:3993 → #438b62<br>50-theme-tokens.css:281 → var(--tt-theme-punch-moss)<br>50-theme-tokens.css:336 → var(--tt-theme-punch-moss) | （CSS 中未見 var() 引用） | status.success 候選 | 是 | 未見特殊標記，仍待確認 |
| --riv-forest | 30-responsive-and-surface-overrides.css:3991 → #10251b<br>50-theme-tokens.css:273 → var(--tt-theme-bg) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --riv-forest-2 | 30-responsive-and-surface-overrides.css:3991 → #173526<br>50-theme-tokens.css:274 → var(--tt-theme-surface) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --riv-forest-3 | 30-responsive-and-surface-overrides.css:3991 → #1d3d2b<br>50-theme-tokens.css:275 → var(--tt-theme-surface-raised) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --riv-gold | 30-responsive-and-surface-overrides.css:3992 → var(--tt-raw-color-c9ad70)<br>50-theme-tokens.css:278 → var(--tt-theme-accent) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --riv-ivory | 30-responsive-and-surface-overrides.css:3993 → var(--tt-raw-color-eee9dc)<br>50-theme-tokens.css:279 → var(--tt-theme-text) | （CSS 中未見 var() 引用） | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --riv-mithril | 30-responsive-and-surface-overrides.css:3992 → #587a67<br>50-theme-tokens.css:276 → var(--tt-theme-steel) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --riv-mithril-soft | 30-responsive-and-surface-overrides.css:3992 → #3c5c49<br>50-theme-tokens.css:277 → var(--tt-theme-border-soft) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --riv-muted | 30-responsive-and-surface-overrides.css:3993 → #b7c6b8<br>50-theme-tokens.css:280 → var(--tt-theme-muted) | （CSS 中未見 var() 引用） | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-accent | 20-feature-components.css:243 → #65baff<br>50-theme-tokens.css:329 → var(--tt-theme-accent) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-accent-strong | 20-feature-components.css:244 → #2788d8<br>50-theme-tokens.css:330 → var(--tt-theme-accent-deep) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-crimson | 30-responsive-and-surface-overrides.css:1431 → #8f373b<br>50-theme-tokens.css:193 → var(--tt-theme-crimson) | （CSS 中未見 var() 引用） | status.danger 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-crimson-bright | 30-responsive-and-surface-overrides.css:1432 → #b65355<br>50-theme-tokens.css:194 → var(--tt-theme-crimson-bright) | （CSS 中未見 var() 引用） | status.danger 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-crimson-edge | 30-responsive-and-surface-overrides.css:1433 → #713238<br>50-theme-tokens.css:195 → var(--tt-theme-crimson-deep) | （CSS 中未見 var() 引用） | status.danger 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-gold | 20-feature-components.css:245 → #ffd36b<br>30-responsive-and-surface-overrides.css:1434 → var(--tt-raw-color-c7a461)<br>50-theme-tokens.css:196 → var(--tt-theme-accent)<br>50-theme-tokens.css:331 → var(--tt-theme-accent) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-gold-soft | 30-responsive-and-surface-overrides.css:1435 → #a98b58<br>50-theme-tokens.css:197 → var(--tt-theme-accent-deep) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-graphite | 30-responsive-and-surface-overrides.css:1428 → #191a1d<br>50-theme-tokens.css:190 → var(--tt-theme-bg-deep) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --tt-muted | 30-responsive-and-surface-overrides.css:1437 → #b7aaa5<br>50-theme-tokens.css:199 → var(--tt-theme-muted) | （CSS 中未見 var() 引用） | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-obsidian | 30-responsive-and-surface-overrides.css:1427 → #111214<br>50-theme-tokens.css:189 → var(--tt-theme-bg) | （CSS 中未見 var() 引用） | 待人工映射 | 是 | 是：名稱不足以判定 |
| --tt-panel | 30-responsive-and-surface-overrides.css:1429 → #1d1b1c<br>50-theme-tokens.css:191 → var(--tt-theme-surface) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-panel-red | 30-responsive-and-surface-overrides.css:1430 → #251719<br>50-theme-tokens.css:192 → #251719 | （CSS 中未見 var() 引用） | status.danger 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-radius | 20-feature-components.css:246 → 16px | （CSS 中未見 var() 引用） | shape.radius.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-radius-sm | 20-feature-components.css:247 → 11px | （CSS 中未見 var() 引用） | shape.radius.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-raw-color-060d17 | 50-theme-tokens.css:346 → #060d17 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-081827 | 50-theme-tokens.css:347 → #081827 | 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-091522 | 50-theme-tokens.css:348 → #091522 | 10-theme-and-oasis.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-091a2a | 50-theme-tokens.css:349 → #091a2a | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-0a1929 | 50-theme-tokens.css:350 → #0a1929 | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-0a1a2a | 50-theme-tokens.css:351 → #0a1a2a | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-0a1a2b | 50-theme-tokens.css:352 → #0a1a2b | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-0a1b2b | 50-theme-tokens.css:353 → #0a1b2b | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-0a1b2c | 50-theme-tokens.css:354 → #0a1b2c | 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-0b1b2b | 50-theme-tokens.css:355 → #0b1b2b | 10-theme-and-oasis.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-0b1b2d | 50-theme-tokens.css:356 → #0b1b2d | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-0b1c2d | 50-theme-tokens.css:357 → #0b1c2d | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-0b1d2e | 50-theme-tokens.css:358 → #0b1d2e | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-0b1d30 | 50-theme-tokens.css:359 → #0b1d30 | 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-0b1e30 | 50-theme-tokens.css:360 → #0b1e30 | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-0b2033 | 50-theme-tokens.css:361 → #0b2033 | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-0c2033 | 50-theme-tokens.css:362 → #0c2033 | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-0d151e | 50-theme-tokens.css:363 → #0d151e | 00-foundation.css, 20-feature-components.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-0d1b2b | 50-theme-tokens.css:364 → #0d1b2b | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-0d263b | 50-theme-tokens.css:365 → #0d263b | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-0f161e | 50-theme-tokens.css:366 → #0f161e | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-10110f | 50-theme-tokens.css:367 → #10110f | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-101113 | 50-theme-tokens.css:368 → #101113 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-101923 | 50-theme-tokens.css:369 → #101923 | 00-foundation.css, 20-feature-components.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-101a23 | 50-theme-tokens.css:370 → #101a23 | 20-feature-components.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-101a25 | 50-theme-tokens.css:371 → #101a25 | 00-foundation.css, 20-feature-components.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-102219 | 50-theme-tokens.css:372 → #102219 | 10-theme-and-oasis.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-10253a | 50-theme-tokens.css:373 → #10253a | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-10263a | 50-theme-tokens.css:374 → #10263a | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-10283d | 50-theme-tokens.css:375 → #10283d | 00-foundation.css, 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-10283e | 50-theme-tokens.css:376 → #10283e | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-102a40 | 50-theme-tokens.css:377 → #102a40 | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-102b41 | 50-theme-tokens.css:378 → #102b41 | 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-102b42 | 50-theme-tokens.css:379 → #102b42 | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-102b43 | 50-theme-tokens.css:380 → #102b43 | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-111315 | 50-theme-tokens.css:381 → #111315 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-111a23 | 50-theme-tokens.css:382 → #111a23 | 00-foundation.css, 20-feature-components.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-111b25 | 50-theme-tokens.css:383 → #111b25 | 00-foundation.css, 20-feature-components.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-111c28 | 50-theme-tokens.css:384 → #111c28 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-120e0b | 50-theme-tokens.css:385 → #120e0b | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-12283d | 50-theme-tokens.css:386 → #12283d | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-122a40 | 50-theme-tokens.css:387 → #122a40 | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-123c55 | 50-theme-tokens.css:388 → #123c55 | 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-12618e | 50-theme-tokens.css:389 → #12618e | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-142b40 | 50-theme-tokens.css:390 → #142b40 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-151514 | 50-theme-tokens.css:391 → #151514 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-151719 | 50-theme-tokens.css:392 → #151719 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-151d26 | 50-theme-tokens.css:393 → #151d26 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-151f29 | 50-theme-tokens.css:394 → #151f29 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-164b6a | 50-theme-tokens.css:395 → #164b6a | 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-16794b | 50-theme-tokens.css:396 → #16794b | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-17110d | 50-theme-tokens.css:397 → #17110d | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-171613 | 50-theme-tokens.css:398 → #171613 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-171715 | 50-theme-tokens.css:399 → #171715 | 00-foundation.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-171717 | 50-theme-tokens.css:400 → #171717 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-171719 | 50-theme-tokens.css:401 → #171719 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-171817 | 50-theme-tokens.css:402 → #171817 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-17181a | 50-theme-tokens.css:403 → #17181a | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-17191c | 50-theme-tokens.css:404 → #17191c | 00-foundation.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-172635 | 50-theme-tokens.css:405 → #172635 | 10-theme-and-oasis.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-172c20 | 50-theme-tokens.css:406 → #172c20 | 10-theme-and-oasis.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-172d21 | 50-theme-tokens.css:407 → #172d21 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-17364d | 50-theme-tokens.css:408 → #17364d | 10-theme-and-oasis.css, 20-feature-components.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-17364e | 50-theme-tokens.css:409 → #17364e | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-18191b | 50-theme-tokens.css:410 → #18191b | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-183047 | 50-theme-tokens.css:411 → #183047 | 20-feature-components.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-185b7e | 50-theme-tokens.css:412 → #185b7e | 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-191719 | 50-theme-tokens.css:413 → #191719 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-191917 | 50-theme-tokens.css:414 → #191917 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-191a18 | 50-theme-tokens.css:415 → #191a18 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-191a1c | 50-theme-tokens.css:416 → #191a1c | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-191c1f | 50-theme-tokens.css:417 → #191c1f | 00-foundation.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-1a2733 | 50-theme-tokens.css:418 → #1a2733 | 00-foundation.css, 20-feature-components.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-1a2d3d | 50-theme-tokens.css:419 → #1a2d3d | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-1b1410 | 50-theme-tokens.css:420 → #1b1410 | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-1b1a17 | 50-theme-tokens.css:421 → #1b1a17 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-1b2632 | 50-theme-tokens.css:422 → #1b2632 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-1d1b1d | 50-theme-tokens.css:423 → #1d1b1d | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-1d3828 | 50-theme-tokens.css:424 → #1d3828 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-1f6feb | 50-theme-tokens.css:425 → #1f6feb | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-201a1c | 50-theme-tokens.css:426 → #201a1c | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-202326 | 50-theme-tokens.css:427 → #202326 | 00-foundation.css, 10-theme-and-oasis.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-20252b | 50-theme-tokens.css:428 → #20252b | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-203a29 | 50-theme-tokens.css:429 → #203a29 | 10-theme-and-oasis.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-211711 | 50-theme-tokens.css:430 → #211711 | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-211812 | 50-theme-tokens.css:431 → #211812 | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-21191b | 50-theme-tokens.css:432 → #21191b | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-211b12 | 50-theme-tokens.css:433 → #211b12 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-211b1d | 50-theme-tokens.css:434 → #211b1d | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-211d19 | 50-theme-tokens.css:435 → #211d19 | 00-foundation.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-211e19 | 50-theme-tokens.css:436 → #211e19 | 00-foundation.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-211f1a | 50-theme-tokens.css:437 → #211f1a | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-22211f | 50-theme-tokens.css:438 → #22211f | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-23743a | 50-theme-tokens.css:439 → #23743a | 10-theme-and-oasis.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-241811 | 50-theme-tokens.css:440 → #241811 | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-242225 | 50-theme-tokens.css:441 → #242225 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-242321 | 50-theme-tokens.css:442 → #242321 | 00-foundation.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-25292d | 50-theme-tokens.css:443 → #25292d | 00-foundation.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-26231e | 50-theme-tokens.css:444 → #26231e | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-281b14 | 50-theme-tokens.css:445 → #281b14 | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-28a7d5 | 50-theme-tokens.css:446 → #28a7d5 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-29251f | 50-theme-tokens.css:447 → #29251f | 00-foundation.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-29261f | 50-theme-tokens.css:448 → #29261f | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-292d30 | 50-theme-tokens.css:449 → #292d30 | 00-foundation.css, 10-theme-and-oasis.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-292d31 | 50-theme-tokens.css:450 → #292d31 | 00-foundation.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-29465e | 50-theme-tokens.css:451 → #29465e | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-2b1e16 | 50-theme-tokens.css:452 → #2b1e16 | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-2b261f | 50-theme-tokens.css:453 → #2b261f | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-2b2925 | 50-theme-tokens.css:454 → #2b2925 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-2c2018 | 50-theme-tokens.css:455 → #2c2018 | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-2c3947 | 50-theme-tokens.css:456 → #2c3947 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-302219 | 50-theme-tokens.css:457 → #302219 | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-302326 | 50-theme-tokens.css:458 → #302326 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-30291f | 50-theme-tokens.css:459 → #30291f | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-302d28 | 50-theme-tokens.css:460 → #302d28 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-30485d | 50-theme-tokens.css:461 → #30485d | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-31513b | 50-theme-tokens.css:462 → #31513b | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-315e79 | 50-theme-tokens.css:463 → #315e79 | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-334455 | 50-theme-tokens.css:464 → #334455 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-34251c | 50-theme-tokens.css:465 → #34251c | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-344054 | 50-theme-tokens.css:466 → #344054 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-344352 | 50-theme-tokens.css:467 → #344352 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-34495e | 50-theme-tokens.css:468 → #34495e | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-344b5e | 50-theme-tokens.css:469 → #344b5e | 20-feature-components.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-344e63 | 50-theme-tokens.css:470 → #344e63 | 20-feature-components.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-35312a | 50-theme-tokens.css:471 → #35312a | 00-foundation.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-38271d | 50-theme-tokens.css:472 → #38271d | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-38291f | 50-theme-tokens.css:473 → var(--tt-theme-ui-button-bottom) | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-38342e | 50-theme-tokens.css:474 → #38342e | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-386b89 | 50-theme-tokens.css:475 → #386b89 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-3a291f | 50-theme-tokens.css:476 → #3a291f | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-3a7898 | 50-theme-tokens.css:477 → #3a7898 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-3b2a20 | 50-theme-tokens.css:478 → #3b2a20 | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-3d1b20 | 50-theme-tokens.css:479 → #3d1b20 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-403033 | 50-theme-tokens.css:480 → #403033 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-41627f | 50-theme-tokens.css:481 → #41627f | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-482329 | 50-theme-tokens.css:482 → #482329 | 20-feature-components.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-496653 | 50-theme-tokens.css:483 → #496653 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-496b56 | 50-theme-tokens.css:484 → #496b56 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-4a3325 | 50-theme-tokens.css:485 → #4a3325 | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-4b936b | 50-theme-tokens.css:486 → #4b936b | 10-theme-and-oasis.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-4bdfff | 50-theme-tokens.css:487 → #4bdfff | 10-theme-and-oasis.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-4c3628 | 50-theme-tokens.css:488 → #4c3628 | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-4f5963 | 50-theme-tokens.css:489 → #4f5963 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-51432d | 50-theme-tokens.css:490 → #51432d | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-51483a | 50-theme-tokens.css:491 → #51483a | 00-foundation.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-523b2b | 50-theme-tokens.css:492 → #523b2b | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-55765d | 50-theme-tokens.css:493 → #55765d | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-58745c | 50-theme-tokens.css:494 → #58745c | 10-theme-and-oasis.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-5e8065 | 50-theme-tokens.css:495 → #5e8065 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-604735 | 50-theme-tokens.css:496 → #604735 | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-62e6a5 | 50-theme-tokens.css:497 → #62e6a5 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-65e7ff | 50-theme-tokens.css:498 → #65e7ff | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-667085 | 50-theme-tokens.css:499 → #667085 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-66717d | 50-theme-tokens.css:500 → #66717d | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-66856b | 50-theme-tokens.css:501 → #66856b | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-6a737c | 50-theme-tokens.css:502 → #6a737c | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-6d9273 | 50-theme-tokens.css:503 → #6d9273 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-72b895 | 50-theme-tokens.css:504 → #72b895 | 10-theme-and-oasis.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-75464b | 50-theme-tokens.css:505 → #75464b | 20-feature-components.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-79d8f4 | 50-theme-tokens.css:506 → #79d8f4 | 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-7beaff | 50-theme-tokens.css:507 → #7beaff | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-7ee2a8 | 50-theme-tokens.css:508 → #7ee2a8 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-7f8d9c | 50-theme-tokens.css:509 → #7f8d9c | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-7fe5ff | 50-theme-tokens.css:510 → #7fe5ff | 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-805056 | 50-theme-tokens.css:511 → #805056 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-806b49 | 50-theme-tokens.css:512 → #806b49 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-81383e | 50-theme-tokens.css:513 → #81383e | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-8edcf3 | 50-theme-tokens.css:514 → #8edcf3 | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-8f9baa | 50-theme-tokens.css:515 → #8f9baa | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-8fa9bc | 50-theme-tokens.css:516 → #8fa9bc | 20-feature-components.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-91a4b7 | 50-theme-tokens.css:517 → #91a4b7 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-9a6700 | 50-theme-tokens.css:518 → #9a6700 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-9aa7b5 | 50-theme-tokens.css:519 → #9aa7b5 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-9bbbd0 | 50-theme-tokens.css:520 → #9bbbd0 | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-9fc9dc | 50-theme-tokens.css:521 → #9fc9dc | 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-a34b50 | 50-theme-tokens.css:522 → #a34b50 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-a6e0a9 | 50-theme-tokens.css:523 → #a6e0a9 | 10-theme-and-oasis.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-a94343 | 50-theme-tokens.css:524 → #a94343 | 00-foundation.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-a9854e | 50-theme-tokens.css:525 → #a9854e | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-a9c9dc | 50-theme-tokens.css:526 → #a9c9dc | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-aab7c4 | 50-theme-tokens.css:527 → #aab7c4 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-b29359 | 50-theme-tokens.css:528 → #b29359 | 00-foundation.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-b42318 | 50-theme-tokens.css:529 → #b42318 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-b8aaa5 | 50-theme-tokens.css:530 → #b8aaa5 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-b8c4b5 | 50-theme-tokens.css:531 → #b8c4b5 | 10-theme-and-oasis.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-b9afa1 | 50-theme-tokens.css:532 → #b9afa1 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-bd7774 | 50-theme-tokens.css:533 → #bd7774 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-c16b70 | 50-theme-tokens.css:534 → #c16b70 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-c5a36b | 50-theme-tokens.css:535 → #c5a36b | 00-foundation.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-c5a66b | 50-theme-tokens.css:536 → #c5a66b | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-c65b64 | 50-theme-tokens.css:537 → #c65b64 | 20-feature-components.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-c6a36b | 50-theme-tokens.css:538 → #c6a36b | 10-theme-and-oasis.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-c7a461 | 50-theme-tokens.css:539 → #c7a461 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-c8efff | 50-theme-tokens.css:540 → #c8efff | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-c9a66b | 50-theme-tokens.css:541 → #c9a66b | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-c9ad70 | 50-theme-tokens.css:542 → #c9ad70 | 10-theme-and-oasis.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-c9efff | 50-theme-tokens.css:543 → #c9efff | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-cbd5e1 | 50-theme-tokens.css:544 → #cbd5e1 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-cbdce8 | 50-theme-tokens.css:545 → #cbdce8 | 20-feature-components.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-cfd7df | 50-theme-tokens.css:546 → #cfd7df | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-d0d7de | 50-theme-tokens.css:547 → #d0d7de | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-d2b477 | 50-theme-tokens.css:548 → #d2b477 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-d5bd83 | 50-theme-tokens.css:549 → #d5bd83 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-d5dde5 | 50-theme-tokens.css:550 → #d5dde5 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-d8bd79 | 50-theme-tokens.css:551 → #d8bd79 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-d8f3ff | 50-theme-tokens.css:552 → #d8f3ff | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-d9f3ff | 50-theme-tokens.css:553 → #d9f3ff | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-d9f4ff | 50-theme-tokens.css:554 → #d9f4ff | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-dbe5ef | 50-theme-tokens.css:555 → #dbe5ef | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-dce4ec | 50-theme-tokens.css:556 → #dce4ec | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-dce6ef | 50-theme-tokens.css:557 → #dce6ef | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-dcecf6 | 50-theme-tokens.css:558 → #dcecf6 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-dfe5ea | 50-theme-tokens.css:559 → #dfe5ea | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e0c98f | 50-theme-tokens.css:560 → #e0c98f | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e1e7ec | 50-theme-tokens.css:561 → #e1e7ec | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e4f4ff | 50-theme-tokens.css:562 → #e4f4ff | 10-theme-and-oasis.css, 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e4f5ff | 50-theme-tokens.css:563 → #e4f5ff | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e5e9ed | 50-theme-tokens.css:564 → #e5e9ed | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e5f4ff | 50-theme-tokens.css:565 → #e5f4ff | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e6edf3 | 50-theme-tokens.css:566 → #e6edf3 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e6f5ff | 50-theme-tokens.css:567 → #e6f5ff | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e6f6ff | 50-theme-tokens.css:568 → #e6f6ff | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e7f3fc | 50-theme-tokens.css:569 → #e7f3fc | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e7f5ff | 50-theme-tokens.css:570 → #e7f5ff | 20-feature-components.css, 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e7f6ff | 50-theme-tokens.css:571 → #e7f6ff | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e8d1a0 | 50-theme-tokens.css:572 → #e8d1a0 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e8f5ff | 50-theme-tokens.css:573 → #e8f5ff | 20-feature-components.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e8f6ff | 50-theme-tokens.css:574 → #e8f6ff | 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e8f7ff | 50-theme-tokens.css:575 → #e8f7ff | 10-theme-and-oasis.css, 20-feature-components.css, 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e9dfcc | 50-theme-tokens.css:576 → #e9dfcc | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e9eef4 | 50-theme-tokens.css:577 → #e9eef4 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-e9faff | 50-theme-tokens.css:578 → #e9faff | 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-ead7a5 | 50-theme-tokens.css:579 → #ead7a5 | 10-theme-and-oasis.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-eaf7ff | 50-theme-tokens.css:580 → #eaf7ff | 00-foundation.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-eaf8ff | 50-theme-tokens.css:581 → #eaf8ff | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-edf5fa | 50-theme-tokens.css:582 → #edf5fa | 20-feature-components.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-eee5d5 | 50-theme-tokens.css:583 → #eee5d5 | 00-foundation.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-eee6d8 | 50-theme-tokens.css:584 → #eee6d8 | 00-foundation.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-eee8e4 | 50-theme-tokens.css:585 → #eee8e4 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-eee9dc | 50-theme-tokens.css:586 → #eee9dc | 10-theme-and-oasis.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-eee9e4 | 50-theme-tokens.css:587 → #eee9e4 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-eeeae3 | 50-theme-tokens.css:588 → #eeeae3 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-eef2f6 | 50-theme-tokens.css:589 → #eef2f6 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-eef6ff | 50-theme-tokens.css:590 → #eef6ff | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-efbf88 | 50-theme-tokens.css:591 → #efbf88 | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-effaff | 50-theme-tokens.css:592 → #effaff | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f0cda4 | 50-theme-tokens.css:593 → var(--tt-theme-accent-bright) | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f0dfcf | 50-theme-tokens.css:594 → #f0dfcf | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f0e4df | 50-theme-tokens.css:595 → #f0e4df | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f0e5df | 50-theme-tokens.css:596 → #f0e5df | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f0e9e5 | 50-theme-tokens.css:597 → #f0e9e5 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f0eadb | 50-theme-tokens.css:598 → #f0eadb | 10-theme-and-oasis.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f0ecdf | 50-theme-tokens.css:599 → #f0ecdf | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f0f6fc | 50-theme-tokens.css:600 → #f0f6fc | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f0f9ff | 50-theme-tokens.css:601 → #f0f9ff | 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f0fbff | 50-theme-tokens.css:602 → #f0fbff | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f1eadb | 50-theme-tokens.css:603 → #f1eadb | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f2e9e5 | 50-theme-tokens.css:604 → #f2e9e5 | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f2eddf | 50-theme-tokens.css:605 → #f2eddf | 10-theme-and-oasis.css, 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f2fbff | 50-theme-tokens.css:606 → #f2fbff | 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f3ebdd | 50-theme-tokens.css:607 → #f3ebdd | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f3fbff | 50-theme-tokens.css:608 → #f3fbff | 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f4f7fa | 50-theme-tokens.css:609 → #f4f7fa | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f4f8fc | 50-theme-tokens.css:610 → #f4f8fc | 00-foundation.css, 20-feature-components.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f5efeb | 50-theme-tokens.css:611 → #f5efeb | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f7fbfe | 50-theme-tokens.css:612 → #f7fbfe | 20-feature-components.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-f8fafc | 50-theme-tokens.css:613 → #f8fafc | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-fbfcfd | 50-theme-tokens.css:614 → #fbfcfd | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-ff9b91 | 50-theme-tokens.css:615 → #ff9b91 | 10-theme-and-oasis.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-ff9b9f | 50-theme-tokens.css:616 → #ff9b9f | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-ffaaa0 | 50-theme-tokens.css:617 → #ffaaa0 | 10-theme-and-oasis.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-ffd0d0 | 50-theme-tokens.css:618 → #ffd0d0 | 20-feature-components.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-fff | 50-theme-tokens.css:619 → #fff | 00-foundation.css, 10-theme-and-oasis.css, 20-feature-components.css, 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-fff0dc | 50-theme-tokens.css:620 → #fff0dc | 30-responsive-and-surface-overrides.css, 40-latest-feature-overrides.css, 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-fff0df | 50-theme-tokens.css:621 → var(--tt-theme-brand-text) | 30-responsive-and-surface-overrides.css, 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-fff0eb | 50-theme-tokens.css:622 → #fff0eb | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-fff0f0 | 50-theme-tokens.css:623 → #fff0f0 | 00-foundation.css, 20-feature-components.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-fff1e4 | 50-theme-tokens.css:624 → #fff1e4 | 60-punch-theme-system.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-fff2ed | 50-theme-tokens.css:625 → #fff2ed | 30-responsive-and-surface-overrides.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-raw-color-fff7e6 | 50-theme-tokens.css:626 → #fff7e6 | 00-foundation.css | 待人工映射（raw 色不可由名稱判語意） | 是 | 是：名稱不足以判定 |
| --tt-shadow-dark | 20-feature-components.css:248 → 0 12px 30px rgba(0,0,0,.22) | 20-feature-components.css | effect.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-shadow-light | 20-feature-components.css:249 → 0 5px 18px rgba(24,48,72,.07) | 20-feature-components.css | effect.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-text | 30-responsive-and-surface-overrides.css:1436 → var(--tt-raw-color-eee9e4)<br>50-theme-tokens.css:198 → var(--tt-theme-text) | 30-responsive-and-surface-overrides.css | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-theme-accent | 50-theme-tokens.css:17 → #d9a16e | 50-theme-tokens.css, 60-punch-theme-system.css | color.accent.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-accent-bright | 50-theme-tokens.css:18 → #f0cda4 | 50-theme-tokens.css, 60-punch-theme-system.css | color.accent.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-accent-deep | 50-theme-tokens.css:19 → #996443 | 50-theme-tokens.css, 60-punch-theme-system.css | color.accent.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-accent-ink | 50-theme-tokens.css:68 → #2a1a12 | 60-punch-theme-system.css | color.foreground.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-bg | 50-theme-tokens.css:6 → #181512 | 50-theme-tokens.css, 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-bg-deep | 50-theme-tokens.css:7 → #100d0b | 50-theme-tokens.css, 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-border | 50-theme-tokens.css:13 → rgba(211, 164, 126, .34) | 50-theme-tokens.css, 60-punch-theme-system.css | color.border.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-border-soft | 50-theme-tokens.css:15 → rgba(193, 160, 137, .23) | 50-theme-tokens.css, 60-punch-theme-system.css | color.border.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-border-strong | 50-theme-tokens.css:14 → rgba(229, 178, 137, .62) | 50-theme-tokens.css, 60-punch-theme-system.css | color.border.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-brand-bg | 50-theme-tokens.css:46 → #30241d | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-brand-bg-deep | 50-theme-tokens.css:47 → #1b1713 | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-brand-bg-soft | 50-theme-tokens.css:48 → #292019 | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-brand-border | 50-theme-tokens.css:49 → rgba(218,164,120,.56) | 60-punch-theme-system.css | color.border.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-brand-chip | 50-theme-tokens.css:75 → rgba(79,52,36,.36) | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-brand-chip-border | 50-theme-tokens.css:76 → rgba(220,171,132,.44) | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-brand-divider-blossom | 50-theme-tokens.css:81 → rgba(214,155,159,.32) | 60-punch-theme-system.css | color.border.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-brand-edge | 50-theme-tokens.css:74 → rgba(226,176,134,.15) | 60-punch-theme-system.css | color.border.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-brand-emblem-highlight | 50-theme-tokens.css:80 → rgba(255,235,214,.14) | 60-punch-theme-system.css | 待人工映射 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-brand-emblem-ring | 50-theme-tokens.css:79 → rgba(223,130,71,.06) | 60-punch-theme-system.css | 待人工映射 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-brand-emblem-text | 50-theme-tokens.css:78 → #f4c79d | 60-punch-theme-system.css | color.foreground.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-brand-glow | 50-theme-tokens.css:72 → rgba(214,132,77,.16) | 60-punch-theme-system.css | effect.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-brand-inner-highlight | 50-theme-tokens.css:73 → rgba(255,232,207,.07) | 50-theme-tokens.css, 60-punch-theme-system.css | 待人工映射 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-brand-kicker | 50-theme-tokens.css:52 → #edb487 | 60-punch-theme-system.css | 待人工映射 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-brand-muted | 50-theme-tokens.css:51 → #d1bdab | 60-punch-theme-system.css | color.foreground.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-brand-shadow | 50-theme-tokens.css:53 → rgba(0,0,0,.34) | 60-punch-theme-system.css | effect.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-brand-text | 50-theme-tokens.css:50 → #fff0df | 50-theme-tokens.css, 60-punch-theme-system.css | color.foreground.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-brand-version-border | 50-theme-tokens.css:77 → rgba(255,225,192,.72) | 60-punch-theme-system.css | color.border.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-command-inset | 50-theme-tokens.css:88 → rgba(24,18,14,.55) | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-crimson | 50-theme-tokens.css:25 → #8f4939 | 50-theme-tokens.css, 60-punch-theme-system.css | status.danger 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-crimson-bright | 50-theme-tokens.css:26 → #c46b50 | 50-theme-tokens.css, 60-punch-theme-system.css | status.danger 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-crimson-deep | 50-theme-tokens.css:27 → #512b25 | 50-theme-tokens.css, 60-punch-theme-system.css | status.danger 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-danger | 50-theme-tokens.css:32 → #e18b79 | 50-theme-tokens.css, 60-punch-theme-system.css | status.danger 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-focus | 50-theme-tokens.css:34 → #f0cda4 | 50-theme-tokens.css, 60-punch-theme-system.css | 待人工映射 | 否/未判定 | 是：名稱不足以判定 |
| --tt-theme-info | 50-theme-tokens.css:33 → #d0b9a9 | 50-theme-tokens.css, 60-punch-theme-system.css | status.info 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-input | 50-theme-tokens.css:12 → #171310 | 50-theme-tokens.css, 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-inset | 50-theme-tokens.css:11 → #191411 | 50-theme-tokens.css, 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-memorial-bg | 50-theme-tokens.css:54 → #30231b | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-memorial-bg-soft | 50-theme-tokens.css:55 → #211914 | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-memorial-copy | 50-theme-tokens.css:60 → #e0c9b4 | （CSS 中未見 var() 引用） | 待人工映射 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-memorial-copy-shadow | 50-theme-tokens.css:87 → rgba(0,0,0,.42) | 60-punch-theme-system.css | effect.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-memorial-kicker-shadow | 50-theme-tokens.css:85 → rgba(0,0,0,.4) | 60-punch-theme-system.css | effect.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-memorial-shade-fade | 50-theme-tokens.css:83 → rgba(30,22,17,.04) | 60-punch-theme-system.css | effect.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-memorial-shade-fade-mobile | 50-theme-tokens.css:84 → rgba(30,22,17,.12) | 60-punch-theme-system.css | effect.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-memorial-shade-mid | 50-theme-tokens.css:57 → rgba(34,24,18,.94) | 60-punch-theme-system.css | effect.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-memorial-shade-soft | 50-theme-tokens.css:58 → rgba(34,24,18,.55) | 60-punch-theme-system.css | effect.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-memorial-shade-strong | 50-theme-tokens.css:56 → rgba(30,22,17,.99) | 60-punch-theme-system.css | effect.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-memorial-shadow-highlight | 50-theme-tokens.css:82 → rgba(255,232,211,.07) | （CSS 中未見 var() 引用） | effect.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-memorial-title | 50-theme-tokens.css:59 → #fff0df | 60-punch-theme-system.css | 待人工映射 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-memorial-title-shadow | 50-theme-tokens.css:86 → rgba(0,0,0,.38) | 60-punch-theme-system.css | effect.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-muted | 50-theme-tokens.css:21 → #c7b4a3 | 50-theme-tokens.css, 60-punch-theme-system.css | color.foreground.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-muted-strong | 50-theme-tokens.css:22 → #ddcabb | 50-theme-tokens.css, 60-punch-theme-system.css | color.foreground.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-page-accent | 50-theme-tokens.css:109 → var(--tt-theme-accent) | 60-punch-theme-system.css | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-theme-page-accent-bright | 50-theme-tokens.css:110 → var(--tt-theme-accent-bright) | 60-punch-theme-system.css | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-theme-page-chip | 50-theme-tokens.css:103 → rgba(112, 73, 45, .42) | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-page-glow | 50-theme-tokens.css:43 → rgba(170,103,62,.16) | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-page-glow-bottom | 50-theme-tokens.css:69 → rgba(97,78,58,.13) | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-page-glow-secondary | 50-theme-tokens.css:44 → rgba(121,91,65,.13) | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-page-glow-soft | 50-theme-tokens.css:101 → rgba(218, 157, 105, .13) | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-page-inset | 50-theme-tokens.css:96 → #1a1410 | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-page-line | 50-theme-tokens.css:104 → var(--tt-theme-border) | 60-punch-theme-system.css | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-theme-page-line-soft | 50-theme-tokens.css:106 → var(--tt-theme-border-soft) | 60-punch-theme-system.css | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-theme-page-line-strong | 50-theme-tokens.css:105 → var(--tt-theme-border-strong) | 60-punch-theme-system.css | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-theme-page-muted | 50-theme-tokens.css:108 → var(--tt-theme-muted) | 60-punch-theme-system.css | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-theme-page-panel | 50-theme-tokens.css:93 → #30251e | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-page-panel-raised | 50-theme-tokens.css:94 → #3b2c22 | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-page-panel-soft | 50-theme-tokens.css:95 → #4a3528 | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-page-row-a | 50-theme-tokens.css:97 → rgba(76, 51, 36, .46) | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-page-row-b | 50-theme-tokens.css:98 → rgba(40, 29, 22, .72) | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-page-selected | 50-theme-tokens.css:99 → rgba(210, 145, 83, .17) | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-page-selected-edge | 50-theme-tokens.css:100 → rgba(230, 174, 119, .9) | 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-page-table-head | 50-theme-tokens.css:102 → #503a2c | （CSS 中未見 var() 引用） | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-page-text | 50-theme-tokens.css:107 → var(--tt-theme-text) | 60-punch-theme-system.css | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --tt-theme-punch-blossom | 50-theme-tokens.css:37 → #d69b9f | 60-punch-theme-system.css | color.accent.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-punch-blossom-glow | 50-theme-tokens.css:40 → rgba(214,155,159,.16) | 50-theme-tokens.css | color.accent.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-punch-glow | 50-theme-tokens.css:42 → rgba(223,130,71,.22) | 50-theme-tokens.css, 60-punch-theme-system.css | effect.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-punch-moss | 50-theme-tokens.css:38 → #71835e | 50-theme-tokens.css, 60-punch-theme-system.css | color.accent.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-punch-moss-deep | 50-theme-tokens.css:39 → #4b6044 | 50-theme-tokens.css | color.accent.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-punch-orange | 50-theme-tokens.css:35 → #df8247 | 50-theme-tokens.css, 60-punch-theme-system.css | 待人工映射 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-punch-orange-soft | 50-theme-tokens.css:36 → #efad76 | 60-punch-theme-system.css | 待人工映射 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-punch-parchment | 50-theme-tokens.css:41 → #f2dfc9 | （CSS 中未見 var() 引用） | 待人工映射 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-shadow | 50-theme-tokens.css:89 → 0 12px 30px rgba(0, 0, 0, .28) | 50-theme-tokens.css | effect.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-shadow-soft | 50-theme-tokens.css:90 → 0 5px 16px rgba(0, 0, 0, .20) | 50-theme-tokens.css, 60-punch-theme-system.css | effect.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-steel | 50-theme-tokens.css:23 → #b8a79a | 50-theme-tokens.css | color.accent.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-steel-deep | 50-theme-tokens.css:24 → #766257 | 50-theme-tokens.css | color.accent.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-success | 50-theme-tokens.css:30 → #91bb96 | 50-theme-tokens.css, 60-punch-theme-system.css | status.success 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-surface | 50-theme-tokens.css:8 → #28211d | 50-theme-tokens.css, 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-surface-raised | 50-theme-tokens.css:9 → #332822 | 50-theme-tokens.css, 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-surface-soft | 50-theme-tokens.css:10 → #41322a | 50-theme-tokens.css, 60-punch-theme-system.css | color.background.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-text | 50-theme-tokens.css:20 → #f4ece2 | 50-theme-tokens.css, 60-punch-theme-system.css | color.foreground.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-ui-button-bottom | 50-theme-tokens.css:62 → #38291f | 50-theme-tokens.css, 60-punch-theme-system.css | 待人工映射 | 否/未判定 | 是：名稱不足以判定 |
| --tt-theme-ui-button-secondary | 50-theme-tokens.css:63 → #4a382d | 60-punch-theme-system.css | 待人工映射 | 否/未判定 | 是：名稱不足以判定 |
| --tt-theme-ui-button-secondary-deep | 50-theme-tokens.css:64 → #2b211b | 60-punch-theme-system.css | 待人工映射 | 否/未判定 | 是：名稱不足以判定 |
| --tt-theme-ui-button-top | 50-theme-tokens.css:61 → #5a4333 | 60-punch-theme-system.css | 待人工映射 | 否/未判定 | 是：名稱不足以判定 |
| --tt-theme-ui-dispatch-mid | 50-theme-tokens.css:65 → #954d3a | 60-punch-theme-system.css | 待人工映射 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-ui-dispatch-text | 50-theme-tokens.css:66 → #fff4e9 | 60-punch-theme-system.css | color.foreground.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-ui-table-head | 50-theme-tokens.css:67 → #49352a | 60-punch-theme-system.css | 待人工映射 | 否/未判定 | 是：名稱不足以判定 |
| --tt-theme-warning | 50-theme-tokens.css:31 → #e2bb78 | 50-theme-tokens.css, 60-punch-theme-system.css | status.warning 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-wave-fake-bg | 50-theme-tokens.css:120 → #3b3029 | （CSS 中未見 var() 引用） | data.wave.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-wave-fake-border | 50-theme-tokens.css:125 → var(--tt-theme-border-strong) | （CSS 中未見 var() 引用） | data.wave.* 候選 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-wave-fake-bottom | 50-theme-tokens.css:123 → #2c241f | （CSS 中未見 var() 引用） | data.wave.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-wave-fake-glow | 50-theme-tokens.css:126 → rgba(217,161,110,.16) | （CSS 中未見 var() 引用） | data.wave.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-wave-fake-mid | 50-theme-tokens.css:122 → #51443b | （CSS 中未見 var() 引用） | data.wave.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-wave-fake-text | 50-theme-tokens.css:124 → var(--tt-theme-text) | （CSS 中未見 var() 引用） | data.wave.* 候選 | 是 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-wave-fake-top | 50-theme-tokens.css:121 → #89786c | （CSS 中未見 var() 引用） | data.wave.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-wave-true-bg | 50-theme-tokens.css:113 → #8f4939 | （CSS 中未見 var() 引用） | data.wave.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-wave-true-border | 50-theme-tokens.css:118 → #d79a7d | （CSS 中未見 var() 引用） | data.wave.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-wave-true-bottom | 50-theme-tokens.css:116 → #512b25 | （CSS 中未見 var() 引用） | data.wave.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-wave-true-glow | 50-theme-tokens.css:119 → rgba(196,107,80,.26) | （CSS 中未見 var() 引用） | data.wave.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-wave-true-mid | 50-theme-tokens.css:115 → #8f4939 | （CSS 中未見 var() 引用） | data.wave.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-wave-true-text | 50-theme-tokens.css:117 → #fff4e9 | （CSS 中未見 var() 引用） | data.wave.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-wave-true-top | 50-theme-tokens.css:114 → #c46b50 | （CSS 中未見 var() 引用） | data.wave.* 候選 | 否/未判定 | 是：功能／品牌／資料視覺專用，待 owner 確認 |
| --tt-theme-wrap-border | 50-theme-tokens.css:71 → rgba(205,154,111,.13) | 60-punch-theme-system.css | color.border.* 候選 | 否/未判定 | 未見特殊標記，仍待確認 |
| --tt-theme-wrap-tint | 50-theme-tokens.css:45 → rgba(47,35,27,.28) | 60-punch-theme-system.css | 待人工映射 | 否/未判定 | 是：名稱不足以判定 |
| --tt-theme-wrap-tint-secondary | 50-theme-tokens.css:70 → rgba(22,17,14,.22) | 60-punch-theme-system.css | 待人工映射 | 否/未判定 | 是：名稱不足以判定 |
| --ui-bg | 00-foundation.css:2212 → var(--tt-raw-color-17191c)<br>50-theme-tokens.css:317 → var(--tt-theme-bg) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --ui-gold | 00-foundation.css:2214 → var(--tt-raw-color-c5a36b)<br>50-theme-tokens.css:325 → var(--tt-theme-accent) | 00-foundation.css | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --ui-gold-hi | 00-foundation.css:2214 → #e0c48e<br>50-theme-tokens.css:326 → var(--tt-theme-accent-bright) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --ui-line | 00-foundation.css:2213 → #42484e<br>50-theme-tokens.css:321 → var(--tt-theme-border) | 00-foundation.css | color.border.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --ui-line-soft | 00-foundation.css:2213 → #353a40<br>50-theme-tokens.css:322 → var(--tt-theme-border-soft) | （CSS 中未見 var() 引用） | color.border.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --ui-muted | 00-foundation.css:2213 → #a9a69f<br>50-theme-tokens.css:324 → var(--tt-theme-muted) | 00-foundation.css | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --ui-panel | 00-foundation.css:2212 → #222529<br>50-theme-tokens.css:318 → var(--tt-theme-surface) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --ui-panel-2 | 00-foundation.css:2212 → var(--tt-raw-color-292d31)<br>50-theme-tokens.css:319 → var(--tt-theme-surface-raised) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --ui-panel-3 | 00-foundation.css:2212 → #30353a<br>50-theme-tokens.css:320 → var(--tt-theme-surface-soft) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --ui-red | 00-foundation.css:2214 → var(--tt-raw-color-a94343)<br>50-theme-tokens.css:327 → var(--tt-theme-crimson) | （CSS 中未見 var() 引用） | status.danger 候選 | 是 | 未見特殊標記，仍待確認 |
| --ui-red-hi | 00-foundation.css:2214 → #c65b5b<br>50-theme-tokens.css:328 → var(--tt-theme-crimson-bright) | （CSS 中未見 var() 引用） | status.danger 候選 | 是 | 未見特殊標記，仍待確認 |
| --ui-text | 00-foundation.css:2213 → var(--tt-raw-color-eeeae3)<br>50-theme-tokens.css:323 → var(--tt-theme-text) | 00-foundation.css | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v321-bg | 30-responsive-and-surface-overrides.css:412 → #11110f<br>50-theme-tokens.css:177 → var(--tt-theme-bg) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v321-blue-muted | 30-responsive-and-surface-overrides.css:422 → #263039<br>50-theme-tokens.css:187 → var(--tt-theme-steel-deep) | （CSS 中未見 var() 引用） | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v321-gold | 30-responsive-and-surface-overrides.css:418 → #d6b878<br>50-theme-tokens.css:183 → var(--tt-theme-accent) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v321-gold-soft | 30-responsive-and-surface-overrides.css:419 → #c8b58e<br>50-theme-tokens.css:184 → var(--tt-theme-muted-strong) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v321-inset | 30-responsive-and-surface-overrides.css:415 → #151513<br>50-theme-tokens.css:180 → var(--tt-theme-inset) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v321-line | 30-responsive-and-surface-overrides.css:416 → rgba(174,145,91,.42)<br>50-theme-tokens.css:181 → var(--tt-theme-border) | 30-responsive-and-surface-overrides.css | color.border.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v321-line-strong | 30-responsive-and-surface-overrides.css:417 → rgba(195,164,105,.62)<br>50-theme-tokens.css:182 → var(--tt-theme-border-strong) | （CSS 中未見 var() 引用） | color.border.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v321-muted | 30-responsive-and-surface-overrides.css:421 → #aa9f8d<br>50-theme-tokens.css:186 → var(--tt-theme-muted) | 30-responsive-and-surface-overrides.css | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v321-panel | 30-responsive-and-surface-overrides.css:413 → var(--tt-raw-color-211f1a)<br>50-theme-tokens.css:178 → var(--tt-theme-surface) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v321-panel-hi | 30-responsive-and-surface-overrides.css:414 → #2b261e<br>50-theme-tokens.css:179 → var(--tt-theme-surface-raised) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v321-text | 30-responsive-and-surface-overrides.css:420 → var(--tt-raw-color-eee6d8)<br>50-theme-tokens.css:185 → var(--tt-theme-text) | 30-responsive-and-surface-overrides.css | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v335-bg | 30-responsive-and-surface-overrides.css:2090 → var(--tt-raw-color-101113)<br>50-theme-tokens.css:201 → var(--tt-theme-bg) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v335-gold | 30-responsive-and-surface-overrides.css:2099 → var(--tt-raw-color-c7a461)<br>50-theme-tokens.css:210 → var(--tt-theme-accent) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v335-inset | 30-responsive-and-surface-overrides.css:2093 → var(--tt-raw-color-111315)<br>50-theme-tokens.css:204 → var(--tt-theme-inset) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v335-line | 30-responsive-and-surface-overrides.css:2094 → rgba(143,78,79,.46)<br>50-theme-tokens.css:205 → var(--tt-theme-border) | 30-responsive-and-surface-overrides.css | color.border.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v335-line-strong | 30-responsive-and-surface-overrides.css:2095 → #94565a<br>50-theme-tokens.css:206 → var(--tt-theme-border-strong) | （CSS 中未見 var() 引用） | color.border.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v335-muted | 30-responsive-and-surface-overrides.css:2101 → #b4a8a3<br>50-theme-tokens.css:212 → var(--tt-theme-muted) | 30-responsive-and-surface-overrides.css | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v335-panel | 30-responsive-and-surface-overrides.css:2091 → #1b1a1c<br>50-theme-tokens.css:202 → var(--tt-theme-surface) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v335-panel-2 | 30-responsive-and-surface-overrides.css:2092 → #211d1f<br>50-theme-tokens.css:203 → var(--tt-theme-surface-raised) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v335-red | 30-responsive-and-surface-overrides.css:2096 → #873b40<br>50-theme-tokens.css:207 → var(--tt-theme-crimson) | （CSS 中未見 var() 引用） | status.danger 候選 | 是 | 未見特殊標記，仍待確認 |
| --v335-red-deep | 30-responsive-and-surface-overrides.css:2098 → #54272d<br>50-theme-tokens.css:209 → var(--tt-theme-crimson-deep) | （CSS 中未見 var() 引用） | status.danger 候選 | 是 | 未見特殊標記，仍待確認 |
| --v335-red-hi | 30-responsive-and-surface-overrides.css:2097 → #a94e53<br>50-theme-tokens.css:208 → var(--tt-theme-crimson-bright) | （CSS 中未見 var() 引用） | status.danger 候選 | 是 | 未見特殊標記，仍待確認 |
| --v335-text | 30-responsive-and-surface-overrides.css:2100 → #eee9e5<br>50-theme-tokens.css:211 → var(--tt-theme-text) | 30-responsive-and-surface-overrides.css | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v393-bg | 30-responsive-and-surface-overrides.css:3509 → var(--tt-raw-color-17191c)<br>50-theme-tokens.css:234 → var(--tt-theme-bg) | 30-responsive-and-surface-overrides.css | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v393-gold | 30-responsive-and-surface-overrides.css:3511 → var(--tt-raw-color-c6a36b)<br>50-theme-tokens.css:240 → var(--tt-theme-accent) | 30-responsive-and-surface-overrides.css | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v393-gold-hi | 30-responsive-and-surface-overrides.css:3511 → #e0c38f<br>50-theme-tokens.css:241 → var(--tt-theme-accent-bright) | （CSS 中未見 var() 引用） | color.accent.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v393-inset | 30-responsive-and-surface-overrides.css:3509 → #1b1e21<br>50-theme-tokens.css:237 → var(--tt-theme-inset) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v393-line | 30-responsive-and-surface-overrides.css:3510 → rgba(190,195,202,.16)<br>50-theme-tokens.css:238 → var(--tt-theme-border) | 30-responsive-and-surface-overrides.css | color.border.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v393-line-strong | 30-responsive-and-surface-overrides.css:3510 → rgba(190,195,202,.25)<br>50-theme-tokens.css:239 → var(--tt-theme-border-strong) | 30-responsive-and-surface-overrides.css | color.border.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v393-muted | 30-responsive-and-surface-overrides.css:3511 → #aaa69e<br>50-theme-tokens.css:243 → var(--tt-theme-muted) | （CSS 中未見 var() 引用） | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v393-panel | 30-responsive-and-surface-overrides.css:3509 → #222529<br>50-theme-tokens.css:235 → var(--tt-theme-surface) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v393-panel2 | 30-responsive-and-surface-overrides.css:3509 → #282c30<br>50-theme-tokens.css:236 → var(--tt-theme-surface-raised) | （CSS 中未見 var() 引用） | color.background.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --v393-red | 30-responsive-and-surface-overrides.css:3512 → var(--tt-raw-color-a94343)<br>50-theme-tokens.css:244 → var(--tt-theme-crimson) | （CSS 中未見 var() 引用） | status.danger 候選 | 是 | 未見特殊標記，仍待確認 |
| --v393-red-hi | 30-responsive-and-surface-overrides.css:3512 → #c45b5b<br>50-theme-tokens.css:245 → var(--tt-theme-crimson-bright) | （CSS 中未見 var() 引用） | status.danger 候選 | 是 | 未見特殊標記，仍待確認 |
| --v393-text | 30-responsive-and-surface-overrides.css:3511 → #eeeae2<br>50-theme-tokens.css:242 → var(--tt-theme-text) | 30-responsive-and-surface-overrides.css | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --warm-muted | 30-responsive-and-surface-overrides.css:196 → #b7aa91<br>50-theme-tokens.css:175 → var(--tt-theme-muted) | （CSS 中未見 var() 引用） | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |
| --warm-text | 30-responsive-and-surface-overrides.css:195 → var(--tt-raw-color-eee5d5)<br>50-theme-tokens.css:174 → var(--tt-theme-text) | （CSS 中未見 var() 引用） | color.foreground.* 候選 | 是 | 未見特殊標記，仍待確認 |

## 覆蓋率結論

- 中央檔定義覆蓋率：96.2%（已引用 token 中，中央檔有定義者／唯一被引用 token）。
- Semantic 映射完成率：未確認，不報百分比。名稱 heuristic 不足以證明角色一致。
- 目前待語意映射的 raw 色 token：281 個（依 ^--tt-raw-color- 名稱 pattern；全數有 CSS 引用）。最終無法對應數仍未確認，需經 selector 使用情境和 owner 定義後才能判斷。
- 待 CSS parser 重跑後核對完整語法、CSS custom property 宣告、fallback 和位置；另掃 inline CSS、JS setProperty、HTML style 及動態 style injection。
