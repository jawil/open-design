# Otakus Design

> Category: Enterprise
> 基于 Ant Design 深度定制的企业级 B2B 组件库皮肤。适用于后台管理系统、运营平台、数据看板等内部工具。
> 核心特征：靛蓝紫主色（#4E5FF6），6px 基准圆角，多层阴影体系，亮/暗双主题。

## Visual Theme & Atmosphere
专业、克制、高信息密度。视觉风格以功能优先，用色块和阴影区分层级而非装饰性元素。
整体气质介于 antd 原生的朴素和 Material 的张扬之间 —— 有个性但不分散注意力。
暗色模式下色彩饱和度自动调高以维持可读性，不是简单反色。

## Color Palette & Roles
- **Primary:** `#4E5FF6` (靛蓝紫) — 主按钮、链接、选中态、图标强调
- **Primary Hover:** `#667EFF`
- **Primary Active:** `#3C47D5`
- **Primary Bg:** `#EDF1FF` — 选中行背景、轻标签底色
- **Success:** `#019050` — 已完成、在线、正常
- **Warning:** `#DA8006` — 待处理、注意
- **Error:** `#DC4947` — 错误、危险操作
- **Info:** `#4E5FF6` — 同 Primary

### 中性色体系
- **Background (Layout):** `#F8F8FA`
- **Background (Container):** `#FFFFFF`
- **Background (Elevated):** `#FFFFFF`
- **Text Primary:** `#00030E` (opacity E0 → 实际约 `rgba(0,3,14,0.88)`)
- **Text Secondary:** `#00052A` (opacity 9E → 约 `rgba(0,5,42,0.62)`)
- **Text Description:** `#02062B` (opacity 6E → 约 `rgba(2,6,43,0.43)`)
- **Text Disabled:** `#030733` (opacity 3B → 约 `rgba(3,7,51,0.23)`)
- **Text Placeholder:** `#02062B6E`
- **Border:** `#00003721` (约 `rgba(0,0,55,0.13)`)
- **Border Secondary:** `#00004414` (约 `rgba(0,0,68,0.08)`)
- **Fill Primary:** `#DDDDE5`
- **Fill Secondary:** `#EAEAF0`
- **Fill Tertiary:** `#F1F1F5`

### 扩展语义色
系统额外提供 Cyan、Fuchsia、Lime、Magenta、Purple、Yellow、Cornflowerblue、Purpleheart、Gray 等色板，
每种包含 base/hover/active/bg/bgHover/border/borderHover/text/textHover/textActive 10 个变量。
用于图表、标签、多状态区分等场景。

## Typography Rules
- **Font Family:** `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans', sans-serif`
- **Code Font:** `'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, Courier, monospace`
- **Base Font Size:** 14px
- **Scale (px):** 10 (XS) · 12 (SM) · 14 (base) · 16 (LG) · 20 (XL) · 24 (XXL)
- **Heading weights:** 600 for titles, 500 for subtitles
- **Body weight:** 400
- **Line-height:** 1.5714 for body (22/14), 1.5 for headings

## Component Stylings
- **Border Radius:** 6px (base), 8px (LG), 4px (SM), 2px (XS), 12px (XL — card level)
- **Control Height:** 32px (base), with SM/LG variants

### Buttons
- Primary: `#4E5FF6` fill, white text, 6px radius. Hover → `#667EFF`, Active → `#3C47D5`.
- Outlined (Default): `#4E5FF6` border + text, transparent fill. 非 dangerous 状态使用 primary 色而非灰色边框（这是与 antd 原生最大区别）。
- Disabled: `#F1F1F5` background, `#DDDDE5` border, `#0307333B` text.
- Link button: 无 padding, 纯文本链接样式.
- 所有按钮 `display: inline-flex; align-items: center; justify-content: center`.
- 文字按钮（操作列）：使用 `<a>` 或 Button type="link"，primary 色，无下划线，hover 加下划线。多个操作用 `|` 或 `Space` 分隔。

### Tables (antd Table 标准)
- 表头: `#FAFAFA` 背景, 14px 加粗, 文字色 `rgba(0,0,0,0.88)`, 底部 1px 边框。
- 行: 白色背景, 高度 54px, hover 行 `#F1F1F5`, 选中行 `#EDF1FF`。
- 列: 左对齐为主, 数字列右对齐, 操作列右对齐。
- 分页器: **必须使用 antd Pagination 标准样式**，放在表格底部右侧。
  - 布局: `共 X 条` 文字 + `<` 上一页 + 页码按钮序列 + `>` 下一页 + `X条/页` 下拉 + `跳至 __ 页` 输入框。
  - 页码按钮: 32×32px 方形, 6px 圆角, 当前页 primary 色填充白色文字, 其余灰色边框。
  - 显示 `showTotal`, `showSizeChanger`, `showQuickJumper`。
  - 默认 pageSize: 10, pageSizeOptions: [10, 20, 50, 100]。
- 搜索区: 表格上方，左侧搜索/筛选控件，右侧操作按钮（如"添加"）。

### Tags / Badges (状态标签)
- 使用圆角标签表示状态: 成功=绿底绿字, 警告=橙底橙字, 错误=红底红字, 默认=灰底灰字。
- 圆形状态点 + 文字: 点直径 6px, 间距 8px, 如 `● 已启用`, `● 待激活`。
- 多标签并列时使用 `Space` 组件, 间距 4–8px。

### Inputs & Forms
- 1px border (`#00003721`), 6px radius, 高度 32px。
- Focus 态: `#4E5FF6` border + `#0037E11A` outline shadow。
- Select 下拉: 同 input 样式, 下拉面板 6px 圆角, 2 级阴影。
- Search 输入框: 带后缀搜索图标或搜索按钮, 常用于表格筛选区。

### Cards
- 白色背景, 6px 圆角, shadow = `0px 3px 3px -1px shadow-1`。
- Active shadow 更强 = `0px 12px 24px -12px shadow-3`。
- 内边距 24px, 标题区和内容区之间 16px 间距。

### Menu (侧边导航)
- 宽度 200–256px, 白色或深色背景。
- 选中项: primary 色背景 `#EDF1FF`, primary 色文字。
- 子菜单缩进 24px, 折叠态仅显示图标 (80px)。
- 分组标题: 12px 灰色大写文字。

### Modals & Drawers
- Modal: 居中, 白色背景, 3 级阴影, 标题 16px 加粗, 右上角关闭按钮。
- Drawer: 从右侧滑入, 宽度 378px/520px/736px (S/M/L)。
- 底部操作栏: 右对齐, 取消(outlined) + 确定(primary) 按钮, 间距 8px。

### Breadcrumb
- 14px 文字, `>` 或 `/` 分隔符, 最后一项不可点击。

### Modals
- `modal.dangerConfirm` 快捷方法使用 error icon + danger button。

### Switch & Segmented
- Switch: 自定义 token, 带 tertiary box-shadow。
- Segmented: 自定义 token, 选中态 primary 色。

## Layout Principles
- Header 高度: 56px
- 使用 antd Grid (Row/Col) 24 栅格体系
- Spacing unit: 4px, step: 4px → 4·8·12·16·20·24·32·36·48
- 典型后台布局: 固定 header + 左侧菜单 (200–256px) + 内容区
- 内容区 padding: 24px, 卡片间距: 16–24px
- 表格页面: 搜索区 + 工具栏 + 表格主体, 间距 16px

## Depth & Elevation
三层阴影体系, 使用语义化阴影变量:
- **Level 1 (Tertiary):** `0px 0px 0px 1px #1E2B7614, 0px 1px 4px #01020B0F, 0px 4px 8px #01020B0A` — 卡片、容器默认
- **Level 2 (Secondary):** `0px 0px 2px shadow-split, 0px 2px 4px shadow-1, 0px 12px 24px -2px shadow-2` — 下拉菜单、Popover
- **Level 3 (Primary):** `0px 0px 2px shadow-split, 0px 6px 8px shadow-1, 0px 24px 48px -4px shadow-3` — Modal、Drawer
阴影颜色不跟随亮/暗主题变化, 保持一致的视觉层级感.

## Do's and Don'ts
- ✅ 使用 `@otakus/design` 的 `ThemeProvider` 包裹应用根节点
- ✅ 通过 CSS 变量 (`--otakus-color-primary` 等) 引用色值, 不要硬编码 hex
- ✅ 使用 Otakus 提供的组件而非直接用 antd 原生组件
- ✅ 优先使用 antd Grid 做布局, Space/Flex 做间距
- ✅ Icon 统一使用 `@otakus/icons`
- ❌ 不要使用 antd 原生按钮默认样式 (outlined 按钮的 border/text 已覆盖为 primary 色)
- ❌ 不要覆写 `--otakus-*` CSS 变量, 通过 ThemeProvider 的 token 覆盖
- ❌ 不要在 primary 色区域使用 antd 默认的蓝色 `#1677FF`
- ❌ 不要关闭 CSS `:where()` 特性

## Responsive Behavior
- **Desktop ≥ 1200px:** 完整侧边栏 + 内容区
- **Tablet 768–1199px:** 侧边栏可折叠为 icon-only (80px), 内容区自适应
- **Phone < 768px:** 侧边栏隐藏为 Drawer, header 加汉堡菜单, 24 栅格降为 1–2 列
- 表格在移动端考虑横向滚动或卡片视图切换

## Agent Prompt Guide
- 这是一套基于 Ant Design 5.x 的定制皮肤, import 路径应写 `@otakus/design` 而非 `antd`
- Icon 使用 `@otakus/icons` 而非 `@ant-design/icons`
- 色彩必须使用 token 变量: CSS 中用 `var(--otakus-color-primary)`, JS/TS 中通过 `useTheme()` hook 获取 token
- 主色是靛蓝紫 `#4E5FF6`, 不是 antd 默认的蓝色 `#1677FF`
- 圆角基准 6px, 不是 antd 默认的 6px (碰巧一致, 但 LG/XL 级别不同)
- 按钮 outlined 变体: border 和 text 都是 primary 色, 这是与 antd 原生最明显的区别
- 阴影使用三级体系, 不要自己编 box-shadow, 使用 `var(--otakus-box-shadow)` / `var(--otakus-box-shadow-secondary)` / `var(--otakus-box-shadow-tertiary)`
- 如需暗色模式, ThemeProvider 的 `appearance` prop 设为 `'dark'`
- 生成后台管理页面时, 默认使用经典三栏布局: 顶栏(56px) + 左侧菜单 + 右侧内容区
