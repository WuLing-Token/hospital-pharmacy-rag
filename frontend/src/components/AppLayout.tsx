import React, { useEffect, useState } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Dropdown,
  Layout,
  Menu,
  Space,
  Tag,
  Tooltip,
} from 'antd';
import {
  BarChartOutlined,
  BookOutlined,
  HistoryOutlined,
  LogoutOutlined,
  MedicineBoxOutlined,
  RobotOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { SystemHealth } from '../types';

const { Header, Sider, Content } = Layout;

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [health, setHealth] = useState<SystemHealth | null>(null);

  useEffect(() => {
    api.getHealth().then(setHealth).catch(() => {});
  }, [location.pathname]);

  const isAdmin = user?.role === 'ADMIN';

  const menuItems = [
    {
      key: '/qa',
      icon: <RobotOutlined />,
      label: '安全用药问答',
    },
    {
      key: '/drugs',
      icon: <BookOutlined />,
      label: '药品说明书库',
    },
    {
      key: '/records',
      icon: <HistoryOutlined />,
      label: '咨询记录与常用药',
    },
    ...(isAdmin
      ? [
          {
            key: '/ops',
            icon: <BarChartOutlined />,
            label: '运营统计与审计',
          },
        ]
      : []),
  ];

  const pageTitleMap: Record<string, string> = {
    '/qa': '智能用药咨询工作台（轻量 RAG 循证）',
    '/drugs': '医院药房药品说明书知识库',
    '/records': '我的咨询历史 · 常用药登记 · 反馈',
    '/ops': '药学部运营管理 · 审计日志 · 缺失补录',
  };

  const aiUp = health?.aiService?.status === 'UP';

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        width={232}
        theme="light"
        style={{
          borderRight: '1px solid #e2e8f0',
          background: '#ffffff',
          position: 'sticky',
          top: 0,
          height: '100vh',
        }}
      >
        <div
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: collapsed ? '0 22px' : '0 18px',
            borderBottom: '1px solid #f1f5f9',
            cursor: 'pointer',
          }}
          onClick={() => navigate('/qa')}
        >
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: 'linear-gradient(135deg, #0f766e 0%, #14b8a6 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              fontSize: 19,
              flexShrink: 0,
            }}
          >
            <MedicineBoxOutlined />
          </div>
          {!collapsed && (
            <div style={{ lineHeight: 1.25 }}>
              <div style={{ fontWeight: 700, fontSize: 14.5, color: '#0f172a' }}>智慧药房 RAG</div>
              <div style={{ fontSize: 11, color: '#64748b' }}>临床用药咨询知识库</div>
            </div>
          )}
        </div>

        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{ borderRight: 0, padding: '10px 8px' }}
        />

        {!collapsed && (
          <div
            style={{
              position: 'absolute',
              bottom: 58,
              left: 14,
              right: 14,
              padding: '10px 12px',
              borderRadius: 10,
              background: '#f0fdfa',
              border: '1px solid #ccfbf1',
              fontSize: 12,
              color: '#115e59',
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: 4 }}>知识库索引状态</div>
            <div>
              已收录：<strong>{health?.activeDrugCount ?? '-'}</strong> 种药品
            </div>
            <div>
              向量切片：<strong>{health?.aiService?.chunkCount ?? '-'}</strong> 段
            </div>
            <div style={{ marginTop: 4 }}>
              模式：
              <Tag color="cyan" style={{ marginInlineStart: 4, fontSize: 11 }}>
                {health?.aiService?.llmConfigured ? health.aiService.llmModel : '本地说明书循证'}
              </Tag>
            </div>
          </div>
        )}
      </Sider>

      <Layout>
        <Header
          style={{
            background: '#ffffff',
            borderBottom: '1px solid #e2e8f0',
            padding: '0 24px',
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'sticky',
            top: 0,
            zIndex: 20,
          }}
        >
          <div
            style={{
              fontWeight: 600,
              fontSize: 16,
              color: '#0f172a',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              minWidth: 0,
              marginRight: 12,
            }}
          >
            {pageTitleMap[location.pathname] || '医院药房用药咨询系统'}
          </div>

          <Space size={16}>
            <Tooltip
              title={
                aiUp
                  ? `FastAPI RAG 在线，已索引 ${health?.aiService?.drugCount} 种药品 / ${health?.aiService?.chunkCount} 个切片`
                  : 'AI 向量服务暂未连接，请检查 ai-service'
              }
            >
              <Tag
                color={aiUp ? 'success' : 'error'}
                style={{ padding: '3px 10px', borderRadius: 999, margin: 0 }}
              >
                <Badge status={aiUp ? 'success' : 'error'} />
                <span style={{ marginLeft: 6 }}>
                  {aiUp ? `RAG 引擎就绪 · ${health?.aiService?.chunkCount} 切片` : 'AI 服务离线'}
                </span>
              </Tag>
            </Tooltip>

            <Dropdown
              menu={{
                items: [
                  {
                    key: 'records',
                    icon: <HistoryOutlined />,
                    label: '我的咨询与常用药',
                    onClick: () => navigate('/records'),
                  },
                  {
                    key: 'logout',
                    icon: <LogoutOutlined />,
                    label: '退出登录',
                    danger: true,
                    onClick: () => {
                      logout();
                      navigate('/login');
                    },
                  },
                ],
              }}
            >
              <Button type="text" style={{ height: 42, padding: '0 8px' }}>
                <Space>
                  <Avatar
                    size={30}
                    icon={<UserOutlined />}
                    style={{ background: isAdmin ? '#0f766e' : '#0284c7' }}
                  />
                  <div style={{ textAlign: 'left', lineHeight: 1.2 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#0f172a' }}>
                      {user?.displayName}
                    </div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>
                      {isAdmin ? '执业药师管理员' : '普通咨询用户'}
                    </div>
                  </div>
                </Space>
              </Button>
            </Dropdown>
          </Space>
        </Header>

        <Content style={{ padding: '20px 24px', maxWidth: 1440, width: '100%', margin: '0 auto' }}>
          {children}
        </Content>
      </Layout>
    </Layout>
  );
};
