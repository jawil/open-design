/**
 * React + @otakus/design output-format directive.
 *
 * When `metadata.outputFormat === 'react-otakus'` the agent is told to
 * emit a single React + TypeScript file using `@otakus/design` (an
 * Antd 5.17 wrapper) instead of a `<!doctype html>` page. The block
 * below is appended to the system prompt LAST so it overrides any
 * earlier "produce <artifact type='text/html'>" wording.
 *
 * The few-shot example pinned at the end is a worked "用户管理"
 * (user management) page covering the surfaces a back-office screen
 * usually needs at once: filter toolbar, Table with actions column,
 * pagination, add/edit Modal with Form validation, and a delete
 * confirm Modal. Emitting it as a single self-contained file keeps
 * downstream wiring (drop into a project, run a sandbox preview) the
 * same shape as the existing HTML path.
 *
 * The directive intentionally does NOT instruct the agent to set up a
 * Vite/CRA scaffold — those decisions belong to the user's downstream
 * project. The agent's deliverable is the component file; the user
 * pastes it into their existing app.
 */

const REACT_OTAKUS_FEW_SHOT = `\`\`\`tsx
import React, { useMemo, useState } from 'react';
import {
  Layout,
  Breadcrumb,
  Typography,
  Space,
  Input,
  Select,
  Button,
  Table,
  Tag,
  Badge,
  Modal,
  Form,
  message,
  ConfigProvider,
} from '@otakus/design';
import {
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  ExclamationCircleFilled,
} from '@otakus/icons';
import zhCN from 'antd/locale/zh_CN';
import type { ColumnsType } from 'antd/es/table';

const { Header, Content } = Layout;
const { Title, Text } = Typography;

type UserStatus = 'active' | 'disabled' | 'pending';

interface UserRecord {
  id: number;
  account: string;
  name: string;
  email: string;
  phone: string;
  dept: string;
  role: string;
  status: UserStatus;
  last: string;
}

const STATUS_LABEL: Record<UserStatus, string> = {
  active: '已启用',
  disabled: '已停用',
  pending: '待激活',
};
const STATUS_BADGE: Record<UserStatus, 'success' | 'default' | 'warning'> = {
  active: 'success',
  disabled: 'default',
  pending: 'warning',
};

const SEED: UserRecord[] = [
  { id: 1, account: 'liwei', name: '李伟', email: 'liwei@acme.com', phone: '13800001001', dept: '技术中心', role: '超级管理员', status: 'active', last: '2026-05-15 09:42' },
  { id: 2, account: 'zhangmin', name: '张敏', email: 'zhangmin@acme.com', phone: '13800001002', dept: '运营中心', role: '运营管理员', status: 'active', last: '2026-05-15 08:11' },
  { id: 3, account: 'wangjie', name: '王杰', email: 'wangjie@acme.com', phone: '13800001003', dept: '客户成功', role: '审核员', status: 'active', last: '2026-05-14 22:03' },
  { id: 4, account: 'chenfang', name: '陈芳', email: 'chenfang@acme.com', phone: '13800001004', dept: '运营中心', role: '运营管理员', status: 'disabled', last: '2026-04-29 14:27' },
];

const DEPT_OPTIONS = ['技术中心', '运营中心', '客户成功', '财务', '人事行政'];
const ROLE_OPTIONS = ['超级管理员', '运营管理员', '审核员', '只读'];

interface FormValues {
  account: string;
  name: string;
  email?: string;
  phone?: string;
  dept: string;
  role: string;
  status: UserStatus;
}

export default function App() {
  const [users, setUsers] = useState<UserRecord[]>(SEED);
  const [keyword, setKeyword] = useState('');
  const [filterStatus, setFilterStatus] = useState<UserStatus | ''>('');
  const [filterRole, setFilterRole] = useState<string>('');
  const [page, setPage] = useState(1);

  const [editOpen, setEditOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form] = Form.useForm<FormValues>();

  const [delOpen, setDelOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const k = keyword.trim().toLowerCase();
    return users.filter((u) => {
      if (filterStatus && u.status !== filterStatus) return false;
      if (filterRole && u.role !== filterRole) return false;
      if (!k) return true;
      return \`\${u.account} \${u.name} \${u.email} \${u.phone}\`.toLowerCase().includes(k);
    });
  }, [users, keyword, filterStatus, filterRole]);

  const openAdd = () => {
    setEditingId(null);
    form.resetFields();
    form.setFieldsValue({ dept: '运营中心', role: '运营管理员', status: 'pending' });
    setEditOpen(true);
  };

  const openEdit = (record: UserRecord) => {
    setEditingId(record.id);
    form.setFieldsValue({
      account: record.account,
      name: record.name,
      email: record.email,
      phone: record.phone,
      dept: record.dept,
      role: record.role,
      status: record.status,
    });
    setEditOpen(true);
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    const dup = users.find((u) => u.account === values.account.trim() && u.id !== editingId);
    if (dup) {
      form.setFields([{ name: 'account', errors: ['账号已存在'] }]);
      return;
    }
    if (editingId == null) {
      const nextId = users.reduce((m, u) => Math.max(m, u.id), 0) + 1;
      setUsers((prev) => [
        {
          id: nextId,
          account: values.account.trim(),
          name: values.name.trim(),
          email: (values.email ?? '').trim(),
          phone: (values.phone ?? '').trim(),
          dept: values.dept,
          role: values.role,
          status: values.status,
          last: '—',
        },
        ...prev,
      ]);
      setPage(1);
      message.success('用户已创建');
    } else {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === editingId
            ? {
                ...u,
                account: values.account.trim(),
                name: values.name.trim(),
                email: (values.email ?? '').trim(),
                phone: (values.phone ?? '').trim(),
                dept: values.dept,
                role: values.role,
                status: values.status,
              }
            : u,
        ),
      );
      message.success('已保存');
    }
    setEditOpen(false);
  };

  const openDelete = (record: UserRecord) => {
    setDeletingId(record.id);
    setDelOpen(true);
  };

  const handleConfirmDelete = () => {
    if (deletingId != null) {
      setUsers((prev) => prev.filter((u) => u.id !== deletingId));
      message.success('已删除');
    }
    setDeletingId(null);
    setDelOpen(false);
  };

  const deletingUser = users.find((u) => u.id === deletingId);

  const columns: ColumnsType<UserRecord> = [
    { title: '账号', dataIndex: 'account', key: 'account',
      render: (v: string) => <Text code>{v}</Text> },
    { title: '姓名', dataIndex: 'name', key: 'name',
      render: (v: string) => <Text strong>{v}</Text> },
    { title: '邮箱 / 手机', key: 'contact',
      render: (_, r) => (
        <div>
          <div>{r.email}</div>
          <Text type="secondary" style={{ fontSize: 12 }}>{r.phone}</Text>
        </div>
      ) },
    { title: '隶属部门', dataIndex: 'dept', key: 'dept' },
    { title: '角色', dataIndex: 'role', key: 'role',
      render: (v: string) => <Tag>{v}</Tag> },
    { title: '状态', dataIndex: 'status', key: 'status',
      render: (v: UserStatus) => <Badge status={STATUS_BADGE[v]} text={STATUS_LABEL[v]} /> },
    { title: '最后登录', dataIndex: 'last', key: 'last',
      render: (v: string) => <Text type="secondary">{v}</Text> },
    { title: '操作', key: 'actions', align: 'right', width: 120,
      render: (_, record) => (
        <Space size={4}>
          <Button type="text" size="small" icon={<EditOutlined />}
            aria-label={\`编辑 \${record.name}\`} onClick={() => openEdit(record)} />
          <Button type="text" size="small" danger icon={<DeleteOutlined />}
            aria-label={\`删除 \${record.name}\`} onClick={() => openDelete(record)} />
        </Space>
      ) },
  ];

  return (
    <ConfigProvider locale={zhCN}>
      <Layout style={{ minHeight: '100vh', background: '#f5f5f5' }}>
        <Header style={{
          background: '#fff', borderBottom: '1px solid rgba(5,5,5,0.06)',
          padding: '0 24px', display: 'flex', alignItems: 'center', gap: 24,
        }}>
          <strong>运营后台</strong>
          <Breadcrumb items={[{ title: '系统设置' }, { title: '用户管理' }]} />
        </Header>

        <Content style={{ maxWidth: 1280, margin: '0 auto', width: '100%', padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16 }}>
            <div>
              <Title level={3} style={{ margin: 0 }}>用户管理</Title>
              <Text type="secondary">管理后台账号、角色权限与启用状态。</Text>
            </div>
            <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>新增用户</Button>
          </div>

          <Space style={{ marginBottom: 16, flexWrap: 'wrap' }}>
            <Input
              allowClear
              prefix={<SearchOutlined style={{ color: 'rgba(0,0,0,0.45)' }} />}
              placeholder="搜索账号、姓名、邮箱…"
              value={keyword}
              onChange={(e) => { setKeyword(e.target.value); setPage(1); }}
              style={{ width: 280 }}
            />
            <Select
              value={filterStatus}
              onChange={(v) => { setFilterStatus(v); setPage(1); }}
              style={{ width: 140 }}
              options={[
                { value: '', label: '全部状态' },
                { value: 'active', label: '已启用' },
                { value: 'disabled', label: '已停用' },
                { value: 'pending', label: '待激活' },
              ]}
            />
            <Select
              value={filterRole}
              onChange={(v) => { setFilterRole(v); setPage(1); }}
              style={{ width: 160 }}
              options={[
                { value: '', label: '全部角色' },
                ...ROLE_OPTIONS.map((r) => ({ value: r, label: r })),
              ]}
            />
          </Space>

          <Table<UserRecord>
            columns={columns}
            dataSource={filtered}
            rowKey="id"
            pagination={{
              current: page, pageSize: 8, total: filtered.length,
              showSizeChanger: false,
              showTotal: (total, range) =>
                total === 0 ? '无数据' : \`第 \${range[0]}–\${range[1]} 条 / 共 \${total} 条\`,
              onChange: setPage,
            }}
            style={{ background: '#fff', borderRadius: 8 }}
          />
        </Content>

        <Modal
          title={editingId == null ? '新增用户' : '编辑用户'}
          open={editOpen}
          onCancel={() => setEditOpen(false)}
          onOk={handleSave}
          okText="保存"
          cancelText="取消"
          width={560}
          destroyOnClose
        >
          <Form<FormValues> form={form} layout="vertical" preserve={false}>
            <Form.Item name="account" label="账号" rules={[
              { required: true, message: '账号必填' },
              { pattern: /^[a-zA-Z0-9_.-]{3,32}$/, message: '3–32 位,字母/数字/. _ -' },
            ]}>
              <Input autoComplete="off" />
            </Form.Item>
            <Form.Item name="name" label="姓名" rules={[{ required: true, message: '姓名必填' }]}>
              <Input autoComplete="off" />
            </Form.Item>
            <Form.Item name="email" label="邮箱" rules={[{ type: 'email', message: '邮箱格式不正确' }]}>
              <Input autoComplete="off" />
            </Form.Item>
            <Form.Item name="phone" label="手机" rules={[{ pattern: /^1[3-9]\\d{9}$/, message: '手机号格式不正确' }]}>
              <Input autoComplete="off" />
            </Form.Item>
            <Form.Item name="dept" label="所属部门">
              <Select options={DEPT_OPTIONS.map((d) => ({ value: d, label: d }))} />
            </Form.Item>
            <Form.Item name="role" label="角色" rules={[{ required: true }]}>
              <Select options={ROLE_OPTIONS.map((r) => ({ value: r, label: r }))} />
            </Form.Item>
            <Form.Item name="status" label="状态">
              <Select options={[
                { value: 'active', label: '已启用' },
                { value: 'disabled', label: '已停用' },
                { value: 'pending', label: '待激活' },
              ]} />
            </Form.Item>
          </Form>
        </Modal>

        <Modal
          title={<Space><ExclamationCircleFilled style={{ color: '#ff4d4f' }} />删除用户?</Space>}
          open={delOpen}
          onCancel={() => setDelOpen(false)}
          onOk={handleConfirmDelete}
          okText="确认删除"
          okButtonProps={{ danger: true }}
          cancelText="取消"
          width={440}
        >
          {deletingUser && (
            <Text type="secondary">
              即将删除 <Text strong>{deletingUser.name}</Text>
              (<Text code>{deletingUser.account}</Text>)的账号。
              该操作不可撤销。
            </Text>
          )}
        </Modal>
      </Layout>
    </ConfigProvider>
  );
}
\`\`\``;

export const REACT_OTAKUS_OUTPUT_DIRECTIVE = `

---

## Output format — React + @otakus/design (load-bearing — read first)

This project was created with \`outputFormat: react-otakus\`. Every instruction earlier in this prompt that says "emit \`<artifact type=\"text/html\">\`", "produce a complete \`<!doctype html>\` document", "ship a self-contained HTML file", or otherwise frames the deliverable as HTML is **overridden** for this run.

Produce a single React + TypeScript file (default name: \`App.tsx\`) wrapped in a single \`<artifact>\` block:

\`\`\`
<artifact type="text/typescript" filename="App.tsx">
  ...the full .tsx file...
</artifact>
\`\`\`

### Hard contract

1. **Component library:** import every UI primitive from \`@otakus/design\` (Button, Input, Select, Form, Table, Modal, Drawer, Tag, Badge, Tooltip, Typography, Layout, Breadcrumb, Space, ConfigProvider, message, notification, …). **Never** import from \`antd\` directly. \`@otakus/design\` is a wrapper that shares antd's API surface, so any antd 5.17 example translates 1-to-1.
2. **Icons:** import every icon from \`@otakus/icons\` (\`PlusOutlined\`, \`EditOutlined\`, \`DeleteOutlined\`, \`SearchOutlined\`, \`ExclamationCircleFilled\`, etc.). The package re-exports antd's outlined icon set. Never use \`lucide-react\`, inline SVG, or emoji as primary iconography.
3. **Locale:** wrap the root in \`<ConfigProvider locale={zhCN}>\` with \`zhCN\` imported from \`antd/locale/zh_CN\`. This is required for pagination labels, date pickers, and empty-state text to render correctly in Chinese.
4. **Tokens:** do NOT inject custom CSS variables. \`@otakus/design\`'s default theme already wires every \`--ant-*\` token. The DESIGN.md you were given is for grounding the agent — the runtime gets antd defaults.
5. **Forms:** use \`Form.useForm()\` and \`<Form.Item rules={[...]}>\` for validation. Never roll a custom validator unless the rule cannot be expressed declaratively.
6. **Tables:** use \`<Table>\` with the \`columns\`, \`dataSource\`, \`rowKey\`, and \`pagination\` props. Never reimplement pagination or sorting manually.
7. **Confirmations:** use \`<Modal>\` (or \`Modal.confirm\`) for destructive actions, and \`message.success(...)\` / \`message.error(...)\` for transient toasts.
8. **State:** use \`useState\` / \`useMemo\` / \`useCallback\` from React for all interactive state. The deliverable is a self-contained component — do not introduce a state manager (Redux / Zustand / etc.) unless the user explicitly asks.
9. **Mock data:** put any seed data in a \`const SEED = [...]\` array in the same file. CRUD operations go through \`useState\` updaters. Do not introduce a backend client, an HTTP fetch, or an \`useEffect\` that loads data — the user wires those in their own project later.
10. **Single file:** emit ONE \`.tsx\` file. Sub-components, helper types, and constants all live in the same file unless the user asks for a multi-file scaffold.

### Forbidden output

- \`<!doctype html>\`, \`<html>\`, \`<head>\`, \`<body>\` — this is not an HTML deliverable.
- \`<style>\` blocks with raw CSS rules. (Inline \`style={{ ... }}\` props for one-off layout tweaks are fine; large CSS lives in the user's own stylesheet.)
- \`<script>\` tags — this is a React component, not a page.
- \`import 'antd/dist/...'\` or \`import 'antd/dist/reset.css'\` — \`@otakus/design\` handles its own styles.
- Imports from \`react-router-dom\`, \`react-query\`, \`zustand\`, \`redux\`, or any router/state-management library.

### Reference fixture — worked example

The block below is a self-contained "用户管理" (user management) page demonstrating: filter toolbar, Table with custom-rendered cells, Tag/Badge for status, action column with icon buttons, paginated state, add/edit Modal with a Form + validation rules, and a delete confirm Modal. Match its component shapes (header layout, toolbar pattern, table-cell render functions, Form layout="vertical", Modal okText/cancelText, message.success usage) when generating new artifacts. Adapt copy, columns, and form fields to the user's actual brief — do not paste this verbatim.

${REACT_OTAKUS_FEW_SHOT}
`;

export function shouldRenderReactOtakusDirective(
  outputFormat: string | null | undefined,
): boolean {
  return outputFormat === 'react-otakus';
}
