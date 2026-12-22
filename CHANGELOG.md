# Changelog

All notable changes to AskTheOracle will be documented in this file.

---

## [A 0.12.0] — 2026-12-22

### 八种起卦动画

- 每日一卦新增日出、飞鹤与六爻成形，灵签新增摇筒、出签、翻面和落印。逐支核对 64 支签的编号、卦名及六爻。
- 铜钱与筊杯按实际结果抛转和落定。梅花、八字、姓名和小六壬分别呈现开花、展卷、运笔和循宫。交叉分析也能看到四柱。
- 支持跳过、重播、切换时取消、后台暂停和减少动态效果。重播不重新取随机数。

### 项目许可

本版起项目自有内容采用 [MITNC-1.0](LICENSE)。旧版本及第三方组件沿用各自原许可。

[验收记录](reports/acceptance-A0.12.0.md)

## [A 0.11.0] — 2026-12-22

### 界面与交互

- 横屏、竖屏分别使用两幅青金山水背景。八种玩法配有独立图标，铜钱、卦爻和杯象在同一座星盘里呈现。
- 首页增加农历日期、当前时辰和掷爻音效开关。解签页可返回盘面，并能直接重看本次结果。
- 八字命盘突出日柱，五行计数分别标色。解签宽屏分栏、小屏顺排，藏卦簿支持长文阅读。
- 离线版内置两套字体子集、完整插画和许可。新版界面资源单独放入 ui 目录，避免旧离线缓存将旧样式套用到新界面。

[界面预览](docs/home-A0.11.0.png) · [验收记录](reports/acceptance-A0.11.0.md)

## [A 0.10.0] — 2026-12-22

### 解签与收藏

- 为 64 卦逐一写出卦意、分项解读与行动建议，为 384 条爻辞逐条补充白话解释。动爻焦点显示取辞理由，互卦与变卦可展开阅读。
- 扩写小六壬全部六签、五格 81 数理、三才关系、姓名与生辰合参。收起容易被误读为预测的传统歌诀。
- 旧版收藏可直接查看详细卦签。PNG 按文字长度排版，不带姓名、生日、经度或命盘。

### 生辰八字

- 生辰与交叉分析新增四柱、十神、藏干、纳音、日主及五行计数。支持分钟、闰月、出生地、历史时区、真太阳时估算和 23 点换日柱选项。
- 支持选择城市、手填经度，或由用户主动请求一次设备定位。离线版包含排盘所需的脚本和许可，无需在线排盘接口。

[本版验收记录](reports/acceptance-A0.10.0.md)

## [A 0.9.0] — 2026-12-22

### 新增

- 补回独立的生辰起卦，支持公历、农历及闰月。新增每日一卦、灵签和本地藏卦簿。
- 调整桌面和手机导航，加入山水插画、八卦盘、键盘操作、减少动态效果适配，以及各入口的 PNG 导出。

### 修复

- 修正农历换算、时辰编号、动爻方向和互卦计算，补充常用复姓的简繁体笔画校验。相同输入在旧版和新版可能得到不同结果。
- 交叉起卦导出当前卦象，小六壬保留输入分钟。模式切换会终止未完成的投掷，重新进入已完成的模式时恢复对应图形和解读。
- 离线注册遵守页面安全策略，补齐白话解读和图标缓存。隔离同域项目的缓存，更新资源不完整时保留可用旧版。

### 验证

- 新增计算、浏览器交互和离线升级自动化测试，详见[验收记录](reports/acceptance-A0.9.0.md)。

## [A 0.8.5] — 2026-07-03

### Added
- 交叉起卦 mode — 姓名 + 生辰八字合参终身卦 (`crossCast` function)
- 掐指小六壬 mode — 月日时三推掌诀六神断吉凶 (大安/留连/速喜/赤口/小吉/空亡)
- 五格姓名学 — 天格/人格/地格/总格/外格 81 数理 + 三才五行配置
- 交叉命运等级 — 综合体用生克 × 五格数理 × 三才配置的 5 级评分
- `wengua-v08` spec & acceptance report

### Fixed
- 梅花易数结果不显示解读 BUG
- 交叉起卦命运等级偏高 — 删 auto-boost + 降低 badCount 降级阈值

### Archived
- `versions/A0.8.5` snapshot (78 files)

---

## [A 0.7] — 2026-07-03

### Added
- 掷筊问杯 mode — traditional jiaobei (moon block) divination, 6 throws → hexagram
- 白话解卦 — plain-language interpretation for all 64 hexagrams (`plain-data.js`)
- 64 hexagram plain-text summaries (~100 chars each)
- `wengua-v07` spec & acceptance report

### Research
- 圣杯起卦 research document (history, three-outcome system, hexagram bridge)
- 白话解卦 research document (writing rules, rendering design)

### Archived
- `versions/A0.7` snapshot (63 files)

---

## [A 0.6] — 2026-07-03

### Added
- PWA support (`manifest.json` + `sw.js` + Service Worker offline caching)
- Installable on Android/iOS home screen with offline capability
- PWA icon (`icon.svg`)
- `wengua-pwa` spec & acceptance report

### Changed
- Project officially renamed to 天问 (AskTheOracle)
- GitHub repo renamed from `wengua` to `AskTheOracle`

### Archived
- `versions/A0.6` snapshot (54 files)

---

## [A 0.5] — 2026-07-03

### Added
- Animation polish & UX refinements
- Share functionality
- `wengua-polish` spec & acceptance report

### Archived
- `versions/A0.5` snapshot (38 files)

---

## [A 0.4] — 2026-07-03

### Added
- Name divination mode (stroke-count + Kangxi radical mapping)
- `stroke-data.js` (3000+ Chinese character stroke database)
- `wengua-name-divination` spec & acceptance report

### Archived
- `versions/A0.4` snapshot (32 files)

---

## [A 0.3] — 2026-07-02

### Added
- Meihua Yishu mode (three-number divination + mutual hexagram + Ti-Yong Sheng-Ke)
- Copper coin casting MVP (six-coin toss + changing lines + Zhu Xi interpretation)

### Fixed
- `calcHuGua` binary index mapping bug (line overlap formula corrected)

### Archived
- `versions/A0.3` snapshot (26 files)

---

## [A 0.2] — 2026-07-02

### Added
- Project scaffold (`index.html`, `css/style.css`, `js/`)
- 64 hexagram dataset (`gua-data.js`)
- Research documents (6 papers on bagua, hexagrams, casting methods)
- AGPL v3 license

### Archived
- `versions/A0.2` snapshot (25 files)
