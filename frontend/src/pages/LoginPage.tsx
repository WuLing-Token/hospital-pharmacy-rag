import React, { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  Space,
  Tabs,
  Tag,
  Typography,
} from 'antd';
import { notify as message } from '../utils/format';
import {
  CheckCircleOutlined,
  ExperimentOutlined,
  LockOutlined,
  MedicineBoxOutlined,
  SafetyCertificateOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export const LoginPage: React.FC = () => {
  const { setSession } = useAuth();
  const navigate = useNavigate();
  const [loginForm] = Form.useForm();
  const [regForm] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('login');

  const handleLogin = async (values: { username: string; password: string }) => {
    setLoading(true);
    try {
      const res = await api.login(values.username, values.password);
      setSession(res.token, res.user);
      message.success(`欢迎回来，${res.user.displayName}`);
      navigate('/qa', { replace: true });
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '登录失败');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (values: {
    username: string;
    password: string;
    displayName: string;
    phone?: string;
  }) => {
    setLoading(true);
    try {
      const res = await api.register(values);
      setSession(res.token, res.user);
      message.success('注册成功，已自动登录');
      navigate('/qa', { replace: true });
    } catch (err: unknown) {
      message.error(err instanceof Error ? err.message : '注册失败');
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (username: string, password: string, autoSubmit = false) => {
    setActiveTab('login');
    loginForm.setFieldsValue({ username, password });
    if (autoSubmit) {
      handleLogin({ username, password });
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        background: 'linear-gradient(135deg, #f0fdfa 0%, #e0f2fe 50%, #f8fafc 100%)',
        padding: 24,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        className="clinical-card"
        style={{
          maxWidth: 1020,
          width: '100%',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          overflow: 'hidden',
          boxShadow: '0 20px 50px rgba(15, 118, 110, 0.12)',
        }}
      >
        <div
          style={{
            background: 'linear-gradient(155deg, #0f766e 0%, #115e59 55%, #0f172a 100%)',
            color: '#fff',
            padding: '44px 38px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          <div>
            <Space align="center" size={12} style={{ marginBottom: 24 }}>
              <div
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 12,
                  background: 'rgba(255,255,255,0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 24,
                }}
              >
                <MedicineBoxOutlined />
              </div>
              <div>
                <div style={{ fontSize: 19, fontWeight: 700, letterSpacing: 0.4 }}>
                  医院药房用药咨询知识库系统
                </div>
                <div style={{ fontSize: 12, color: '#99f6e4' }}>
                  Lightweight RAG · Evidence-Based Pharmacy Assistant
                </div>
              </div>
            </Space>

            <Typography.Title level={3} style={{ color: '#ffffff', marginTop: 8, marginBottom: 14 }}>
              严格基于药品说明书的临床安全用药问答平台
            </Typography.Title>
            <Typography.Paragraph style={{ color: '#ccfbf1', lineHeight: 1.75, fontSize: 14 }}>
              融合医院结构化药品说明书库、混合向量检索（RAG）与临床安全红线校验，确保每一句用药解答都有据可查。
            </Typography.Paragraph>

            <Space direction="vertical" size={12} style={{ marginTop: 22, width: '100%' }}>
              {[
                '说明书切片 + 词/字符混合向量检索，附原文出处章节',
                '禁忌症与药物相互作用强制提示，联合在服常用药交叉预警',
                '高危症状与未收录药品自动触发就医引导，并纳入缺失补录池',
                '支持说明书多版本追踪、字段级对比与一键回滚',
              ].map((item) => (
                <div key={item} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13.5 }}>
                  <CheckCircleOutlined style={{ color: '#5eead4', fontSize: 16 }} />
                  <span>{item}</span>
                </div>
              ))}
            </Space>
          </div>

          <div
            style={{
              marginTop: 32,
              padding: '12px 14px',
              borderRadius: 10,
              background: 'rgba(255,255,255,0.1)',
              fontSize: 12,
              color: '#e2e8f0',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <SafetyCertificateOutlined style={{ color: '#fde68a', fontSize: 16 }} />
            <span>本系统严禁超说明书编造内容，不替代执业医师诊断与药师处方审核。</span>
          </div>
        </div>

        <div style={{ padding: '40px 36px', background: '#ffffff' }}>
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            items={[
              {
                key: 'login',
                label: '账号登录',
                children: (
                  <>
                    <Form
                      form={loginForm}
                      layout="vertical"
                      onFinish={handleLogin}
                      initialValues={{ username: 'user', password: 'user123' }}
                      size="large"
                    >
                      <Form.Item
                        name="username"
                        label="用户名"
                        rules={[{ required: true, message: '请输入用户名' }]}
                      >
                        <Input prefix={<UserOutlined />} placeholder="请输入用户名" />
                      </Form.Item>
                      <Form.Item
                        name="password"
                        label="密码"
                        rules={[{ required: true, message: '请输入密码' }]}
                      >
                        <Input.Password prefix={<LockOutlined />} placeholder="请输入密码" />
                      </Form.Item>
                      <Button type="primary" htmlType="submit" block loading={loading}>
                        登录系统
                      </Button>
                    </Form>

                    <Card
                      size="small"
                      style={{ marginTop: 22, background: '#f8fafc', borderColor: '#e2e8f0' }}
                      title={
                        <span style={{ fontSize: 13, color: '#0f766e' }}>
                          <ExperimentOutlined /> 快速体验演示账号
                        </span>
                      }
                    >
                      <Space direction="vertical" style={{ width: '100%' }} size={8}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <Tag color="blue">普通患者</Tag>
                            <span style={{ fontSize: 12.5 }}>user / user123（预置3种常用药）</span>
                          </div>
                          <Button size="small" onClick={() => quickFill('user', 'user123', true)}>
                            一键登录
                          </Button>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <Tag color="cyan">药师管理员</Tag>
                            <span style={{ fontSize: 12.5 }}>admin / admin123（含运营审计）</span>
                          </div>
                          <Button
                            size="small"
                            type="primary"
                            ghost
                            onClick={() => quickFill('admin', 'admin123', true)}
                          >
                            一键登录
                          </Button>
                        </div>
                      </Space>
                    </Card>
                  </>
                ),
              },
              {
                key: 'register',
                label: '患者注册',
                children: (
                  <>
                    <Alert
                      type="info"
                      showIcon
                      style={{ marginBottom: 16 }}
                      message="新注册账号默认为普通患者用户，可登记常用药并保存咨询记录。"
                    />
                    <Form form={regForm} layout="vertical" onFinish={handleRegister} size="large">
                      <Form.Item
                        name="username"
                        label="登录用户名"
                        rules={[
                          { required: true, message: '请输入用户名' },
                          { min: 3, message: '至少3个字符' },
                        ]}
                      >
                        <Input prefix={<UserOutlined />} placeholder="如 zhangsan" />
                      </Form.Item>
                      <Form.Item
                        name="displayName"
                        label="姓名 / 称呼"
                        rules={[{ required: true, message: '请输入姓名' }]}
                      >
                        <Input placeholder="如 张三" />
                      </Form.Item>
                      <Form.Item name="phone" label="联系电话（选填）">
                        <Input placeholder="用于药师随访备注" />
                      </Form.Item>
                      <Form.Item
                        name="password"
                        label="登录密码"
                        rules={[
                          { required: true, message: '请输入密码' },
                          { min: 6, message: '密码不少于6位' },
                        ]}
                      >
                        <Input.Password prefix={<LockOutlined />} placeholder="至少6位字符" />
                      </Form.Item>
                      <Button type="primary" htmlType="submit" block loading={loading}>
                        注册并进入问答系统
                      </Button>
                    </Form>
                  </>
                ),
              },
            ]}
          />
        </div>
      </div>
    </div>
  );
};
