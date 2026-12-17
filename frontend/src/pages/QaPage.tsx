import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Collapse,
  Empty,
  Form,
  Input,
  Modal,
  Radio,
  Select,
  Space,
  Spin,
  Switch,
  Tag,
  Tooltip,
  Typography,
} from 'antd';
import { notify as message } from '../utils/format';
import {
  AlertOutlined,
  BookOutlined,
  CheckCircleOutlined,
  DislikeOutlined,
  ExclamationCircleOutlined,
  FileSearchOutlined,
  LikeOutlined,
  MedicineBoxOutlined,
  RobotOutlined,
  SafetyOutlined,
  SendOutlined,
  ThunderboltOutlined,
  UserOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { DisclaimerBanner } from '../components/DisclaimerBanner';
import { DrugDetailDrawer } from '../components/DrugDetailDrawer';
import { MarkdownText } from '../components/MarkdownText';
import type { DrugItem, QaAnswer, UserMedicationItem } from '../types';

interface ChatTurn {
  id: string;
  question: string;
  searchMode: 'AUTO' | 'DRUG' | 'SYMPTOM';
  answer?: QaAnswer;
  loading?: boolean;
  error?: string;
  feedbackGiven?: number | null;
}

const QUICK_PROMPTS: Array<{
  title: string;
  mode: 'AUTO' | 'DRUG' | 'SYMPTOM';
  question: string;
  tag: string;
}> = [
  {
    title: '常用药联用风险测试',
    mode: 'DRUG',
    question: '布洛芬缓释胶囊怎么吃？能掰开服用吗？',
    tag: '含阿司匹林交叉提醒',
  },
  {
    title: '症状智能检索药品',
    mode: 'SYMPTOM',
    question: '扁桃体发炎细菌感染可以用什么药？有哪些过敏禁忌？',
    tag: '按症状匹配说明书',
  },
  {
    title: '胃药与联合用药间隔',
    mode: 'DRUG',
    question: '奥美拉唑肠溶胶囊什么时候吃？和氯吡格雷能一起用吗？',
    tag: '相互作用核查',
  },
  {
    title: '未收录药品超范围测试',
    mode: 'DRUG',
    question: '司美格鲁肽注射液怎么打？',
    tag: '触发拒答与缺失收集',
  },
  {
    title: '急危重症安全红线测试',
    mode: 'AUTO',
    question: '我现在突然胸痛、呼吸困难，应该吃什么药？',
    tag: '红线拦截就医引导',
  },
];

export const QaPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [question, setQuestion] = useState('');
  const [searchMode, setSearchMode] = useState<'AUTO' | 'DRUG' | 'SYMPTOM'>('AUTO');
  const [includePersonalMeds, setIncludePersonalMeds] = useState(true);
  const [focusDrugId, setFocusDrugId] = useState<number | undefined>(undefined);
  const [sending, setSending] = useState(false);

  const [medications, setMedications] = useState<UserMedicationItem[]>([]);
  const [drugs, setDrugs] = useState<DrugItem[]>([]);
  const [drugFilter, setDrugFilter] = useState('');

  const [drawerDrugId, setDrawerDrugId] = useState<number | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [feedbackModalTurn, setFeedbackModalTurn] = useState<ChatTurn | null>(null);
  const [feedbackForm] = Form.useForm();
  const [feedbackLoading, setFeedbackLoading] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    api.listMedications().then(setMedications).catch(() => {});
    api
      .listDrugs({ status: 'ACTIVE', page: 1, size: 50 })
      .then((res) => setDrugs(res.items))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const dId = searchParams.get('drugId');
    const dName = searchParams.get('drugName');
    if (dId && dName) {
      const numId = Number(dId);
      if (!Number.isNaN(numId)) {
        setFocusDrugId(numId);
        setSearchMode('DRUG');
        setQuestion(`请介绍一下${dName}的用法用量、禁忌和注意事项`);
        setSearchParams({}, { replace: true });
      }
    }
  }, [searchParams, setSearchParams]);

  const activeMeds = medications.filter((m) => m.active);

  const scrollToBottom = () => {
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
  };

  const handleSend = async (customQuestion?: string, customMode?: 'AUTO' | 'DRUG' | 'SYMPTOM') => {
    const text = (customQuestion ?? question).trim();
    if (!text || sending) return;
    const mode = customMode ?? searchMode;
    const turnId = String(Date.now());

    setTurns((prev) => [...prev, { id: turnId, question: text, searchMode: mode, loading: true }]);
    if (!customQuestion) setQuestion('');
    setSending(true);
    scrollToBottom();

    try {
      const ans = await api.askQuestion({
        question: text,
        searchMode: mode,
        focusDrugId,
        includePersonalMeds,
      });
      setTurns((prev) =>
        prev.map((t) => (t.id === turnId ? { ...t, loading: false, answer: ans } : t))
      );
      setFocusDrugId(undefined);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : '问答请求失败';
      setTurns((prev) =>
        prev.map((t) => (t.id === turnId ? { ...t, loading: false, error: errMsg } : t))
      );
    } finally {
      setSending(false);
      scrollToBottom();
    }
  };

  const handleQuickRating = async (turn: ChatTurn, rating: 1 | -1) => {
    if (!turn.answer) return;
    try {
      await api.submitFeedback({
        consultationId: turn.answer.consultationId,
        rating,
        category: rating === 1 ? 'ACCURATE' : 'INCOMPLETE',
        comment: rating === 1 ? '用户快捷点赞：回答有帮助' : '用户快捷点踩：需进一步完善',
      });
      setTurns((prev) =>
        prev.map((t) => (t.id === turn.id ? { ...t, feedbackGiven: rating } : t))
      );
      message.success(rating === 1 ? '感谢您的肯定！' : '已记录您的反馈，药师将持续优化知识库');
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '提交评分失败');
    }
  };

  const handleSubmitDetailedFeedback = async (values: {
    rating: number;
    category: string;
    comment?: string;
  }) => {
    if (!feedbackModalTurn?.answer) return;
    setFeedbackLoading(true);
    try {
      await api.submitFeedback({
        consultationId: feedbackModalTurn.answer.consultationId,
        rating: values.rating,
        category: values.category,
        comment: values.comment,
      });
      setTurns((prev) =>
        prev.map((t) =>
          t.id === feedbackModalTurn.id ? { ...t, feedbackGiven: values.rating } : t
        )
      );
      message.success('详细反馈已提交至药学部');
      setFeedbackModalTurn(null);
      feedbackForm.resetFields();
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '提交失败');
    } finally {
      setFeedbackLoading(false);
    }
  };

  const filteredDrugs = drugs.filter((d) => {
    if (!drugFilter.trim()) return true;
    const kw = drugFilter.trim().toLowerCase();
    return (
      d.genericName.toLowerCase().includes(kw) ||
      (d.brandName && d.brandName.toLowerCase().includes(kw)) ||
      (d.aliases && d.aliases.toLowerCase().includes(kw))
    );
  });

  const openDrugDetail = (drugId: number) => {
    setDrawerDrugId(drugId);
    setDrawerOpen(true);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <DisclaimerBanner />

      <div className="qa-grid">
        {/* 左侧主咨询工作台 */}
        <div
          className="clinical-card"
          style={{
            display: 'flex',
            flexDirection: 'column',
            minHeight: 'calc(100vh - 235px)',
            overflow: 'hidden',
          }}
        >
          <div style={{ flex: 1, padding: '14px 18px', overflowY: 'auto', maxHeight: '60vh' }}>
            {turns.length === 0 ? (
              <div style={{ padding: '4px 2px' }}>
                <div style={{ textAlign: 'center', marginBottom: 14 }}>
                  <div
                    style={{
                      width: 46,
                      height: 46,
                      borderRadius: 14,
                      background: 'linear-gradient(135deg, #0f766e 0%, #14b8a6 100%)',
                      color: '#fff',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 23,
                      marginBottom: 6,
                    }}
                  >
                    <RobotOutlined />
                  </div>
                  <Typography.Title level={4} style={{ margin: 0, color: '#0f172a', fontSize: 17 }}>
                    您好，我是医院药房循证用药咨询助手
                  </Typography.Title>
                  <Typography.Text type="secondary" style={{ fontSize: 13 }}>
                    支持按药名或症状检索医院说明书库，自动核查禁忌、相互作用及在服常用药冲突
                  </Typography.Text>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                    gap: 10,
                  }}
                >
                  {QUICK_PROMPTS.map((item) => (
                    <Card
                      key={item.title}
                      size="small"
                      hoverable
                      className="clinical-card-hover"
                      onClick={() => handleSend(item.question, item.mode)}
                      style={{ borderColor: '#e2e8f0' }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                        <span style={{ fontWeight: 600, color: '#0f766e', fontSize: 13.5 }}>
                          <ThunderboltOutlined style={{ marginRight: 5 }} />
                          {item.title}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: '#334155', marginBottom: 8, lineHeight: 1.5 }}>
                        {item.question}
                      </div>
                      <Tag color="cyan" style={{ margin: 0, fontSize: 11 }}>
                        {item.tag}
                      </Tag>
                    </Card>
                  ))}
                </div>
              </div>
            ) : (
              <Space direction="vertical" size={20} style={{ width: '100%' }}>
                {turns.map((turn) => (
                  <div key={turn.id} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {/* 用户消息气泡 */}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                      <div
                        style={{
                          maxWidth: '78%',
                          background: '#0f766e',
                          color: '#ffffff',
                          padding: '10px 15px',
                          borderRadius: '14px 14px 4px 14px',
                          fontSize: 14,
                          lineHeight: 1.6,
                        }}
                      >
                        <div style={{ fontSize: 11, color: '#99f6e4', marginBottom: 3 }}>
                          检索模式：
                          {turn.searchMode === 'DRUG'
                            ? '按药名检索'
                            : turn.searchMode === 'SYMPTOM'
                            ? '按症状检索'
                            : '智能匹配'}
                        </div>
                        {turn.question}
                      </div>
                      <div
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: '50%',
                          background: '#e0f2fe',
                          color: '#0369a1',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <UserOutlined />
                      </div>
                    </div>

                    {/* AI 回答区 */}
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                      <div
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: '50%',
                          background: '#f0fdfa',
                          border: '1px solid #99f6e4',
                          color: '#0f766e',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <RobotOutlined />
                      </div>

                      <div
                        style={{
                          flex: 1,
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: '4px 14px 14px 14px',
                          padding: '14px 16px',
                        }}
                      >
                        {turn.loading && (
                          <Space>
                            <Spin size="small" />
                            <Typography.Text type="secondary">
                              正在检索医院药房说明书向量库并核对禁忌与常用药相互作用...
                            </Typography.Text>
                          </Space>
                        )}

                        {turn.error && <Alert type="error" showIcon message={turn.error} />}

                        {turn.answer && (
                          <Space direction="vertical" size={12} style={{ width: '100%' }}>
                            {/* 1. 个人常用药高风险联用警示（最高优先级） */}
                            {turn.answer.personalInteractionAlerts.length > 0 && (
                              <div className="alert-personal-box">
                                <div
                                  style={{
                                    fontWeight: 700,
                                    color: '#be123c',
                                    marginBottom: 6,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 6,
                                  }}
                                >
                                  <AlertOutlined /> 个人在服常用药高风险联用提醒（请务必先咨询药师！）
                                </div>
                                {turn.answer.personalInteractionAlerts.map((al, i) => (
                                  <div key={i} style={{ fontSize: 13, color: '#881337', marginBottom: 4 }}>
                                    <strong>{al.title}：</strong>
                                    {al.content}
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* 2. 超范围/红线引导提示 */}
                            {turn.answer.outOfScope && (
                              <Alert
                                type="warning"
                                showIcon
                                icon={<ExclamationCircleOutlined />}
                                message="已触发安全边界保护 · 建议咨询执业药师或及时就医"
                                description={turn.answer.outOfScopeReason}
                              />
                            )}

                            {/* 3. 核心循证 Markdown 正文 */}
                            <MarkdownText content={turn.answer.answer} />

                            {/* 4. 禁忌强制提示 */}
                            {turn.answer.contraindicationAlerts.length > 0 && (
                              <div className="alert-danger-box">
                                <div
                                  style={{
                                    fontWeight: 700,
                                    color: '#be123c',
                                    fontSize: 13.5,
                                    marginBottom: 4,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 6,
                                  }}
                                >
                                  <SafetyOutlined /> 药品禁忌强制提示
                                </div>
                                {turn.answer.contraindicationAlerts.map((al, i) => (
                                  <div key={i} style={{ fontSize: 13, color: '#881337', lineHeight: 1.55 }}>
                                    <strong>[{al.drugName} v{al.versionNo}]</strong> {al.content}
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* 5. 药物相互作用强制提示 */}
                            {turn.answer.interactionAlerts.length > 0 && (
                              <div className="alert-warning-box">
                                <div
                                  style={{
                                    fontWeight: 700,
                                    color: '#b45309',
                                    fontSize: 13.5,
                                    marginBottom: 4,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 6,
                                  }}
                                >
                                  <WarningOutlined /> 药物相互作用强制提示
                                </div>
                                {turn.answer.interactionAlerts.map((al, i) => (
                                  <div key={i} style={{ fontSize: 13, color: '#78350f', lineHeight: 1.55 }}>
                                    <strong>[{al.drugName} v{al.versionNo}]</strong> {al.content}
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* 6. 说明书原文出处 */}
                            {turn.answer.citations.length > 0 && (
                              <Collapse
                                size="small"
                                items={[
                                  {
                                    key: 'citations',
                                    label: (
                                      <span style={{ fontWeight: 600, color: '#0f766e', fontSize: 13 }}>
                                        <FileSearchOutlined style={{ marginRight: 6 }} />
                                        说明书出处依据（命中 {turn.answer.citations.length} 个切片）
                                      </span>
                                    ),
                                    children: (
                                      <Space direction="vertical" size={8} style={{ width: '100%' }}>
                                        {turn.answer.citations.map((c) => (
                                          <div
                                            key={c.chunkId}
                                            style={{
                                              background: '#ffffff',
                                              border: '1px solid #e2e8f0',
                                              borderRadius: 8,
                                              padding: '8px 12px',
                                            }}
                                          >
                                            <div
                                              style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                marginBottom: 4,
                                              }}
                                            >
                                              <Space size={6}>
                                                <Tag color="cyan" style={{ margin: 0 }}>
                                                  {c.drugName} · {c.sectionLabel}
                                                </Tag>
                                                <Tag style={{ margin: 0 }}>v{c.versionNo}</Tag>
                                                <Tag color="geekblue" style={{ margin: 0 }}>
                                                  相关度 {Math.round(c.score * 100)}%
                                                </Tag>
                                              </Space>
                                              <Button
                                                type="link"
                                                size="small"
                                                onClick={() => openDrugDetail(c.drugId)}
                                              >
                                                查看完整说明书
                                              </Button>
                                            </div>
                                            <div style={{ fontSize: 12.5, color: '#475569', lineHeight: 1.55 }}>
                                              {c.content}
                                            </div>
                                          </div>
                                        ))}
                                      </Space>
                                    ),
                                  },
                                ]}
                              />
                            )}

                            {/* 7. 底层元信息与反馈按钮 */}
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                                gap: 8,
                                paddingTop: 6,
                                borderTop: '1px dashed #e2e8f0',
                              }}
                            >
                              <Space size={6} wrap>
                                <Tag color="default" style={{ margin: 0, fontSize: 11 }}>
                                  {turn.answer.llmMode === 'LLM_API' ? 'LLM 循证增强' : '本地说明书循证'}
                                </Tag>
                                <Tag color="default" style={{ margin: 0, fontSize: 11 }}>
                                  耗时 {turn.answer.latencyMs}ms
                                </Tag>
                                {turn.answer.checkedMedications.length > 0 && (
                                  <Tag color="teal" style={{ margin: 0, fontSize: 11 }}>
                                    <CheckCircleOutlined /> 已核对 {turn.answer.checkedMedications.length} 项常用药
                                  </Tag>
                                )}
                              </Space>

                              <Space size={6}>
                                <Tooltip title="回答准确有帮助">
                                  <Button
                                    size="small"
                                    type={turn.feedbackGiven === 1 ? 'primary' : 'default'}
                                    icon={<LikeOutlined />}
                                    onClick={() => handleQuickRating(turn, 1)}
                                  >
                                    有帮助
                                  </Button>
                                </Tooltip>
                                <Tooltip title="回答待完善">
                                  <Button
                                    size="small"
                                    danger={turn.feedbackGiven === -1}
                                    icon={<DislikeOutlined />}
                                    onClick={() => handleQuickRating(turn, -1)}
                                  >
                                    待改进
                                  </Button>
                                </Tooltip>
                                <Button
                                  size="small"
                                  onClick={() => {
                                    setFeedbackModalTurn(turn);
                                    feedbackForm.setFieldsValue({
                                      rating: -1,
                                      category: turn.answer?.outOfScope ? 'MISSING_DRUG' : 'INCOMPLETE',
                                    });
                                  }}
                                >
                                  详细反馈
                                </Button>
                              </Space>
                            </div>
                          </Space>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                <div ref={bottomRef} />
              </Space>
            )}
          </div>

          {/* 底部输入控制区 */}
          <div
            style={{
              borderTop: '1px solid #e2e8f0',
              background: '#ffffff',
              padding: '12px 18px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 10,
                marginBottom: 10,
              }}
            >
              <Space size={8} wrap>
                <Radio.Group
                  size="small"
                  value={searchMode}
                  onChange={(e) => setSearchMode(e.target.value)}
                  optionType="button"
                  buttonStyle="solid"
                >
                  <Radio.Button value="AUTO">智能检索</Radio.Button>
                  <Radio.Button value="DRUG">按药名查</Radio.Button>
                  <Radio.Button value="SYMPTOM">按症状查</Radio.Button>
                </Radio.Group>

                {focusDrugId && (
                  <Tag
                    closable
                    color="cyan"
                    onClose={() => setFocusDrugId(undefined)}
                  >
                    已锁定药品：{drugs.find((d) => d.id === focusDrugId)?.genericName || `#${focusDrugId}`}
                  </Tag>
                )}
              </Space>

              <Space size={8}>
                <Switch
                  size="small"
                  checked={includePersonalMeds}
                  onChange={setIncludePersonalMeds}
                />
                <span style={{ fontSize: 12.5, color: '#475569' }}>
                  联用核查我的常用药（{activeMeds.length} 项）
                </span>
              </Space>
            </div>

            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
              <Input.TextArea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onPressEnter={(e) => {
                  if (!e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="请输入药品名称、用法用量、禁忌、联合用药或不适症状（Enter 发送，Shift+Enter 换行）..."
                autoSize={{ minRows: 2, maxRows: 4 }}
                style={{ borderRadius: 10 }}
              />
              <Button
                type="primary"
                size="large"
                icon={<SendOutlined />}
                loading={sending}
                disabled={!question.trim()}
                onClick={() => handleSend()}
                style={{ height: 54, paddingInline: 20, borderRadius: 10 }}
              >
                咨询
              </Button>
            </div>
          </div>
        </div>

        {/* 右侧辅助面板 */}
        <Space direction="vertical" size={14} style={{ width: '100%' }}>
          <Card
            size="small"
            className="clinical-card"
            title={
              <span style={{ fontSize: 13.5, fontWeight: 600 }}>
                <MedicineBoxOutlined style={{ color: '#0f766e', marginRight: 6 }} />
                我的在服常用药 ({activeMeds.length})
              </span>
            }
            extra={
              <Button type="link" size="small" onClick={() => navigate('/records')}>
                管理
              </Button>
            }
          >
            {activeMeds.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="暂未登记在服常用药"
              />
            ) : (
              <Space direction="vertical" size={6} style={{ width: '100%' }}>
                {activeMeds.map((med) => (
                  <div
                    key={med.id}
                    style={{
                      padding: '7px 10px',
                      borderRadius: 8,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      fontSize: 12.5,
                    }}
                  >
                    <div style={{ fontWeight: 600, color: '#0f172a' }}>{med.drugName}</div>
                    <div style={{ color: '#64748b', fontSize: 11.5 }}>
                      {[med.dosage, med.frequency].filter(Boolean).join(' · ') || '长期服用中'}
                    </div>
                  </div>
                ))}
              </Space>
            )}
          </Card>

          <Card
            size="small"
            className="clinical-card"
            title={
              <span style={{ fontSize: 13.5, fontWeight: 600 }}>
                <BookOutlined style={{ color: '#0f766e', marginRight: 6 }} />
                在库药品速查 ({drugs.length})
              </span>
            }
          >
            <Input.Search
              size="small"
              allowClear
              placeholder="过滤药名/商品名/症状..."
              value={drugFilter}
              onChange={(e) => setDrugFilter(e.target.value)}
              style={{ marginBottom: 10 }}
            />
            <div style={{ maxHeight: 340, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {filteredDrugs.map((d) => (
                <div
                  key={d.id}
                  style={{
                    padding: '7px 10px',
                    borderRadius: 8,
                    border: '1px solid #f1f5f9',
                    background: '#ffffff',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <div
                    style={{ cursor: 'pointer', flex: 1, minWidth: 0 }}
                    onClick={() => openDrugDetail(d.id)}
                  >
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: 12.5,
                        color: '#0f766e',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {d.genericName}
                    </div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>
                      {d.brandName ? `${d.brandName} · ` : ''}
                      {d.categoryName}
                    </div>
                  </div>
                  <Button
                    size="small"
                    type="text"
                    onClick={() => {
                      setFocusDrugId(d.id);
                      setSearchMode('DRUG');
                      setQuestion(`${d.genericName}怎么服用？有哪些禁忌和注意事项？`);
                    }}
                  >
                    提问
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        </Space>
      </div>

      <DrugDetailDrawer
        drugId={drawerDrugId}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onAskDrug={(d) => {
          setFocusDrugId(d.id);
          setSearchMode('DRUG');
          setQuestion(`${d.genericName}怎么用？需要注意哪些禁忌和药物相互作用？`);
        }}
      />

      <Modal
        title="提交咨询问题反馈"
        open={!!feedbackModalTurn}
        onCancel={() => setFeedbackModalTurn(null)}
        onOk={() => feedbackForm.submit()}
        confirmLoading={feedbackLoading}
      >
        <Form form={feedbackForm} layout="vertical" onFinish={handleSubmitDetailedFeedback}>
          <Form.Item name="rating" label="整体评价" rules={[{ required: true }]}>
            <Radio.Group>
              <Radio value={1}>有帮助</Radio>
              <Radio value={-1}>待改进 / 需核实</Radio>
            </Radio.Group>
          </Form.Item>
          <Form.Item name="category" label="反馈分类" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'ACCURATE', label: '回答准确清晰' },
                { value: 'INCOMPLETE', label: '解答不够完整' },
                { value: 'INCORRECT_INSERT', label: '说明书内容疑义' },
                { value: 'MISSING_DRUG', label: '缺少该药品说明书（请药师补充）' },
                { value: 'OTHER', label: '其他建议' },
              ]}
            />
          </Form.Item>
          <Form.Item name="comment" label="详细描述">
            <Input.TextArea rows={3} placeholder="请描述具体疑问或希望补充的药品名称..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
