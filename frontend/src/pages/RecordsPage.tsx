import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Col,
  Drawer,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Radio,
  Row,
  Select,
  Space,
  Switch,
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
  CommentOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  HistoryOutlined,
  MedicineBoxOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { api } from '../api/client';
import { MarkdownText } from '../components/MarkdownText';
import type {
  ConsultationDetail,
  DrugItem,
  FeedbackItem,
  UserMedicationItem,
} from '../types';

export const RecordsPage: React.FC = () => {
  const [consultations, setConsultations] = useState<ConsultationDetail[]>([]);
  const [cTotal, setCTotal] = useState(0);
  const [cPage, setCPage] = useState(1);
  const [cKeyword, setCKeyword] = useState('');
  const [cLoading, setCLoading] = useState(false);
  const [detailRecord, setDetailRecord] = useState<ConsultationDetail | null>(null);

  const [medications, setMedications] = useState<UserMedicationItem[]>([]);
  const [drugs, setDrugs] = useState<DrugItem[]>([]);
  const [medModalOpen, setMedModalOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<UserMedicationItem | null>(null);
  const [medForm] = Form.useForm();
  const [savingMed, setSavingMed] = useState(false);

  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
  const [fbModalOpen, setFbModalOpen] = useState(false);
  const [fbForm] = Form.useForm();
  const [savingFb, setSavingFb] = useState(false);

  const fetchConsultations = useCallback(
    async (page = cPage) => {
      setCLoading(true);
      try {
        const res = await api.listConsultations({
          keyword: cKeyword || undefined,
          page,
          size: 8,
        });
        setConsultations(res.items);
        setCTotal(res.total);
        setCPage(res.page);
      } catch (err: unknown) {
        message.error(err instanceof Error ? err.message : '加载咨询历史失败');
      } finally {
        setCLoading(false);
      }
    },
    [cKeyword, cPage]
  );

  const fetchMedications = useCallback(async () => {
    try {
      const list = await api.listMedications();
      setMedications(list);
    } catch {
      // ignore
    }
  }, []);

  const fetchFeedbacks = useCallback(async () => {
    try {
      const list = await api.listMyFeedbacks();
      setFeedbacks(list);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchConsultations(1);
    fetchMedications();
    fetchFeedbacks();
    api
      .listDrugs({ status: 'ACTIVE', page: 1, size: 100 })
      .then((res) => setDrugs(res.items))
      .catch(() => {});
  }, []);

  const handleDeleteConsultation = async (id: number) => {
    try {
      await api.deleteConsultation(id);
      message.success('已删除该条咨询记录');
      fetchConsultations(cPage);
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '删除失败');
    }
  };

  const handleToggleMedActive = async (med: UserMedicationItem, active: boolean) => {
    try {
      await api.updateMedication(med.id, {
        drugId: med.drugId,
        drugName: med.drugName,
        dosage: med.dosage,
        frequency: med.frequency,
        startDate: med.startDate,
        notes: med.notes,
        active,
      });
      message.success(active ? '已启用联用安全核查' : '已标记为停用');
      fetchMedications();
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '更新失败');
    }
  };

  const handleSaveMed = async (values: Record<string, unknown>) => {
    setSavingMed(true);
    try {
      if (editingMed) {
        await api.updateMedication(editingMed.id, values);
        message.success('常用药已更新');
      } else {
        await api.createMedication(values);
        message.success('常用药登记成功，问答时将自动校验联用冲突');
      }
      setMedModalOpen(false);
      fetchMedications();
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSavingMed(false);
    }
  };

  const handleDeleteMed = async (id: number) => {
    try {
      await api.deleteMedication(id);
      message.success('已删除常用药登记');
      fetchMedications();
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '删除失败');
    }
  };

  const handleSaveFeedback = async (values: { rating: number; category: string; comment?: string }) => {
    setSavingFb(true);
    try {
      await api.submitFeedback(values);
      message.success('感谢您的反馈，药师将及时查阅回复');
      setFbModalOpen(false);
      fbForm.resetFields();
      fetchFeedbacks();
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '提交反馈失败');
    } finally {
      setSavingFb(false);
    }
  };

  return (
    <div className="clinical-card" style={{ padding: '16px 20px' }}>
      <Tabs
        items={[
          {
            key: 'history',
            label: (
              <span>
                <HistoryOutlined /> 我的咨询历史 ({cTotal})
              </span>
            ),
            children: (
              <div>
                <div style={{ marginBottom: 14, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                  <Input.Search
                    allowClear
                    style={{ width: 320 }}
                    placeholder="搜索提问或回答关键词..."
                    value={cKeyword}
                    onChange={(e) => setCKeyword(e.target.value)}
                    onSearch={() => fetchConsultations(1)}
                  />
                </div>
                <Table
                  rowKey="id"
                  loading={cLoading}
                  dataSource={consultations}
                  pagination={{
                    current: cPage,
                    pageSize: 8,
                    total: cTotal,
                    onChange: (p) => fetchConsultations(p),
                  }}
                  columns={[
                    {
                      title: '咨询问题',
                      dataIndex: 'question',
                      ellipsis: true,
                    },
                    {
                      title: '命中药品',
                      width: 200,
                      render: (_: unknown, r: ConsultationDetail) =>
                        r.matchedDrugs?.length ? (
                          <Space size={4} wrap>
                            {r.matchedDrugs.map((m) => (
                              <Tag key={m.drugId} color="cyan">
                                {m.genericName}
                              </Tag>
                            ))}
                          </Space>
                        ) : (
                          <Tag color="warning">未命中 / 超范围</Tag>
                        ),
                    },
                    {
                      title: '安全标记',
                      width: 150,
                      render: (_: unknown, r: ConsultationDetail) => (
                        <Space size={4}>
                          {r.outOfScope ? (
                            <Tag color="orange">超范围引导</Tag>
                          ) : (
                            <Tag color="success">循证解答</Tag>
                          )}
                          {r.personalInteractionAlerts?.length > 0 && (
                            <Tag color="red">联用警报</Tag>
                          )}
                        </Space>
                      ),
                    },
                    {
                      title: '咨询时间',
                      dataIndex: 'createdAt',
                      width: 175,
                      render: (v: string) => <span style={{ whiteSpace: 'nowrap' }}>{formatTime(v)}</span>,
                    },
                    {
                      title: '操作',
                      width: 130,
                      render: (_: unknown, r: ConsultationDetail) => (
                        <Space size={4}>
                          <Button size="small" icon={<EyeOutlined />} onClick={() => setDetailRecord(r)}>
                            详情
                          </Button>
                          <Popconfirm title="确认删除此记录？" onConfirm={() => handleDeleteConsultation(r.id)}>
                            <Button size="small" danger icon={<DeleteOutlined />} />
                          </Popconfirm>
                        </Space>
                      ),
                    },
                  ]}
                />
              </div>
            ),
          },
          {
            key: 'medications',
            label: (
              <span>
                <MedicineBoxOutlined /> 常用药登记 ({medications.length})
              </span>
            ),
            children: (
              <div>
                <Alert
                  type="info"
                  showIcon
                  style={{ marginBottom: 16 }}
                  message="在服常用药将自动联动到「安全用药问答」：当您咨询新药品时，系统会核查是否与已启用常用药存在重复用药或相互作用风险。"
                  action={
                    <Button
                      type="primary"
                      size="small"
                      icon={<PlusOutlined />}
                      onClick={() => {
                        setEditingMed(null);
                        medForm.resetFields();
                        medForm.setFieldsValue({ active: true });
                        setMedModalOpen(true);
                      }}
                    >
                      登记常用药
                    </Button>
                  }
                />

                {medications.length === 0 ? (
                  <Empty description="暂无常用药登记" />
                ) : (
                  <Row gutter={[14, 14]}>
                    {medications.map((med) => (
                      <Col xs={24} md={12} lg={8} key={med.id}>
                        <Card
                          size="small"
                          style={{
                            borderRadius: 10,
                            borderColor: med.active ? '#99f6e4' : '#e2e8f0',
                            background: med.active ? '#f0fdfa' : '#f8fafc',
                          }}
                          title={
                            <Space>
                              <span style={{ fontWeight: 700, color: '#0f172a' }}>{med.drugName}</span>
                              {med.active ? <Tag color="success">核查中</Tag> : <Tag>已停用</Tag>}
                            </Space>
                          }
                          extra={
                            <Switch
                              size="small"
                              checked={med.active}
                              onChange={(val) => handleToggleMedActive(med, val)}
                            />
                          }
                          actions={[
                            <Button
                              key="edit"
                              type="text"
                              size="small"
                              icon={<EditOutlined />}
                              onClick={() => {
                                setEditingMed(med);
                                medForm.setFieldsValue(med);
                                setMedModalOpen(true);
                              }}
                            >
                              编辑
                            </Button>,
                            <Popconfirm
                              key="del"
                              title="确认删除该常用药？"
                              onConfirm={() => handleDeleteMed(med.id)}
                            >
                              <Button type="text" size="small" danger icon={<DeleteOutlined />}>
                                删除
                              </Button>
                            </Popconfirm>,
                          ]}
                        >
                          <div style={{ fontSize: 13, lineHeight: 1.8, color: '#334155' }}>
                            <div>规格/剂量：{med.dosage || '—'}</div>
                            <div>服用频次：{med.frequency || '—'}</div>
                            <div>开始日期：{med.startDate || '—'}</div>
                            <div>备注：{med.notes || '—'}</div>
                          </div>
                        </Card>
                      </Col>
                    ))}
                  </Row>
                )}
              </div>
            ),
          },
          {
            key: 'feedbacks',
            label: (
              <span>
                <CommentOutlined /> 问题反馈 ({feedbacks.length})
              </span>
            ),
            children: (
              <div>
                <div style={{ marginBottom: 14, display: 'flex', justifyContent: 'space-between' }}>
                  <Typography.Text type="secondary">
                    如发现说明书缺失、问答描述不清或系统建议，欢迎随时提交反馈至药学部。
                  </Typography.Text>
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => {
                      fbForm.resetFields();
                      fbForm.setFieldsValue({ rating: -1, category: 'MISSING_DRUG' });
                      setFbModalOpen(true);
                    }}
                  >
                    提交新反馈
                  </Button>
                </div>

                <Table
                  rowKey="id"
                  dataSource={feedbacks}
                  scroll={{ x: 760 }}
                  pagination={{ pageSize: 8 }}
                  columns={[
                    {
                      title: '评价',
                      dataIndex: 'rating',
                      width: 90,
                      render: (v: number) =>
                        v > 0 ? <Tag color="success">有帮助</Tag> : <Tag color="orange">待改进</Tag>,
                    },
                    {
                      title: '分类',
                      dataIndex: 'category',
                      width: 120,
                      render: (v: string) => <Tag>{FEEDBACK_CATEGORY_MAP[v] || v}</Tag>,
                    },
                    { title: '反馈内容', dataIndex: 'comment' },
                    {
                      title: '处理状态',
                      dataIndex: 'status',
                      width: 100,
                      render: (s: string) => {
                        const meta = FEEDBACK_STATUS_MAP[s] || { label: s, color: 'default' };
                        return <Tag color={meta.color}>{meta.label}</Tag>;
                      },
                    },
                    { title: '药师回复', dataIndex: 'adminReply', render: (v: string) => v || '—' },
                    {
                      title: '时间',
                      dataIndex: 'createdAt',
                      width: 175,
                      render: (v: string) => <span style={{ whiteSpace: 'nowrap' }}>{formatTime(v)}</span>,
                    },
                  ]}
                />
              </div>
            ),
          },
        ]}
      />

      {/* 咨询历史详情抽屉 */}
      <Drawer
        width={680}
        open={!!detailRecord}
        onClose={() => setDetailRecord(null)}
        title="咨询问答详情追溯"
      >
        {detailRecord && (
          <Space direction="vertical" size={14} style={{ width: '100%' }}>
            <Card size="small" style={{ background: '#f0fdfa', borderColor: '#99f6e4' }}>
              <div style={{ fontWeight: 600, color: '#0f766e', marginBottom: 4 }}>咨询问题</div>
              <div style={{ fontSize: 15, fontWeight: 600 }}>{detailRecord.question}</div>
              <div style={{ fontSize: 12, color: '#64748b', marginTop: 6 }}>
                时间：{formatTime(detailRecord.createdAt)} · 检索模式：{detailRecord.searchMode} · 耗时：
                {detailRecord.latencyMs}ms
              </div>
            </Card>

            {detailRecord.personalInteractionAlerts?.length > 0 && (
              <div className="alert-personal-box">
                <div style={{ fontWeight: 700, color: '#be123c', marginBottom: 4 }}>
                  个人常用药联用风险提醒
                </div>
                {detailRecord.personalInteractionAlerts.map((a, idx) => (
                  <div key={idx} style={{ fontSize: 13 }}>
                    <strong>{a.title}：</strong>
                    {a.content}
                  </div>
                ))}
              </div>
            )}

            <Card size="small" title="系统循证回答">
              <MarkdownText content={detailRecord.answer} />
            </Card>

            {detailRecord.contraindicationAlerts?.length > 0 && (
              <div className="alert-danger-box">
                <div style={{ fontWeight: 700, color: '#be123c', marginBottom: 4 }}>禁忌提示</div>
                {detailRecord.contraindicationAlerts.map((a, idx) => (
                  <div key={idx} style={{ fontSize: 13 }}>
                    <strong>[{a.drugName}]</strong> {a.content}
                  </div>
                ))}
              </div>
            )}

            {detailRecord.interactionAlerts?.length > 0 && (
              <div className="alert-warning-box">
                <div style={{ fontWeight: 700, color: '#b45309', marginBottom: 4 }}>药物相互作用提示</div>
                {detailRecord.interactionAlerts.map((a, idx) => (
                  <div key={idx} style={{ fontSize: 13 }}>
                    <strong>[{a.drugName}]</strong> {a.content}
                  </div>
                ))}
              </div>
            )}
          </Space>
        )}
      </Drawer>

      {/* 常用药登记 Modal */}
      <Modal
        open={medModalOpen}
        title={editingMed ? '编辑常用药' : '登记个人常用药'}
        onCancel={() => setMedModalOpen(false)}
        onOk={() => medForm.submit()}
        confirmLoading={savingMed}
      >
        <Form form={medForm} layout="vertical" onFinish={handleSaveMed}>
          <Form.Item label="快速关联医院知识库药品（可选）" name="drugId">
            <Select
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="选择后自动填入药名"
              options={drugs.map((d) => ({
                value: d.id,
                label: `${d.genericName}${d.brandName ? ` (${d.brandName})` : ''}`,
              }))}
              onChange={(val) => {
                const found = drugs.find((d) => d.id === val);
                if (found) {
                  medForm.setFieldValue('drugName', found.genericName);
                }
              }}
            />
          </Form.Item>
          <Form.Item
            name="drugName"
            label="药品名称"
            rules={[{ required: true, message: '请输入或选择药品名称' }]}
          >
            <Input placeholder="如 阿司匹林肠溶片" />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="dosage" label="每次剂量/规格">
                <Input placeholder="如 100mg" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="frequency" label="服用频次">
                <Input placeholder="如 每日1次（早餐前）" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="startDate" label="开始服用日期">
                <Input placeholder="如 2026-01-10" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="active" label="参与问答冲突核查" valuePropName="checked">
                <Switch />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item name="notes" label="用药备注">
            <Input.TextArea rows={2} placeholder="如 长期高血压维持治疗" />
          </Form.Item>
        </Form>
      </Modal>

      {/* 提交反馈 Modal */}
      <Modal
        open={fbModalOpen}
        title="提交用药咨询系统反馈"
        onCancel={() => setFbModalOpen(false)}
        onOk={() => fbForm.submit()}
        confirmLoading={savingFb}
      >
        <Form form={fbForm} layout="vertical" onFinish={handleSaveFeedback}>
          <Form.Item name="rating" label="整体满意度" rules={[{ required: true }]}>
            <Radio.Group>
              <Radio value={1}>满意</Radio>
              <Radio value={-1}>需补充/待改进</Radio>
            </Radio.Group>
          </Form.Item>
          <Form.Item name="category" label="问题类型" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'MISSING_DRUG', label: '希望补充新药品说明书' },
                { value: 'INCOMPLETE', label: '解答不够完整' },
                { value: 'INCORRECT_INSERT', label: '说明书内容需核校' },
                { value: 'ACCURATE', label: '功能好用/体验肯定' },
                { value: 'OTHER', label: '其他建议' },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="comment"
            label="具体内容"
            rules={[{ required: true, message: '请填写反馈内容' }]}
          >
            <Input.TextArea rows={3} placeholder="如：希望补充左氧氟沙星片说明书..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
