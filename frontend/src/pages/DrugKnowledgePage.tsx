import React, { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Col,
  Drawer,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import { notify as message } from '../utils/format';
import {
  AppstoreOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
  ReloadOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { DrugDetailDrawer } from '../components/DrugDetailDrawer';
import { useAuth } from '../context/AuthContext';
import type { CategoryItem, DrugItem } from '../types';

export const DrugKnowledgePage: React.FC = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [drugs, setDrugs] = useState<DrugItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [keyword, setKeyword] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | undefined>(undefined);
  const [selectedRxType, setSelectedRxType] = useState<string | undefined>(undefined);
  const [selectedStatus, setSelectedStatus] = useState<string | undefined>(undefined);

  const [detailDrugId, setDetailDrugId] = useState<number | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const [drugModalOpen, setDrugModalOpen] = useState(false);
  const [editingDrug, setEditingDrug] = useState<DrugItem | null>(null);
  const [drugForm] = Form.useForm();
  const [savingDrug, setSavingDrug] = useState(false);

  const [catDrawerOpen, setCatDrawerOpen] = useState(false);
  const [catForm] = Form.useForm();
  const [editingCat, setEditingCat] = useState<CategoryItem | null>(null);
  const [syncing, setSyncing] = useState(false);

  const fetchCategories = useCallback(async () => {
    try {
      const list = await api.listCategories();
      setCategories(list);
    } catch {
      // ignore
    }
  }, []);

  const fetchDrugs = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      try {
        const res = await api.listDrugs({
          keyword: keyword || undefined,
          categoryId: selectedCategoryId,
          rxType: selectedRxType,
          status: selectedStatus,
          page: targetPage,
          size: 10,
        });
        setDrugs(res.items);
        setTotal(res.total);
        setPage(res.page);
      } catch (err: unknown) {
        message.error(err instanceof Error ? err.message : '查询药品失败');
      } finally {
        setLoading(false);
      }
    },
    [keyword, page, selectedCategoryId, selectedRxType, selectedStatus]
  );

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  useEffect(() => {
    fetchDrugs(1);
  }, [selectedCategoryId, selectedRxType, selectedStatus]);

  useEffect(() => {
    const createName = searchParams.get('createName');
    if (createName && isAdmin && categories.length > 0) {
      setEditingDrug(null);
      drugForm.resetFields();
      drugForm.setFieldsValue({
        genericName: createName,
        categoryId: categories[0].id,
        rxType: 'RX',
        status: 'ACTIVE',
      });
      setDrugModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, isAdmin, categories, drugForm, setSearchParams]);

  const openCreateModal = () => {
    setEditingDrug(null);
    drugForm.resetFields();
    drugForm.setFieldsValue({
      categoryId: categories[0]?.id,
      rxType: 'RX',
      status: 'ACTIVE',
    });
    setDrugModalOpen(true);
  };

  const openEditModal = (record: DrugItem) => {
    setEditingDrug(record);
    drugForm.setFieldsValue({
      ...record,
      changeSummary: '',
    });
    setDrugModalOpen(true);
  };

  const handleSaveDrug = async (values: Record<string, unknown>) => {
    setSavingDrug(true);
    try {
      if (editingDrug) {
        await api.updateDrug(editingDrug.id, values);
        message.success('说明书已更新并生成新版本，RAG 向量索引已自动同步');
      } else {
        await api.createDrug(values);
        message.success('药品说明书已录入并加入 RAG 向量知识库');
      }
      setDrugModalOpen(false);
      fetchDrugs(page);
      fetchCategories();
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '保存失败');
    } finally {
      setSavingDrug(false);
    }
  };

  const handleDeleteDrug = async (id: number) => {
    try {
      await api.deleteDrug(id);
      message.success('已删除药品说明书及对应向量切片');
      fetchDrugs(page);
      fetchCategories();
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '删除失败');
    }
  };

  const handleSyncIndex = async () => {
    setSyncing(true);
    try {
      const stats = await api.syncIndex();
      message.success(`重建成功：已索引 ${stats.drugCount} 种药品，共 ${stats.chunkCount} 个切片`);
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '重建索引失败');
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveCategory = async (values: { name: string; description?: string; sortOrder?: number }) => {
    try {
      if (editingCat) {
        await api.updateCategory(editingCat.id, values);
        message.success('分类已更新');
      } else {
        await api.createCategory(values);
        message.success('分类已新增');
      }
      setEditingCat(null);
      catForm.resetFields();
      fetchCategories();
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '保存分类失败');
    }
  };

  const handleDeleteCategory = async (id: number) => {
    try {
      await api.deleteCategory(id);
      message.success('分类已删除');
      fetchCategories();
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '删除分类失败');
    }
  };

  const columns = [
    {
      title: '药品名称 / 规格',
      dataIndex: 'genericName',
      width: 240,
      render: (_: unknown, record: DrugItem) => (
        <div>
          <Button
            type="link"
            style={{ padding: 0, height: 'auto', fontWeight: 600, fontSize: 14 }}
            onClick={() => {
              setDetailDrugId(record.id);
              setDetailOpen(true);
            }}
          >
            {record.genericName}
          </Button>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
            {record.brandName ? `商品名：${record.brandName} · ` : ''}
            {record.specification || record.dosageForm || '标准制剂'}
          </div>
        </div>
      ),
    },
    {
      title: '分类',
      dataIndex: 'categoryName',
      width: 140,
      render: (val: string) => <Tag color="cyan">{val}</Tag>,
    },
    {
      title: '处方类型',
      dataIndex: 'rxType',
      width: 115,
      render: (val: string) => {
        if (val === 'RX') return <Tag color="red">处方药 Rx</Tag>;
        if (val === 'OTC_A') return <Tag color="orange">甲类 OTC</Tag>;
        return <Tag color="green">乙类 OTC</Tag>;
      },
    },
    {
      title: '适应症概要',
      dataIndex: 'indications',
      ellipsis: true,
    },
    {
      title: '版本 / 状态',
      width: 130,
      render: (_: unknown, record: DrugItem) => (
        <Space size={4}>
          <Tag color="geekblue">v{record.currentVersion}</Tag>
          <Tag color={record.status === 'ACTIVE' ? 'success' : 'default'}>
            {record.status === 'ACTIVE' ? '在用' : record.status === 'DRAFT' ? '草稿' : '归档'}
          </Tag>
        </Space>
      ),
    },
    {
      title: '操作',
      width: isAdmin ? 235 : 130,
      fixed: 'right' as const,
      render: (_: unknown, record: DrugItem) => (
        <Space size={4}>
          <Button
            size="small"
            icon={<EyeOutlined />}
            onClick={() => {
              setDetailDrugId(record.id);
              setDetailOpen(true);
            }}
          >
            说明书
          </Button>
          {isAdmin && (
            <>
              <Button size="small" icon={<EditOutlined />} onClick={() => openEditModal(record)}>
                编辑
              </Button>
              <Popconfirm
                title="确认删除该药品说明书？"
                description="删除后将同时清理历史版本与 RAG 检索索引。"
                onConfirm={() => handleDeleteDrug(record.id)}
              >
                <Button size="small" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            </>
          )}
        </Space>
      ),
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 顶部筛选与工具栏 */}
      <div className="clinical-card" style={{ padding: '16px 20px' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            marginBottom: 14,
          }}
        >
          <Space wrap size={10}>
            <Input.Search
              allowClear
              style={{ width: 260 }}
              placeholder="搜索通用名、商品名、适应症或文号..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onSearch={() => fetchDrugs(1)}
            />
            <Select
              allowClear
              style={{ width: 135 }}
              placeholder="处方分类"
              value={selectedRxType}
              onChange={setSelectedRxType}
              options={[
                { value: 'RX', label: '处方药 Rx' },
                { value: 'OTC_A', label: '甲类 OTC' },
                { value: 'OTC_B', label: '乙类 OTC' },
              ]}
            />
            {isAdmin && (
              <Select
                allowClear
                style={{ width: 120 }}
                placeholder="状态"
                value={selectedStatus}
                onChange={setSelectedStatus}
                options={[
                  { value: 'ACTIVE', label: '在用' },
                  { value: 'DRAFT', label: '草稿' },
                  { value: 'ARCHIVED', label: '归档' },
                ]}
              />
            )}
            <Button icon={<ReloadOutlined />} onClick={() => fetchDrugs(page)}>
              刷新
            </Button>
          </Space>

          {isAdmin && (
            <Space wrap>
              <Button icon={<AppstoreOutlined />} onClick={() => setCatDrawerOpen(true)}>
                分类管理
              </Button>
              <Button icon={<SyncOutlined spin={syncing} />} loading={syncing} onClick={handleSyncIndex}>
                重建向量索引
              </Button>
              <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
                新增药品说明书
              </Button>
            </Space>
          )}
        </div>

        <Space wrap size={[8, 8]}>
          <Tag.CheckableTag
            checked={selectedCategoryId === undefined}
            onChange={() => setSelectedCategoryId(undefined)}
          >
            全部分类
          </Tag.CheckableTag>
          {categories.map((cat) => (
            <Tag.CheckableTag
              key={cat.id}
              checked={selectedCategoryId === cat.id}
              onChange={(checked) => setSelectedCategoryId(checked ? cat.id : undefined)}
            >
              {cat.name} ({cat.drugCount})
            </Tag.CheckableTag>
          ))}
        </Space>
      </div>

      {/* 药品列表 */}
      <div className="clinical-card" style={{ padding: '12px 16px' }}>
        <Table
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={drugs}
          scroll={{ x: 900 }}
          pagination={{
            current: page,
            pageSize: 10,
            total,
            onChange: (p) => fetchDrugs(p),
            showTotal: (t) => `共 ${t} 种药品说明书`,
          }}
        />
      </div>

      <DrugDetailDrawer
        drugId={detailDrugId}
        open={detailOpen}
        isAdmin={isAdmin}
        onClose={() => setDetailOpen(false)}
        onDrugUpdated={() => fetchDrugs(page)}
        onAskDrug={(d) => navigate(`/qa?drugId=${d.id}&drugName=${encodeURIComponent(d.genericName)}`)}
      />

      {/* 新建 / 编辑结构化说明书 Modal */}
      <Modal
        width={820}
        open={drugModalOpen}
        onCancel={() => setDrugModalOpen(false)}
        onOk={() => drugForm.submit()}
        confirmLoading={savingDrug}
        title={editingDrug ? `编辑说明书：${editingDrug.genericName}` : '结构化录入药品说明书'}
        okText={editingDrug ? '保存并升级版本' : '保存并建索引'}
      >
        <Form form={drugForm} layout="vertical" onFinish={handleSaveDrug}>
          <Row gutter={14}>
            <Col span={8}>
              <Form.Item
                name="genericName"
                label="药品通用名"
                rules={[{ required: true, message: '请输入通用名称' }]}
              >
                <Input placeholder="如 布洛芬缓释胶囊" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="brandName" label="商品名称">
                <Input placeholder="如 芬必得" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="categoryId"
                label="所属分类"
                rules={[{ required: true, message: '请选择分类' }]}
              >
                <Select
                  options={categories.map((c) => ({ value: c.id, label: c.name }))}
                />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="rxType" label="处方属性" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'RX', label: '处方药 Rx' },
                    { value: 'OTC_A', label: '甲类 OTC' },
                    { value: 'OTC_B', label: '乙类 OTC' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="dosageForm" label="剂型">
                <Input placeholder="如 肠溶片" />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="specification" label="规格">
                <Input placeholder="如 0.3g*20粒" />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="status" label="发布状态" rules={[{ required: true }]}>
                <Select
                  options={[
                    { value: 'ACTIVE', label: '在用（参与RAG）' },
                    { value: 'DRAFT', label: '草稿' },
                    { value: 'ARCHIVED', label: '归档' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="approvalNo" label="批准文号">
                <Input placeholder="如 国药准字H10900089" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="manufacturer" label="生产企业">
                <Input placeholder="如 中美天津史克制药有限公司" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="aliases" label="别名与关联症状词（逗号分隔，提升检索召回）">
                <Input placeholder="如 布洛芬,退烧药,止痛药,头痛,牙痛" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item
                name="indications"
                label="【适应症】"
                rules={[{ required: true, message: '请输入适应症' }]}
              >
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item
                name="dosageUsage"
                label="【用法用量】"
                rules={[{ required: true, message: '请输入用法用量' }]}
              >
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item
                name="contraindications"
                label="【禁忌】（RAG 回答时将强制展示此项）"
                rules={[{ required: true, message: '请输入禁忌' }]}
              >
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="adverseReactions"
                label="【不良反应】"
                rules={[{ required: true, message: '请输入不良反应' }]}
              >
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="precautions"
                label="【注意事项】"
                rules={[{ required: true, message: '请输入注意事项' }]}
              >
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
            <Col span={16}>
              <Form.Item name="interactions" label="【药物相互作用】">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="storage" label="【贮藏】">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="changeSummary" label="本次修订说明（记录于版本历史）">
                <Input placeholder="例如：根据2026版药典核对修订妊娠禁忌与联用警示" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      {/* 分类管理抽屉 */}
      <Drawer
        width={520}
        title="药品分类管理"
        open={catDrawerOpen}
        onClose={() => {
          setCatDrawerOpen(false);
          setEditingCat(null);
          catForm.resetFields();
        }}
      >
        <Form
          form={catForm}
          layout="vertical"
          onFinish={handleSaveCategory}
          style={{
            background: '#f8fafc',
            padding: 14,
            borderRadius: 10,
            border: '1px solid #e2e8f0',
            marginBottom: 16,
          }}
        >
          <Typography.Text strong style={{ display: 'block', marginBottom: 10 }}>
            {editingCat ? `编辑分类：${editingCat.name}` : '新增药品分类'}
          </Typography.Text>
          <Row gutter={10}>
            <Col span={14}>
              <Form.Item name="name" label="分类名称" rules={[{ required: true }]}>
                <Input placeholder="如 心血管系统用药" />
              </Form.Item>
            </Col>
            <Col span={10}>
              <Form.Item name="sortOrder" label="排序权重" initialValue={0}>
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="description" label="分类描述">
                <Input placeholder="简述该分类适用药物范围" />
              </Form.Item>
            </Col>
          </Row>
          <Space>
            <Button type="primary" htmlType="submit">
              {editingCat ? '保存修改' : '添加分类'}
            </Button>
            {editingCat && (
              <Button
                onClick={() => {
                  setEditingCat(null);
                  catForm.resetFields();
                }}
              >
                取消编辑
              </Button>
            )}
          </Space>
        </Form>

        <Table
          size="small"
          rowKey="id"
          pagination={false}
          dataSource={categories}
          columns={[
            { title: '名称', dataIndex: 'name' },
            { title: '药品数', dataIndex: 'drugCount', width: 70 },
            {
              title: '操作',
              width: 110,
              render: (_: unknown, c: CategoryItem) => (
                <Space size={4}>
                  <Button
                    size="small"
                    type="link"
                    onClick={() => {
                      setEditingCat(c);
                      catForm.setFieldsValue(c);
                    }}
                  >
                    编辑
                  </Button>
                  <Popconfirm title="确认删除该分类？" onConfirm={() => handleDeleteCategory(c.id)}>
                    <Button size="small" type="link" danger>
                      删除
                    </Button>
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </Drawer>
    </div>
  );
};
