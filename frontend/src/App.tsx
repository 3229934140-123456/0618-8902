import { useState } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { Layout, Menu, theme, Typography } from 'antd';
import {
  UploadOutlined,
  FileDoneOutlined,
  AppstoreOutlined,
  UserOutlined,
  BarChartOutlined
} from '@ant-design/icons';
import CandidateUpload from './pages/CandidateUpload';
import JobsList from './pages/JobsList';
import JobDetail from './pages/JobDetail';
import JobForm from './pages/JobForm';
import CandidateList from './pages/CandidateList';
import Home from './pages/Home';

const { Header, Sider, Content } = Layout;
const { Title } = Typography;

function App() {
  const [collapsed, setCollapsed] = useState(false);
  const {
    token: { colorBgContainer, borderRadiusLG }
  } = theme.useToken();
  const navigate = useNavigate();
  const location = useLocation();

  const getSelectedKey = () => {
    if (location.pathname.startsWith('/jobs') || location.pathname.startsWith('/job')) return '2';
    if (location.pathname.startsWith('/candidates')) return '3';
    if (location.pathname.startsWith('/upload')) return '1';
    return '0';
  };

  const menuItems = [
    { key: '0', icon: <BarChartOutlined />, label: '仪表盘', path: '/' },
    { key: '1', icon: <UploadOutlined />, label: '简历上传解析', path: '/upload' },
    { key: '2', icon: <AppstoreOutlined />, label: '岗位管理', path: '/jobs' },
    { key: '3', icon: <FileDoneOutlined />, label: '候选人库', path: '/candidates' }
  ];

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        theme="dark"
        width={220}
      >
        <div
          style={{
            height: 64,
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'flex-start',
            padding: collapsed ? 0 : '0 20px',
            color: '#fff',
            fontSize: collapsed ? 18 : 18,
            fontWeight: 600,
            borderBottom: '1px solid rgba(255,255,255,0.1)',
            background: 'linear-gradient(135deg, #1677ff 0%, #0052d9 100%)'
          }}
        >
          {collapsed ? '📋' : '📋 智能招聘系统'}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[getSelectedKey()]}
          onClick={({ key }) => {
            const item = menuItems.find((m) => m.key === key);
            if (item) navigate(item.path);
          }}
          style={{ marginTop: 8 }}
          items={menuItems}
        />
      </Sider>
      <Layout>
        <Header
          style={{
            padding: '0 24px',
            background: colorBgContainer,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
          }}
        >
          <Title level={4} style={{ margin: 0 }}>
            {(() => {
              const key = getSelectedKey();
              const item = menuItems.find((m) => m.key === key);
              return item?.label as string;
            })()}
          </Title>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <UserOutlined style={{ fontSize: 18, color: '#666' }} />
            <span style={{ color: '#666' }}>HR管理员</span>
          </div>
        </Header>
        <Content
          style={{
            margin: 0,
            padding: 24,
            minHeight: 280,
            background: '#f5f7fa'
          }}
        >
          <div
            style={{
              background: colorBgContainer,
              borderRadius: borderRadiusLG,
              padding: 24,
              minHeight: 'calc(100vh - 176px)'
            }}
          >
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/upload" element={<CandidateUpload />} />
              <Route path="/candidates" element={<CandidateList />} />
              <Route path="/candidates/:id" element={<CandidateUpload />} />
              <Route path="/jobs" element={<JobsList />} />
              <Route path="/jobs/new" element={<JobForm />} />
              <Route path="/jobs/:id/edit" element={<JobForm />} />
              <Route path="/jobs/:id" element={<JobDetail />} />
            </Routes>
          </div>
        </Content>
      </Layout>
    </Layout>
  );
}

export default App;
