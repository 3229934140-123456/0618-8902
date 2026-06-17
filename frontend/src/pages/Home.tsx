import { useEffect, useState } from 'react';
import { Card, Row, Col, Statistic, Table, Tag, Progress, Spin, Empty } from 'antd';
import {
  UserOutlined,
  AppstoreOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ArrowUpOutlined
} from '@ant-design/icons';
import { candidateApi, jobApi } from '../services/api';
import type { Candidate, Job } from '../types';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';

const Home = () => {
  const [loading, setLoading] = useState(true);
  const [candidateCount, setCandidateCount] = useState(0);
  const [jobCount, setJobCount] = useState(0);
  const [interviewCount, setInterviewCount] = useState(0);
  const [offerCount, setOfferCount] = useState(0);
  const [recentCandidates, setRecentCandidates] = useState<Candidate[]>([]);
  const [recentJobs, setRecentJobs] = useState<Job[]>([]);
  const navigate = useNavigate();

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [candRes, jobRes] = await Promise.all([
        candidateApi.list({ page: 1, pageSize: 100 }),
        jobApi.list({ page: 1, pageSize: 100 })
      ]);

      setCandidateCount(candRes.total);
      setJobCount(jobRes.total);

      const interview = candRes.list.filter(c => c.status === '面试' || c.status === '初筛').length;
      setInterviewCount(interview);
      const offer = candRes.list.filter(c => c.status === '发Offer' || c.status === '已入职').length;
      setOfferCount(offer);

      setRecentCandidates(candRes.list.slice(0, 5));
      setRecentJobs(jobRes.list.slice(0, 5));
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    const map: Record<string, string> = {
      '待筛选': 'default',
      '初筛': 'blue',
      '面试': 'cyan',
      '发Offer': 'green',
      '淘汰': 'red',
      '已入职': 'purple'
    };
    return map[status] || 'default';
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 100 }}>
        <Spin size="large" />
        <p style={{ marginTop: 16 }}>加载中...</p>
      </div>
    );
  }

  const interviewRate = candidateCount > 0 ? Math.round((interviewCount / candidateCount) * 100) : 0;
  const offerRate = candidateCount > 0 ? Math.round((offerCount / candidateCount) * 100) : 0;

  return (
    <div>
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card hoverable onClick={() => navigate('/candidates')}>
            <Statistic
              title="候选人总数"
              value={candidateCount}
              prefix={<UserOutlined style={{ color: '#1677ff' }} />}
              valueStyle={{ color: '#1677ff' }}
              suffix={<span style={{ fontSize: 14 }}>人</span>}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card hoverable onClick={() => navigate('/jobs')}>
            <Statistic
              title="在招岗位"
              value={jobCount}
              prefix={<AppstoreOutlined style={{ color: '#52c41a' }} />}
              valueStyle={{ color: '#52c41a' }}
              suffix={<span style={{ fontSize: 14 }}>个</span>}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card hoverable>
            <Statistic
              title="面试中候选人"
              value={interviewCount}
              prefix={<ClockCircleOutlined style={{ color: '#faad14' }} />}
              valueStyle={{ color: '#faad14' }}
            />
            <Progress percent={interviewRate} showInfo={false} size="small" status="active" />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card hoverable>
            <Statistic
              title="已发Offer"
              value={offerCount}
              prefix={<CheckCircleOutlined style={{ color: '#722ed1' }} />}
              valueStyle={{ color: '#722ed1' }}
              suffix={<ArrowUpOutlined style={{ fontSize: 14, color: '#722ed1' }} />}
            />
            <Progress percent={offerRate} showInfo={false} size="small" strokeColor="#722ed1" />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card title={<span className="section-title">最新候选人</span>} extra={<a onClick={() => navigate('/candidates')} style={{ cursor: 'pointer' }}>查看全部</a>}>
            {recentCandidates.length === 0 ? (
              <Empty description="暂无候选人，请先上传简历" />
            ) : (
              <Table
                dataSource={recentCandidates}
                rowKey="id"
                size="small"
                pagination={false}
                onRow={(row) => ({
                  onClick: () => navigate(`/candidates/${row.id}`),
                  style: { cursor: 'pointer' }
                })}
                columns={[
                  { title: '姓名', dataIndex: 'name', width: 100 },
                  { title: '职位', dataIndex: 'current_position', ellipsis: true },
                  { title: '学历', dataIndex: 'education', width: 80 },
                  { title: '经验', dataIndex: 'work_years', width: 80, render: v => v ? `${v}年` : '-' },
                  { title: '城市', dataIndex: 'location', width: 80 },
                  {
                    title: '状态',
                    dataIndex: 'status',
                    width: 100,
                    render: s => <Tag color={getStatusColor(s)}>{s}</Tag>
                  },
                  {
                    title: '时间',
                    dataIndex: 'created_at',
                    width: 120,
                    render: t => dayjs(t).format('MM-DD HH:mm')
                  }
                ]}
              />
            )}
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card title={<span className="section-title">最新岗位</span>} extra={<a onClick={() => navigate('/jobs')} style={{ cursor: 'pointer' }}>查看全部</a>}>
            {recentJobs.length === 0 ? (
              <Empty description="暂无岗位，请先发布岗位" />
            ) : (
              <Table
                dataSource={recentJobs}
                rowKey="id"
                size="small"
                pagination={false}
                onRow={(row) => ({
                  onClick: () => navigate(`/jobs/${row.id}`),
                  style: { cursor: 'pointer' }
                })}
                columns={[
                  { title: '岗位', dataIndex: 'title', render: (t, r) => <div><div style={{ fontWeight: 500 }}>{t}</div><div style={{ color: '#999', fontSize: 12 }}>{r.department}</div></div> },
                  { title: '地点', dataIndex: 'location', width: 80 },
                  { title: '薪资', dataIndex: 'salary', width: 100 },
                  {
                    title: '发布时间',
                    dataIndex: 'created_at',
                    width: 110,
                    render: t => dayjs(t).format('MM-DD HH:mm')
                  }
                ]}
              />
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Home;
