import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Descriptions,
  Drawer,
  Empty,
  Popconfirm,
  Select,
  Space,
  Spin,
  Tabs,
  Tag,
  Timeline,
  Typography,
} from 'antd';
import { formatTime, notify as message } from '../utils/format';
import {
  BlockOutlined,
  CheckCircleOutlined,
  FileTextOutlined,
  HistoryOutlined,
  RollbackOutlined,
  SafetyOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { api } from '../api/client';
import type { CitationItem, DrugItem, DrugVersionItem } from '../types';

interface Props {
  drugId: number | null;
  open: boolean;
  isAdmin?: boolean;
  onClose: () => void;
  onDrugUpdated?: () => void;
  onAskDrug?: (drug: DrugItem) => void;
}

const RX_LABEL: Record<string, { text: string; color: string }> = {
  RX: { text: '处方药 Rx', color: 'red' },
  OTC_A: { text: '甲类非处方药 OTC', color: 'orange' },
  OTC_B: { text: '乙类非处方药 OTC', color: 'green' },
};

const COMPARE_FIELDS: Array<{ key: string; label: string }> = [
  { key: 'genericName', label: '通用名称' },
  { key: 'brandName', label: '商品名称' },
  { key: 'specification', label: '规格' },
  { key: 'indications', label: '适应症' },
  { key: 'dosageUsage', label: '用法用量' },
  { key: 'contraindications', label: '禁忌' },
  { key: 'adverseReactions', label: '不良反应' },
  { key: 'precautions', label: '注意事项' },
  { key: 'interactions', label: '药物相互作用' },
  { key: 'storage', label: '贮藏' },
];

export const DrugDetailDrawer: React.FC<Props> = ({
  drugId,
  open,
  isAdmin,
  onClose,
  onDrugUpdated,
  onAskDrug,
}) => {
  const [loading, setLoading] = useState(false);
  const [drug, setDrug] = useState<DrugItem | null>(null);
  const [versions, setVersions] = useState<DrugVersionItem[]>([]);
  const [chunks, setChunks] = useState<CitationItem[]>([]);
  const [compareVersionId, setCompareVersionId] = useState<number | null>(null);
  const [rollingBack, setRollingBack] = useState(false);

  const loadAll = async (id: number) => {
    setLoading(true);
    try {
      const [detail, verList, chunkList] = await Promise.all([
        api.getDrug(id),
        api.listDrugVersions(id),
        api.getDrugChunks(id),
      ]);
      setDrug(detail);
      setVersions(verList);
      setChunks(chunkList);
      if (verList.length > 1) {
        setCompareVersionId(verList[1].id);
      } else if (verList.length === 1) {
        setCompareVersionId(verList[0].id);
      } else {
        setCompareVersionId(null);
      }
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '加载说明书失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open && drugId) {
      loadAll(drugId);
    }
  }, [open, drugId]);

  const handleRollback = async (versionId: number) => {
    if (!drug) return;
    setRollingBack(true);
    try {
      await api.rollbackDrugVersion(drug.id, versionId);
      message.success('已成功回滚至所选历史版本，并同步更新向量索引');
      await loadAll(drug.id);
      onDrugUpdated?.();
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '回滚失败');
    } finally {
      setRollingBack(false);
    }
  };

  const renderDiffBox = () => {
    if (!drug || !compareVersionId) return null;
    const target = versions.find((v) => v.id === compareVersionId);
    if (!target) return null;
    let snap: Record<string, unknown> = {};
    try {
      snap = JSON.parse(target.snapshotJson) as Record<string, unknown>;
    } catch {
      return null;
    }

    const diffs = COMPARE_FIELDS.filter((f) => {
      const cur = String((drug as unknown as Record<string, unknown>)[f.key] ?? '');
      const old = String(snap[f.key] ?? '');
      return cur !== old;
    });

    return (
      <div
        style={{
          marginTop: 16,
          padding: 14,
          background: '#f8fafc',
          borderRadius: 10,
          border: '1px solid #e2e8f0',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <span style={{ fontWeight: 600, color: '#0f172a' }}>
            <SwapOutlined style={{ marginRight: 6, color: '#0f766e' }} />
            版本差异对照（当前 v{drug.currentVersion} vs 历史 v{target.versionNo}）
          </span>
          <Select
            size="small"
            style={{ width: 200 }}
            value={compareVersionId}
            onChange={(val) => setCompareVersionId(val)}
            options={versions.map((v) => ({
              value: v.id,
              label: `v${v.versionNo} · ${v.changeSummary.slice(0, 14)}`,
            }))}
          />
        </div>
        {diffs.length === 0 ? (
          <Alert
            type="success"
            showIcon
            icon={<CheckCircleOutlined />}
            message={`当前版本 v${drug.currentVersion} 与历史版本 v${target.versionNo} 核心内容一致`}
          />
        ) : (
          <Space direction="vertical" style={{ width: '100%' }} size={10}>
            {diffs.map((f) => {
              const cur = String((drug as unknown as Record<string, unknown>)[f.key] ?? '');
              const old = String(snap[f.key] ?? '');
              return (
                <div
                  key={f.key}
                  style={{
                    background: '#fff',
                    borderRadius: 8,
                    padding: 10,
                    border: '1px solid #cbd5e1',
                  }}
                >
                  <div style={{ fontWeight: 600, marginBottom: 6, color: '#0f766e' }}>{f.label}</div>
                  <div style={{ fontSize: 12, color: '#be123c', background: '#fff1f2', padding: 6, borderRadius: 6, marginBottom: 4 }}>
                    <strong>历史 v{target.versionNo}：</strong>
                    {old || '（空）'}
                  </div>
                  <div style={{ fontSize: 12, color: '#0f766e', background: '#f0fdfa', padding: 6, borderRadius: 6 }}>
                    <strong>当前 v{drug.currentVersion}：</strong>
                    {cur || '（空）'}
                  </div>
                </div>
              );
            })}
          </Space>
        )}
      </div>
    );
  };

  const rxMeta = drug ? RX_LABEL[drug.rxType] || { text: drug.rxType, color: 'blue' } : null;

  return (
    <Drawer
      width={760}
      open={open}
      onClose={onClose}
      title={
        drug ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 700, fontSize: 17 }}>{drug.genericName}</span>
            {drug.brandName && <Tag color="cyan">{drug.brandName}</Tag>}
            {rxMeta && <Tag color={rxMeta.color}>{rxMeta.text}</Tag>}
            <Tag color="geekblue">版本 v{drug.currentVersion}</Tag>
          </div>
        ) : (
          '药品说明书详情'
        )
      }
      extra={
        drug &&
        onAskDrug && (
          <Button
            type="primary"
            onClick={() => {
              onAskDrug(drug);
              onClose();
            }}
          >
            针对此药提问
          </Button>
        )
      }
    >
      <Spin spinning={loading}>
        {!drug ? (
          <Empty description="暂无说明书内容" />
        ) : (
          <Tabs
            items={[
              {
                key: 'insert',
                label: (
                  <span>
                    <FileTextOutlined /> 结构化电子说明书
                  </span>
                ),
                children: (
                  <div className="insert-sheet">
                    <Descriptions bordered size="small" column={2} style={{ marginBottom: 18 }}>
                      <Descriptions.Item label="通用名称">{drug.genericName}</Descriptions.Item>
                      <Descriptions.Item label="商品名称">{drug.brandName || '—'}</Descriptions.Item>
                      <Descriptions.Item label="药品分类">{drug.categoryName}</Descriptions.Item>
                      <Descriptions.Item label="批准文号">{drug.approvalNo || '—'}</Descriptions.Item>
                      <Descriptions.Item label="剂型">{drug.dosageForm || '—'}</Descriptions.Item>
                      <Descriptions.Item label="规格">{drug.specification || '—'}</Descriptions.Item>
                      <Descriptions.Item label="生产企业" span={2}>
                        {drug.manufacturer || '—'}
                      </Descriptions.Item>
                      <Descriptions.Item label="别名与关联词" span={2}>
                        {drug.aliases ? (
                          <Space size={[4, 4]} wrap>
                            {drug.aliases.split(/[,，、]+/).map((a) => (
                              <Tag key={a}>{a.trim()}</Tag>
                            ))}
                          </Space>
                        ) : (
                          '—'
                        )}
                      </Descriptions.Item>
                    </Descriptions>

                    <Space direction="vertical" size={14} style={{ width: '100%' }}>
                      <div>
                        <div className="insert-section-title">【适应症】</div>
                        <Typography.Paragraph style={{ margin: 0 }}>{drug.indications}</Typography.Paragraph>
                      </div>
                      <div>
                        <div className="insert-section-title">【用法用量】</div>
                        <Typography.Paragraph style={{ margin: 0 }}>{drug.dosageUsage}</Typography.Paragraph>
                      </div>
                      <div className="alert-danger-box">
                        <div className="insert-section-title" style={{ color: '#be123c' }}>
                          <SafetyOutlined /> 【禁忌】（强制临床警示项）
                        </div>
                        <Typography.Paragraph style={{ margin: 0, color: '#881337' }}>
                          {drug.contraindications}
                        </Typography.Paragraph>
                      </div>
                      <div>
                        <div className="insert-section-title">【不良反应】</div>
                        <Typography.Paragraph style={{ margin: 0 }}>{drug.adverseReactions}</Typography.Paragraph>
                      </div>
                      <div>
                        <div className="insert-section-title">【注意事项】</div>
                        <Typography.Paragraph style={{ margin: 0 }}>{drug.precautions}</Typography.Paragraph>
                      </div>
                      <div className="alert-warning-box">
                        <div className="insert-section-title" style={{ color: '#b45309' }}>
                          【药物相互作用】
                        </div>
                        <Typography.Paragraph style={{ margin: 0, color: '#78350f' }}>
                          {drug.interactions || '尚不明确，联用前请咨询药师。'}
                        </Typography.Paragraph>
                      </div>
                      <div>
                        <div className="insert-section-title">【贮藏】</div>
                        <Typography.Paragraph style={{ margin: 0 }}>{drug.storage || '密封保存。'}</Typography.Paragraph>
                      </div>
                    </Space>
                  </div>
                ),
              },
              {
                key: 'versions',
                label: (
                  <span>
                    <HistoryOutlined /> 更新版本记录 ({versions.length})
                  </span>
                ),
                children: (
                  <div>
                    <Timeline
                      items={versions.map((v, idx) => ({
                        color: idx === 0 ? 'green' : 'gray',
                        children: (
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'flex-start',
                              gap: 12,
                              background: '#fff',
                              border: '1px solid #e2e8f0',
                              borderRadius: 8,
                              padding: '10px 12px',
                            }}
                          >
                            <div>
                              <Space>
                                <Tag color={idx === 0 ? 'teal' : 'default'}>v{v.versionNo}</Tag>
                                <span style={{ fontWeight: 600 }}>{v.changeSummary}</span>
                                {idx === 0 && <Tag color="success">当前生效</Tag>}
                              </Space>
                              <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                                维护人：{v.operator || '系统'} · 时间：{formatTime(v.createdAt)}
                              </div>
                            </div>
                            {isAdmin && idx > 0 && (
                              <Popconfirm
                                title={`确认回滚至 v${v.versionNo} 吗？`}
                                description="回滚将生成一条新的修订版本号，并自动更新 RAG 向量知识库。"
                                onConfirm={() => handleRollback(v.id)}
                              >
                                <Button
                                  size="small"
                                  icon={<RollbackOutlined />}
                                  loading={rollingBack}
                                >
                                  回滚到此版
                                </Button>
                              </Popconfirm>
                            )}
                          </div>
                        ),
                      }))}
                    />
                    {renderDiffBox()}
                  </div>
                ),
              },
              {
                key: 'chunks',
                label: (
                  <span>
                    <BlockOutlined /> RAG 切片索引 ({chunks.length})
                  </span>
                ),
                children: chunks.length === 0 ? (
                  <Empty description="暂无向量切片记录（仅 ACTIVE 在用状态药品参与 RAG 检索）" />
                ) : (
                  <Space direction="vertical" style={{ width: '100%' }} size={10}>
                    <Alert
                      type="info"
                      showIcon
                      message="以下为 FastAPI 轻量 RAG 引擎实际切分并加入 TF-IDF 混合向量库的说明书语义片段："
                    />
                    {chunks.map((c) => (
                      <div
                        key={c.chunkId}
                        style={{
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: 8,
                          padding: '10px 14px',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <Space>
                            <Tag color="cyan">{c.sectionLabel}</Tag>
                            <span style={{ fontSize: 12, color: '#64748b' }}>ID: {c.chunkId}</span>
                          </Space>
                          <Tag>v{c.versionNo}</Tag>
                        </div>
                        <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.6 }}>{c.content}</div>
                      </div>
                    ))}
                  </Space>
                ),
              },
            ]}
          />
        )}
      </Spin>
    </Drawer>
  );
};
