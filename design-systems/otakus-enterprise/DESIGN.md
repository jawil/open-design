# Otakus Enterprise Admin

> Category: Enterprise Admin
> Antd 5 / Otakus enterprise back-office system. Cobalt primary, neutral grays, dense informational layouts.

## 1. Visual Theme & Atmosphere

Otakus 企业后台 (Otakus Enterprise Admin) is the visual language of an internal operations console: dense, legible, and emotionally neutral. It is built on top of `@otakus/design`, a thin wrapper over Ant Design 5.17, so every shape, density, and motion choice maps directly to antd defaults — operators recognize the affordances within a second of opening any page.

The canvas is white-on-pearl: page backgrounds are `#f5f5f5` (Antd's `colorBgLayout`), surfaces are `#ffffff`, and ink is `rgba(0, 0, 0, 0.88)`. The only chromatic moment is the cobalt primary (`#1677ff`) — it carries primary CTAs, active tab underlines, focused field outlines, and link text. Tags, chips, and status indicators stay desaturated; semantic color (success green, warning gold, error red, info blue) only appears on Badge/Alert/Tag components and never bleeds into prose or container chrome.

The typography is utility-first. There are no display fonts and no editorial flourishes. Headings and body text both use `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, ...` — the antd default stack — at normal weights (400 / 500 / 600). Line-heights are tight (1.5 body, 1.4 headings) because back-office screens optimize for information per pixel, not reading rhythm.

**Key Characteristics:**
- Antd 5 default tokens — every color, radius, and spacing value resolves to an antd CSS variable
- Cobalt primary (`#1677ff`) as the sole brand color — used sparingly, never as fill on large surfaces
- Layered grayscale: `#f5f5f5` page bg → `#ffffff` surface → `#fafafa` table header / striped row
- Compact density (8px base unit, 32px row heights) — built for tables, forms, and dashboards
- Strong border discipline: `1px solid rgba(5, 5, 5, 0.06)` separates every visual region
- Utilitarian iconography from `@otakus/icons` (antd's outlined icon set) — no illustrations, no metaphors
- Status communicated through Tag / Badge / Alert components, not through container color

## 2. Color Palette & Roles

### Primary
- **Cobalt Primary** (`#1677ff`): The single brand color. Antd's `colorPrimary`. Used for primary buttons, active link text, focused field outlines, active tab underlines, and selected list/table rows. Hover state shifts to `#4096ff`; active to `#0958d9`.
- **Cobalt Hover** (`#4096ff`): `colorPrimaryHover` — primary button hover.
- **Cobalt Active** (`#0958d9`): `colorPrimaryActive` — primary button pressed.

### Surface & Background
- **Layer Background** (`#f5f5f5`): `colorBgLayout` — the page background underneath cards and panels. Establishes the "outside" of every container.
- **Container Surface** (`#ffffff`): `colorBgContainer` — the standard surface for cards, tables, modals, and forms. Always elevated above Layer Background.
- **Elevated Surface** (`#ffffff` + shadow): `colorBgElevated` — popovers, dropdowns, tooltips. Same color as containers but with `boxShadow: 0 6px 16px 0 rgba(0,0,0,0.08), 0 3px 6px -4px rgba(0,0,0,0.12), 0 9px 28px 8px rgba(0,0,0,0.05)`.
- **Table Header** (`#fafafa`): `colorFillAlter` — table headers, striped rows, and the toolbar strip above tables.
- **Disabled Fill** (`rgba(0, 0, 0, 0.04)`): `colorBgContainerDisabled` — disabled inputs, toggled-off button surfaces.
- **Spotlight Fill** (`rgba(0, 0, 0, 0.15)`): `colorBgSpotlight` — Tooltip dark surface.

### Neutrals & Text
- **Ink** (`rgba(0, 0, 0, 0.88)`): `colorText` — primary body text, table cell text, headings.
- **Ink Secondary** (`rgba(0, 0, 0, 0.65)`): `colorTextSecondary` — labels, descriptions, secondary metadata.
- **Ink Tertiary** (`rgba(0, 0, 0, 0.45)`): `colorTextTertiary` — placeholders, disabled-but-visible text, inactive icons.
- **Ink Quaternary** (`rgba(0, 0, 0, 0.25)`): `colorTextQuaternary` — disabled text, watermarks.

### Semantic
- **Success** (`#52c41a`): `colorSuccess` — Tag/Badge for "已启用 / Active / 完成" states. Background fill at `#f6ffed`, border at `#b7eb8f`.
- **Warning** (`#faad14`): `colorWarning` — Tag/Badge for "待激活 / Pending / 待审核" states. Background fill at `#fffbe6`, border at `#ffe58f`.
- **Error** (`#ff4d4f`): `colorError` — destructive buttons (Button danger), error Tag/Badge, validation messages, "已停用 / 已禁用" status. Background fill at `#fff2f0`, border at `#ffccc7`.
- **Info** (`#1677ff`): `colorInfo` — informational Alerts and Badges. Same hue as primary.

### Borders
- **Border** (`rgba(5, 5, 5, 0.06)`): `colorBorderSecondary` — the standard hairline that separates table rows, card sections, and toolbar regions. Almost invisible but always present.
- **Border Strong** (`#d9d9d9`): `colorBorder` — input borders, button borders, divider lines. The "you can interact here" boundary.
- **Split** (`rgba(5, 5, 5, 0.06)`): `colorSplit` — Divider component, list item separators.

## 3. Typography Rules

### Font Family
- **Body / UI**: `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans', sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol', 'Noto Color Emoji'`
- **Code**: `'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, Courier, monospace`
- **CJK (zh-CN runtime)**: relies on the system stack — antd does not ship a custom face

### Hierarchy

| Role | Size | Weight | Line Height | Notes |
|------|------|--------|-------------|-------|
| Page Title (h1) | 38px | 600 | 1.23 | Reserved for top-level page headers like "用户管理"; usually rendered via antd `Typography.Title level={1}` |
| Section Title (h2) | 30px | 600 | 1.27 | Major page sections |
| Subsection (h3) | 24px | 600 | 1.33 | Card titles, dialog titles via `Modal title` |
| Heading (h4) | 20px | 600 | 1.4 | Form section headers |
| Heading Small (h5) | 16px | 600 | 1.5 | Inline group labels |
| Body Default | 14px | 400 | 1.5714 | The dominant size — table cells, form labels, button text, body prose |
| Body Strong | 14px | 500–600 | 1.5714 | Emphasized inline text, highlighted name in a row |
| Small | 12px | 400 | 1.6667 | Metadata, captions, helper text under inputs |
| Code | 13–14px | 400 | 1.5 | Inline `<Text code>` and account/id-like values |

### Principles
- **One font, three weights.** 400 / 500 / 600. Never bold beyond 600. Italic is reserved for screen-reader-only or empty-state captions.
- **14px is the unit.** Every dense surface — tables, forms, lists — uses 14px. Anything above 14px is a heading. Anything below 14px is metadata.
- **Tabular numerals** for time, ID, and counter columns: `font-variant-numeric: tabular-nums` so columns of timestamps align.
- **Monospace only for code-like values.** Account IDs, hash strings, and CLI snippets use `Typography.Text code` or `<code>`.

## 4. Component Stylings

The visual contract is "use the antd 5 default token set, do not override." Every component below maps to a `@otakus/design` (antd 5 wrapper) primitive — never re-build the styles from scratch.

### Buttons
- **Primary** (`<Button type="primary">`): Cobalt fill, white text, 6px radius, 32px height (default `controlHeight`), 4px horizontal padding inside × 16px label.
- **Default** (`<Button>`): White surface, `#d9d9d9` border, ink text. The workhorse — every secondary action.
- **Text** (`<Button type="text">`): Transparent background, ink text, no border. Hover gets `rgba(0, 0, 0, 0.04)` fill. Used for toolbar reset buttons, table row icon-actions.
- **Link** (`<Button type="link">`): Transparent background, cobalt text, no border. Used inline in table cells for "查看 / View" actions.
- **Danger** (`<Button danger>`): Red border + red text in default mode; red fill + white text when also `type="primary"`.
- **Sizes**: `small` (24px), `middle` (32px, default), `large` (40px). Tables use middle; toolbars use middle; row-action icons use small.

### Cards & Containers
- **Card** (`<Card>`): White surface, 8px radius, `1px solid rgba(5, 5, 5, 0.06)` border, no shadow by default. `bordered={false}` for cards that sit on top of another card — use shadow `0 1px 2px 0 rgba(0,0,0,0.03), 0 1px 6px -1px rgba(0,0,0,0.02)` instead.
- **Modal**: White surface, 8px radius, `0 6px 16px 0 rgba(0,0,0,0.08), 0 3px 6px -4px rgba(0,0,0,0.12), 0 9px 28px 8px rgba(0,0,0,0.05)` shadow. Header has its own border-bottom; footer right-aligns buttons with 8px gap.
- **Drawer**: Same surface treatment as Modal, slides in from the right at 520px standard width.

### Forms
- **Input** (`<Input>`): 32px height, 6px radius, `1px solid #d9d9d9` border. Focus state: cobalt border + `0 0 0 2px rgba(5, 145, 255, 0.1)` outer ring. Default placeholder is `colorTextPlaceholder` = `rgba(0, 0, 0, 0.25)`.
- **Select** (`<Select>`): Matches Input dimensions. Dropdown panel uses Elevated Surface treatment.
- **Form layout**: Default vertical for new/edit dialogs (label on top, control below). Inline (`layout="inline"`) only for filter toolbars where space is at a premium.
- **Required marker**: Red asterisk `*` rendered before the label.
- **Validation**: Error messages in `colorError` 12px text, anchored under the field. Field border switches to error red on invalidation.

### Tables
- **Header**: `#fafafa` background, 600 weight ink text, 56px row height (compact 40px when `size="small"`). Header sticks at the top of the scroll container.
- **Body row**: 56px (default) / 40px (small). Hover: `#fafafa` background. Selected row: `#e6f4ff` background.
- **Cell padding**: 16px horizontal × 16px vertical (default); 8px / 12px (small).
- **Border**: `1px solid rgba(5, 5, 5, 0.06)` between rows. Vertical lines only when `bordered`.
- **Pagination**: Bottom-right of the table, 32px height controls, "X-Y of Z items" total on the left.

### Status indicators
- **Tag** (`<Tag>`): 22px height, 4px radius, 7px horizontal padding. Default Tag has gray bg `#fafafa` + gray border. Colored variants (`color="success" | "warning" | "error" | "processing"`) use the token's bg + border.
- **Badge status** (`<Badge status="success">`): A 6px dot + label text. Used in table status columns and timeline-style displays.

### Navigation
- **Layout.Header**: 64px height, white surface, `1px solid rgba(5, 5, 5, 0.06)` bottom border. Logo on the left, breadcrumb after it, user actions on the right.
- **Breadcrumb**: 14px, ink-secondary for non-current segments, ink for current. `>` separator.
- **Menu** (`<Menu>`): Vertical sidebar uses 240px width, 40px item height, 24px left padding. Active item gets cobalt left-border (3px) + `#e6f4ff` background.

## 5. Layout Principles

### Spacing System
- **Base unit: 8px.** Every dimension is 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64.
- **Field gap inside forms**: 24px between rows; 16px between columns.
- **Section gap on a page**: 24px between major regions.
- **Card padding**: 24px (default body padding).

### Grid & Container
- **Max width**: 1280px for content containers. Tables and dashboards may override to 100% when the data demands it.
- **Page padding**: 24px desktop, 16px tablet, 12px mobile.
- **Form grid**: 2-column on desktop (`Form.Item` half-width via `<Col span={12}>` inside `<Row gutter={24}>`); collapses to 1-column under 720px.

### Border Radius Scale
- **Inline**: 4px (Tag, small badges)
- **Standard**: 6px (Button, Input, Select, single-line elements)
- **Container**: 8px (Card, Modal, Drawer, Alert)
- **Pill**: 9999px (status pills, avatar groups)

## 6. Depth & Elevation

| Level | Treatment | Use |
|-------|-----------|-----|
| Flat | No shadow | Page background, plain text regions |
| Border | `1px solid rgba(5,5,5,0.06)` | Cards, table cells, panel separators |
| Soft | `0 1px 2px 0 rgba(0,0,0,0.03), 0 1px 6px -1px rgba(0,0,0,0.02)` | Borderless cards needing definition |
| Modal | `0 6px 16px 0 rgba(0,0,0,0.08), 0 3px 6px -4px rgba(0,0,0,0.12), 0 9px 28px 8px rgba(0,0,0,0.05)` | Modal, Drawer, Popover, Dropdown |

**Shadow philosophy**: Borders do most of the work. Shadows appear only on truly floating surfaces (modal, dropdown, popover). The page never feels "lifted" — everything is flat unless it's actively temporary.

## 7. Do's and Don'ts

### Do
- Use `@otakus/design` components for everything — Button, Input, Select, Form, Table, Modal, Drawer, Tag, Badge, Tooltip, message, notification.
- Use `@otakus/icons` (antd's outlined set) for every icon — `EditOutlined`, `DeleteOutlined`, `PlusOutlined`, `SearchOutlined`, etc.
- Wrap the app in `<ConfigProvider locale={zhCN}>` from `@otakus/design/locale` — pagination, date pickers, and empty-states need the right locale.
- Use Form's built-in `rules` validators — never roll a custom validator unless the rule cannot be expressed declaratively.
- Use `Table.pagination` for table paging — never build a custom pagination strip.
- Use `message.success / .error` for transient toasts (save / delete confirmations).
- Use `Modal.confirm` or `<Modal>` for destructive confirmations.
- Default to vertical Form layout in dialogs; inline Form layout in filter toolbars.
- Use `Typography.Text type="secondary"` for muted body text rather than custom gray colors.

### Don't
- Don't import from `antd` directly — always import from `@otakus/design`. The wrapper may add company-specific defaults.
- Don't override antd CSS tokens with custom colors unless the design brief explicitly asks for it.
- Don't use Tailwind utility classes — this surface is component-driven, not utility-driven.
- Don't write custom CSS for spacing — use Antd's `<Space>`, `<Row gutter>`, `<Form.Item>` rhythm.
- Don't use illustrations, gradients, or skeumorphic effects — this is a back-office surface.
- Don't use any color outside the antd default token set as primary chrome.
- Don't use centered layouts for data-dense screens — left-align tables, forms, and lists.
- Don't write inline styles for element heights, paddings, or radii — antd defaults always win.

## 8. Responsive Behavior

### Breakpoints (antd defaults)
| Name | Width | Strategy |
|------|-------|----------|
| xs | <576px | Single column, sidebar collapses to drawer, table becomes card list |
| sm | ≥576px | Compact desktop layout, 2-column forms still possible |
| md | ≥768px | Standard desktop, 2-column forms, fixed sidebar |
| lg | ≥992px | Full layout, multi-column dashboards |
| xl | ≥1200px | Wide tables can expand |
| xxl | ≥1600px | Container caps at 1280–1440px regardless |

### Tables on small screens
- Below 768px: switch to a card-style row using `<List>` instead of `<Table>`, OR keep `<Table>` with `scroll={{ x: true }}` and let it scroll horizontally. Never crush column widths.
- Sidebar Menu collapses to `<Drawer>` triggered by a hamburger on the header.
- Form grids drop from 2 columns to 1 column under `md`.

## 9. Agent Prompt Guide

This design system is paired with an `outputFormat: 'react-otakus'` opt-in. When that pairing is active, the agent emits a single React + TypeScript file (`App.tsx` or a single component file) that:

1. **Imports from `@otakus/design`** — Button, Table, Form, Modal, Input, Select, Tag, Badge, ConfigProvider, message, etc.
2. **Imports icons from `@otakus/icons`** — outlined variants (`PlusOutlined`, `EditOutlined`, etc.) only.
3. **Uses antd default tokens** — no `tokens.css` injection needed in the artifact; the antd theme already wires `--ant-color-primary`, etc.
4. **Wraps the root** in `<ConfigProvider locale={zhCN}>` (locale imported from `antd/locale/zh_CN`) so pagination/date strings render in Chinese.
5. **Manages state with `useState` / `useMemo`** for filters, pagination, and dialog open state.
6. **Validates forms via `Form.Item rules`** — built-in validators, no inline regex unless the rule is bespoke.
7. **Uses `message.success(…)` / `message.error(…)`** for confirmation toasts after save/delete.

### Quick Color Reference (for prose specs)
- Primary CTA: "Cobalt Primary (#1677ff)"
- Page Background: "Layer Background (#f5f5f5)"
- Card Surface: "Container Surface (#ffffff)"
- Primary Text: "Ink (rgba(0, 0, 0, 0.88))"
- Secondary Text: "Ink Secondary (rgba(0, 0, 0, 0.65))"
- Border: "Border Secondary (rgba(5, 5, 5, 0.06))"
- Table Header: "Table Header (#fafafa)"

### Iteration Guide
1. Always emit ONE React component file unless the user explicitly asks for multiple files.
2. Always include `import` statements from `@otakus/design` and `@otakus/icons` at the top — never use `antd` directly.
3. Use Form.useForm() hook + `<Form.Item rules={[...]}>` for validation; never roll your own.
4. Use Table's built-in `pagination`, `rowKey`, and `columns` props — never re-implement pagination or sort.
5. Status pills go in a Table column via `<Tag>` or `<Badge status>` based on a status enum.
6. Mock data lives in a `const SEED = [...]` array in the same file; CRUD goes through `useState`.
