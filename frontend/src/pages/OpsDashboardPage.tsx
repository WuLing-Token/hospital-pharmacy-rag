import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Col,
  Drawer,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Statistic,
  Table,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import {
  FEEDBACK_CATEGORY_MAP,
  FEEDBACK_STATUS_MAP,
  formatTime,
  notify as message,
} from '../utils/format';
import {
  AuditOutlined,
  BarChartOutlined,
  CheckCircleOutlined,
  DownloadOutlined,
  ExclamationCircleOutlined,
  EyeOutlined,
  MedicineBoxOutlined,
  PlusOutlined,
  ReloadOutlined,
  SmileOutlined,
} from '@ant-design/icons';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { MarkdownText } from '../components/MarkdownText';
import type {
  ConsultationDetail,
  FeedbackItem,
  KnowledgeGapItem,
  OpsOverviewData,
} from '../types';

const PIE_COLORS = ['#0f766e', '#0d9488', '#0284c7', '#6366f1', '#f59e0b', '#ec4899', '#8b5cf6'];

export const OpsDashboardPage: React.FC = () => {
  const navigate = useNavigate();

  const [overview, setOverview] = useState<OpsOverviewData | null>(null);
  const [days, setDays] = useState(7);
  const [loadingOverview, setLoadingOverview] = useState(false);

  const [auditLogs, setAuditLogs] = useState<ConsultationDetail[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPage, setAuditPage] = useState(1);
  const [auditKeyword, setAuditKeyword] = useState('');
  const [auditOutOfScope, setAuditOutOfScope] = useState<boolean | undefined>(undefined);
  const [loadingAudit, setLoadingAudit] = useState(false);
  const [auditDetail, setAuditDetail] = useState<ConsultationDetail | null>(null);

  const [gaps, setGaps] = useState<KnowledgeGapItem[]>([]);
  const [gapStatusFilter, setGapStatusFilter] = useState<string | undefined>(undefined);
  const [editingGap, setEditingGap] = useState<KnowledgeGapItem | null>(null);
  const [gapForm] = Form.useForm();
  const [newGapOpen, setNewGapOpen] = useState(false);
  const [newGapForm] = Form.useForm();

  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
  const [replyingFb, setReplyingFb] = useState<FeedbackItem | null>(null);
  const [replyForm] = Form.useForm();

  const loadOverview = useCallback(async (d = days) => {
    setLoadingOverview(true);
    try {
      const data = await api.getOpsOverview(d);
      setOverview(data);
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '加载运营数据失败');
    } finally {
      setLoadingOverview(false);
    }
  }, [days]);

  const loadAuditLogs = useCallback(
    async (page = auditPage) => {
      setLoadingAudit(true);
      try {
        const res = await api.listAuditLogs({
          keyword: auditKeyword || undefined,
          outOfScope: auditOutOfScope,
          page,
          size: 10,
        });
        setAuditLogs(res.items);
        setAuditTotal(res.total);
        setAuditPage(res.page);
      } catch (err: unknown) {
        message.error(err instanceof Error ? err.message : '加载审计日志失败');
      } finally {
        setLoadingAudit(false);
      }
    },
    [auditKeyword, auditOutOfScope, auditPage]
  );

  const loadGapsAndFeedbacks = useCallback(async () => {
    try {
      const [gList, fbList] = await Promise.all([
        api.listKnowledgeGaps(gapStatusFilter),
        api.listAllFeedbacks(),
      ]);
      setGaps(gList);
      setFeedbacks(fbList);
    } catch {
      // ignore
    }
  }, [gapStatusFilter]);

  useEffect(() => {
    loadOverview(days);
  }, [days]);

  useEffect(() => {
    loadAuditLogs(1);
  }, [auditOutOfScope]);

  useEffect(() => {
    loadGapsAndFeedbacks();
  }, [gapStatusFilter]);

  const handleExportCsv = async () => {
    try {
      await api.exportAuditCsv();
      message.success('审计日志 CSV 导出成功');
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '导出失败');
    }
  };

  const handleUpdateGap = async (values: { status: string; resolutionNote?: string }) => {
    if (!editingGap) return;
    try {
      await api.updateKnowledgeGap(editingGap.id, values);
      message.success('缺失问题处理状态已更新');
      setEditingGap(null);
      loadGapsAndFeedbacks();
      loadOverview(days);
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '更新失败');
    }
  };

  const handleCreateGap = async (values: { question: string; extractedTopic?: string }) => {
    try {
      await api.createKnowledgeGap(values);
      message.success('已登记知识库待补录问题');
      setNewGapOpen(false);
      newGapForm.resetFields();
      loadGapsAndFeedbacks();
      loadOverview(days);
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '登记失败');
    }
  };

  const handleReplyFeedback = async (values: { status: string; adminReply?: string }) => {
    if (!replyingFb) return;
    try {
      await api.replyFeedback(replyingFb.id, values);
      message.success('已回复并更新反馈状态');
      setReplyingFb(null);
      loadGapsAndFeedbacks();
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '处理失败');
    }
  };

  const extractLikelyDrugName = (question: string) => {
    const match = question.match(
      /([\u4e00-\u9fa5A-Za-z0-9]{2,12}(?:注射液|肠溶片|缓释片|咀嚼片|胶囊|颗粒|口服液|片|散))/
    );
    return match ? match[1] : '';
  };

  const sum = overview?.summary;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* KPI 总览 */}
      <Row gutter={[14, 14]}>
        <Col xs={24} sm={12} lg={6}>
          <Card size="small" className="clinical-card" loading={loadingOverview} style={{ height: '100%' }}>
            <Statistic
              title="累计用药咨询次数"
              value={sum?.totalConsultations ?? 0}
              prefix={<AuditOutlined style={{ color: '#0f766e' }} />}
              suffix={<Tag color="cyan">今日 +{sum?.todayConsultations ?? 0}</Tag>}
            />
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
              已累计收录审计日志：<strong>{sum?.totalConsultations ?? 0}</strong> 条
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card size="small" className="clinical-card" loading={loadingOverview} style={{ height: '100%' }}>
            <Statistic
              title="在用药品说明书库"
              value={sum?.activeDrugCount ?? 0}
              prefix={<MedicineBoxOutlined style={{ color: '#0284c7' }} />}
              suffix={<span style={{ fontSize: 13, color: '#64748b' }}>种（总 {sum?.totalDrugCount ?? 0}）</span>}
            />
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
              均已切分向量片段并同步 RAG 索引
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card size="small" className="clinical-card" loading={loadingOverview} style={{ height: '100%' }}>
            <Statistic
              title="超范围拒答占比"
              value={sum?.outOfScopeRate ?? 0}
              precision={1}
              suffix="%"
              prefix={<ExclamationCircleOutlined style={{ color: '#d97706' }} />}
            />
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
              待处理缺失问题：<strong>{sum?.pendingGapCount ?? 0}</strong> 条
            </div>
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card size="small" className="clinical-card" loading={loadingOverview} style={{ height: '100%' }}>
            <Statistic
              title="用户正向满意率"
              value={sum?.satisfactionRate ?? 100}
              precision={1}
              suffix="%"
              prefix={<SmileOutlined style={{ color: '#16a34a' }} />}
            />
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
              待回复用户反馈：<strong>{sum?.openFeedbackCount ?? 0}</strong> 条
            </div>
          </Card>
        </Col>
      </Row>

      <div className="clinical-card" style={{ padding: '14px 20px' }}>
        <Tabs
          items={[
            {
              key: 'overview',
              label: (
                <span>
                  <BarChartOutlined /> 高频问题统计与运行趋势
                </span>
              ),
              children: (
                <Space direction="vertical" size={16} style={{ width: '100%' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography.Text type="secondary">
                      统计医院药房咨询量、超范围触发趋势、高频问题及知识库类目覆盖情况
                    </Typography.Text>
                    <Space>
                      <Select
                        size="small"
                        value={days}
                        onChange={setDays}
                        options={[
                          { value: 7, label: '近 7 天' },
                          { value: 14, label: '近 14 天' },
                          { value: 30, label: '近 30 天' },
                        ]}
                      />
                      <Button size="small" icon={<ReloadOutlined />} onClick={() => loadOverview(days)}>
                        刷新
                      </Button>
                    </Space>
                  </div>

                  <Row gutter={[16, 16]}>
                    <Col xs={24} lg={15}>
                      <Card size="small" title="每日咨询与超范围触发趋势">
                        <div style={{ width: '100%', height: 270 }}>
                          <ResponsiveContainer>
                            <AreaChart data={overview?.trend || []}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                              <XAxis dataKey="date" />
                              <YAxis allowDecimals={false} />
                              <RechartsTooltip />
                              <Area
                                type="monotone"
                                dataKey="total"
                                name="总咨询数"
                                stroke="#0f766e"
                                fill="#99f6e4"
                              />
                              <Area
                                type="monotone"
                                dataKey="outOfScope"
                                name="超范围拦截"
                                stroke="#d97706"
                                fill="#fde68a"
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      </Card>
                    </Col>

                    <Col xs={24} lg={9}>
                      <Card size="small" title="知识库药品分类分布">
                        <div style={{ width: '100%', height: 270 }}>
                          <ResponsiveContainer>
                            <PieChart>
                              <Pie
                                data={overview?.categoryStats || []}
                                dataKey="value"
                                nameKey="name"
                                cx="50%"
                                cy="44%"
                                innerRadius={44}
                                outerRadius={74}
                              >
                                {(overview?.categoryStats || []).map((entry, idx) => (
                                  <Cell
                                    key={entry.name}
                                    fill={PIE_COLORS[idx % PIE_COLORS.length]}
                                  />
                                ))}
                              </Pie>
                              <RechartsTooltip />
                              <Legend wrapperStyle={{ fontSize: 11.5 }} />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                      </Card>
                    </Col>
                  </Row>

                  <Row gutter={[16, 16]}>
                    <Col xs={24} lg={11}>
                      <Card size="small" title="高频检索命中药品 Top 10">
                        <div style={{ width: '100%', height: 280 }}>
                          <ResponsiveContainer>
                            <BarChart
                              data={overview?.topDrugs || []}
                              layout="vertical"
                              margin={{ left: 30, right: 20 }}
                            >
                              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                              <XAxis type="number" allowDecimals={false} />
                              <YAxis type="category" dataKey="drugName" width={120} />
                              <RechartsTooltip />
                              <Bar dataKey="count" name="命中次数" fill="#0f766e" radius={[0, 4, 4, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </Card>
                    </Col>

                    <Col xs={24} lg={13}>
                      <Card size="small" title="高频患者咨询问题排行">
                        <Table
                          size="small"
                          rowKey="question"
                          pagination={false}
                          dataSource={overview?.topQuestions || []}
                          columns={[
                            { title: '咨询问题', dataIndex: 'question', ellipsis: true },
                            {
                              title: '频次',
                              dataIndex: 'count',
                              width: 70,
                              render: (c: number) => <Tag color="cyan">{c} 次</Tag>,
                            },
                            {
                              title: '覆盖状态',
                              dataIndex: 'outOfScope',
                              width: 95,
                              render: (oos: boolean) =>
                                oos ? <Tag color="orange">缺失/越界</Tag> : <Tag color="success">已覆盖</Tag>,
                            },
                          ]}
                        />
                      </Card>
                    </Col>
                  </Row>
                </Space>
              ),
            },
            {
              key: 'audit',
              label: (
                <span>
                  <AuditOutlined /> 问答审计日志 ({auditTotal})
                </span>
              ),
              children: (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 10,
                      marginBottom: 14,
                    }}
                  >
                    <Space wrap>
                      <Input.Search
                        allowClear
                        style={{ width: 260 }}
                        placeholder="检索提问、用户名或命中药名..."
                        value={auditKeyword}
                        onChange={(e) => setAuditKeyword(e.target.value)}
                        onSearch={() => loadAuditLogs(1)}
                      />
                      <Select
                        allowClear
                        style={{ width: 150 }}
                        placeholder="是否超范围"
                        value={auditOutOfScope}
                        onChange={setAuditOutOfScope}
                        options={[
                          { value: false, label: '正常说明书命中' },
                          { value: true, label: '触发超范围拒答' },
                        ]}
                      />
                      <Button icon={<ReloadOutlined />} onClick={() => loadAuditLogs(auditPage)}>
                        刷新
                      </Button>
                    </Space>
                    <Button type="primary" icon={<DownloadOutlined />} onClick={handleExportCsv}>
                      导出审计日志 CSV
                    </Button>
                  </div>

                  <Table
                    rowKey="id"
                    loading={loadingAudit}
                    dataSource={auditLogs}
                    scroll={{ x: 960 }}
                    pagination={{
                      current: auditPage,
                      pageSize: 10,
                      total: auditTotal,
                      onChange: (p) => loadAuditLogs(p),
                    }}
                    columns={[
                      { title: 'ID', dataIndex: 'id', width: 65 },
                      { title: '用户', dataIndex: 'username', width: 95 },
                      { title: '咨询问题', dataIndex: 'question', ellipsis: true },
                      {
                        title: '范围状态',
                        width: 115,
                        render: (_: unknown, r: ConsultationDetail) =>
                          r.outOfScope ? (
                            <Tag color="warning">超范围拒答</Tag>
                          ) : (
                            <Tag color="success">循证命中</Tag>
                          ),
                      },
                      {
                        title: '生成引擎',
                        dataIndex: 'llmMode',
                        width: 135,
                        render: (m: string) => <Tag>{m || 'LOCAL_GROUNDED'}</Tag>,
                      },
                      {
                        title: '置信度 / 耗时',
                        width: 140,
                        render: (_: unknown, r: ConsultationDetail) =>
                          `${Math.round((r.confidenceScore ?? 0) * 100)}% · ${r.latencyMs ?? 0}ms`,
                      },
                      {
                        title: '时间',
                        dataIndex: 'createdAt',
                        width: 175,
                        render: (v: string) => <span style={{ whiteSpace: 'nowrap' }}>{formatTime(v)}</span>,
                      },
                      {
                        title: '操作',
                        width: 90,
                        fixed: 'right' as const,
                        render: (_: unknown, r: ConsultationDetail) => (
                          <Button size="small" icon={<EyeOutlined />} onClick={() => setAuditDetail(r)}>
                            详情
                          </Button>
                        ),
                      },
                    ]}
                  />
                </div>
              ),
            },
            {
              key: 'gaps',
              label: (
                <span>
                  <ExclamationCircleOutlined /> 知识库缺失与反馈 ({gaps.length})
                </span>
              ),
              children: (
                <Space direction="vertical" size={20} style={{ width: '100%' }}>
                  <Card
                    size="small"
                    title="知识库缺失问题收集池（超范围提问 & 用户反馈自动汇集）"
                    extra={
                      <Space>
                        <Select
                          allowClear
                          size="small"
                          style={{ width: 120 }}
                          placeholder="全部状态"
                          value={gapStatusFilter}
                          onChange={setGapStatusFilter}
                          options={[
                            { value: 'PENDING', label: '待处理' },
                            { value: 'IN_PROGRESS', label: '录入中' },
                            { value: 'RESOLVED', label: '已补录' },
                            { value: 'IGNORED', label: '已忽略' },
                          ]}
                        />
                        <Button
                          size="small"
                          type="primary"
                          icon={<PlusOutlined />}
                          onClick={() => setNewGapOpen(true)}
                        >
                          手工登记缺失
                        </Button>
                      </Space>
                    }
                  >
                    <Table
                      size="small"
                      rowKey="id"
                      dataSource={gaps}
                      scroll={{ x: 860 }}
                      pagination={{ pageSize: 6 }}
                      columns={[
                        { title: '缺失问题', dataIndex: 'question', width: 220 },
                        { title: '识别主题/原因', dataIndex: 'extractedTopic', width: 210, ellipsis: true },
                        {
                          title: '提问频次',
                          dataIndex: 'hitCount',
                          width: 90,
                          render: (h: number) => <Tag color="red">{h} 次</Tag>,
                        },
                        {
                          title: '来源',
                          dataIndex: 'sourceType',
                          width: 110,
                          render: (s: string) =>
                            s === 'OUT_OF_SCOPE' ? '超范围自动' : s === 'USER_FEEDBACK' ? '用户反馈' : '手工录入',
                        },
                        {
                          title: '状态',
                          dataIndex: 'status',
                          width: 95,
                          render: (s: string) => {
                            const color =
                              s === 'RESOLVED'
                                ? 'success'
                                : s === 'IN_PROGRESS'
                                ? 'processing'
                                : s === 'IGNORED'
                                ? 'default'
                                : 'warning';
                            const label =
                              s === 'RESOLVED'
                                ? '已补录'
                                : s === 'IN_PROGRESS'
                                ? '录入中'
                                : s === 'IGNORED'
                                ? '已忽略'
                                : '待处理';
                            return <Tag color={color}>{label}</Tag>;
                          },
                        },
                        {
                          title: '操作',
                          width: 210,
                          render: (_: unknown, g: KnowledgeGapItem) => (
                            <Space size={4}>
                              <Button
                                size="small"
                                type="primary"
                                ghost
                                onClick={() => {
                                  const name = extractLikelyDrugName(g.question) || g.question.slice(0, 12);
                                  navigate(`/drugs?createName=${encodeURIComponent(name)}`);
                                }}
                              >
                                去录入说明书
                              </Button>
                              <Button
                                size="small"
                                onClick={() => {
                                  setEditingGap(g);
                                  gapForm.setFieldsValue({
                                    status: g.status,
                                    resolutionNote: g.resolutionNote,
                                  });
                                }}
                              >
                                状态
                              </Button>
                            </Space>
                          ),
                        },
                      ]}
                    />
                  </Card>

                  <Card size="small" title="患者咨询问题反馈审阅">
                    <Table
                      size="small"
                      rowKey="id"
                      dataSource={feedbacks}
                      scroll={{ x: 820 }}
                      pagination={{ pageSize: 6 }}
                      columns={[
                        { title: '用户', dataIndex: 'username', width: 85 },
                        {
                          title: '评分',
                          dataIndex: 'rating',
                          width: 80,
                          render: (r: number) =>
                            r > 0 ? <Tag color="success">好评</Tag> : <Tag color="orange">差评</Tag>,
                        },
                        {
                          title: '分类',
                          dataIndex: 'category',
                          width: 115,
                          render: (v: string) => <Tag>{FEEDBACK_CATEGORY_MAP[v] || v}</Tag>,
                        },
                        { title: '反馈意见', dataIndex: 'comment', width: 220 },
                        {
                          title: '状态',
                          dataIndex: 'status',
                          width: 90,
                          render: (s: string) => {
                            const meta = FEEDBACK_STATUS_MAP[s] || { label: s, color: 'default' };
                            return <Tag color={meta.color}>{meta.label}</Tag>;
                          },
                        },
                        { title: '药师回复', dataIndex: 'adminReply', width: 200, render: (v: string) => v || '—' },
                        {
                          title: '处理',
                          width: 90,
                          render: (_: unknown, fb: FeedbackItem) => (
                            <Button
                              size="small"
                              icon={<CheckCircleOutlined />}
                              onClick={() => {
                                setReplyingFb(fb);
                                replyForm.setFieldsValue({
                                  status: fb.status === 'OPEN' ? 'RESOLVED' : fb.status,
                                  adminReply: fb.adminReply || '',
                                });
                              }}
                            >
                              回复
                            </Button>
                          ),
                        },
                      ]}
                    />
                  </Card>
                </Space>
              ),
            },
          ]}
        />
      </div>

      {/* 审计详情抽屉 */}
      <Drawer
        width={680}
        open={!!auditDetail}
        onClose={() => setAuditDetail(null)}
        title={`问答审计详情 #${auditDetail?.id ?? ''}`}
      >
        {auditDetail && (
          <Space direction="vertical" size={14} style={{ width: '100%' }}>
            <Card size="small" style={{ background: '#f8fafc' }}>
              <div>
                <strong>提问用户：</strong>
                {auditDetail.username} · <strong>时间：</strong>
                {formatTime(auditDetail.createdAt)}
              </div>
              <div style={{ marginTop: 6 }}>
                <strong>提问内容：</strong>
                {auditDetail.question}
              </div>
              <div style={{ marginTop: 6 }}>
                <Space>
                  <Tag color={auditDetail.outOfScope ? 'warning' : 'success'}>
                    {auditDetail.outOfScope ? '超范围拒答' : '正常循证回答'}
                  </Tag>
                  <Tag>模式：{auditDetail.llmMode}</Tag>
                  <Tag>置信度：{Math.round((auditDetail.confidenceScore ?? 0) * 100)}%</Tag>
                  <Tag>耗时：{auditDetail.latencyMs}ms</Tag>
                </Space>
              </div>
              {auditDetail.outOfScopeReason && (
                <div style={{ marginTop: 6, color: '#b45309' }}>
                  <strong>拦截原因：</strong>
                  {auditDetail.outOfScopeReason}
                </div>
              )}
            </Card>
            <Card size="small" title="实际返回给用户的回答">
              <MarkdownText content={auditDetail.answer} />
            </Card>
          </Space>
        )}
      </Drawer>

      {/* 更新缺失问题状态 Modal */}
      <Modal
        open={!!editingGap}
        title="更新缺失问题处理状态"
        onCancel={() => setEditingGap(null)}
        onOk={() => gapForm.submit()}
      >
        <Form form={gapForm} layout="vertical" onFinish={handleUpdateGap}>
          <Form.Item name="status" label="处理状态" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'PENDING', label: '待处理' },
                { value: 'IN_PROGRESS', label: '药师正在核对录入' },
                { value: 'RESOLVED', label: '已补录至药品库' },
                { value: 'IGNORED', label: '无效/已忽略' },
              ]}
            />
          </Form.Item>
          <Form.Item name="resolutionNote" label="处理备注">
            <Input.TextArea rows={3} placeholder="填写补充说明或负责药师..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* 手工新增缺失问题 Modal */}
      <Modal
        open={newGapOpen}
        title="手工登记知识库待补录问题"
        onCancel={() => setNewGapOpen(false)}
        onOk={() => newGapForm.submit()}
      >
        <Form form={newGapForm} layout="vertical" onFinish={handleCreateGap}>
          <Form.Item
            name="question"
            label="临床常见问题或未收录药品"
            rules={[{ required: true, message: '请输入问题' }]}
          >
            <Input placeholder="例如：阿托伐他汀钙片晚上吃还是早上吃？" />
          </Form.Item>
          <Form.Item name="extractedTopic" label="主题摘要">
            <Input placeholder="例如：降脂药说明书补充" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 回复反馈 Modal */}
      <Modal
        open={!!replyingFb}
        title="药师审核并回复用户反馈"
        onCancel={() => setReplyingFb(null)}
        onOk={() => replyForm.submit()}
      >
        <Form form={replyForm} layout="vertical" onFinish={handleReplyFeedback}>
          <Form.Item name="status" label="处理状态" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'REVIEWED', label: '已审核' },
                { value: 'RESOLVED', label: '已解决并闭环' },
              ]}
            />
          </Form.Item>
          <Form.Item name="adminReply" label="药师回复内容" rules={[{ required: true }]}>
            <Input.TextArea rows={3} placeholder="向患者反馈核对或补录进展..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
