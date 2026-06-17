import { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Row,
  Col,
  Tag,
  Button,
  Space,
  Select,
  InputNumber,
  Progress,
  Modal,
  Form,
  Input,
  List,
  Divider,
  Tooltip,
  Badge,
  App as AntdApp,
  Drawer,
  Empty,
  Avatar,
  Spin,
  Statistic,
  Typography,
  Dropdown,
  Menu
} from 'antd';
import {
  ArrowLeftOutlined,
  ExportOutlined,
  ReloadOutlined,
  CommentOutlined,
  FilterOutlined,
  SortAscendingOutlined,
  SortDescendingOutlined,
  EditOutlined,
  PlusOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  DownloadOutlined,
  UserOutlined,
  EyeOutlined
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { jobApi, matchApi, noteApi, candidateApi } from '../services/api';
import type { Job, MatchedCandidate, Note } from '../types';
import { STATUS_OPTIONS, STATUS_COLORS } from '../types';
import dayjs from 'dayjs';

const { Title, Paragraph } = Typography;
const { TextArea } = Input;
const { Option } = Select;
const { Meta } = Card;

const JobDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { message, modal } = AntdApp.useApp();
  const [job, setJob] = useState<Job | null>(null);
  const [candidates, setCandidates] = useState<MatchedCandidate[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [minScore, setMinScore] = useState<number | undefined>();
  const [maxScore, setMaxScore] = useState<number | undefined>();
  const [sortBy, setSortBy] = useState('score');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<MatchedCandidate | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [noteContent, setNoteContent] = useState('');
  const [noteForm] = Form.useForm();
  const [noteLoading, setNoteLoading] = useState(false);

  const [candidateDetail, setCandidateDetail] = useState<any>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    if (id) {
      loadJob();
      loadMatches();
    }
  }, [id, page, statusFilter, minScore, maxScore, sortBy, sortOrder]);

  const loadJob = async () => {
    try {
      const data = await jobApi.get(parseInt(id!));
      setJob(data);
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const loadMatches = async () => {
    try {
      setLoading(true);
      const params: any = { page, pageSize };
      if (statusFilter) params.status = statusFilter;
      if (minScore !== undefined) params.minScore = minScore;
      if (maxScore !== undefined) params.maxScore = maxScore;
      params.sortBy = sortBy;
      params.sortOrder = sortOrder;
      const res = await matchApi.getMatchesByJob(parseInt(id!), params);
      setCandidates(res.list);
      setTotal(res.total);
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const refreshMatches = async () => {
    try {
      setLoading(true);
      await matchApi.refreshMatches(parseInt(id!));
      message.success('匹配结果已更新');
      loadMatches();
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    const params: any = {};
    if (statusFilter) params.status = statusFilter;
    if (minScore !== undefined) params.minScore = minScore;
    if (maxScore !== undefined) params.maxScore = maxScore;
    matchApi.exportExcel(parseInt(id!), params);
    message.success('导出任务已开始');
  };

  const exportMenu = {
    items: [
      {
        key: 'all',
        label: '导出全部候选人',
        onClick: () => {
          matchApi.exportExcel(parseInt(id!));
          message.success('正在导出全部候选人...');
        }
      },
      {
        key: 'filtered',
        label: '导出当前筛选结果',
        onClick: () => handleExport()
      },
      {
        key: 'top30',
        label: '导出匹配分前30名',
        onClick: () => {
          matchApi.exportExcel(parseInt(id!), { limit: 30 });
          message.success('正在导出匹配分前30名...');
        }
      }
    ]
  };

  const openCandidateDrawer = async (cand: MatchedCandidate) => {
    setSelectedCandidate(cand);
    setDrawerOpen(true);
    loadNotes(cand.candidateId);
  };

  const loadNotes = async (candidateId: number) => {
    try {
      const res = await noteApi.listByCandidate(candidateId, parseInt(id!));
      setNotes(res.list);
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const handleAddNote = async () => {
    if (!selectedCandidate) return;
    try {
      const values = await noteForm.validateFields();
      setNoteLoading(true);
      await noteApi.create({
        candidate_id: selectedCandidate.candidateId,
        job_id: parseInt(id!),
        content: values.content
      });
      message.success('备注添加成功');
      noteForm.resetFields();
      setNoteContent('');
      loadNotes(selectedCandidate.candidateId);
    } catch (e) {
    } finally {
      setNoteLoading(false);
    }
  };

  const handleDeleteNote = (noteId: number) => {
    modal.confirm({
      title: '确认删除该备注？',
      onOk: async () => {
        await noteApi.remove(noteId);
        message.success('已删除');
        if (selectedCandidate) loadNotes(selectedCandidate.candidateId);
      }
    });
  };

  const handleStatusChange = async (candidateId: number, status: string) => {
    try {
      await candidateApi.updateStatus(candidateId, status);
      message.success('状态已更新');
      loadMatches();
      if (selectedCandidate && selectedCandidate.candidateId === candidateId) {
        setSelectedCandidate({ ...selectedCandidate, status });
      }
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const openCandidateDetail = async (candidateId: number) => {
    try {
      setDetailLoading(true);
      const data = await candidateApi.get(candidateId);
      setCandidateDetail(data);
      setDetailModalOpen(true);
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setDetailLoading(false);
    }
  };

  const stats = useMemo(() => {
    if (!candidates || candidates.length === 0) {
      return { avgScore: 0, highMatch: 0, mediumMatch: 0, lowMatch: 0 };
    }
    const avg = Math.round(candidates.reduce((sum, c) => sum + c.matchScore, 0) / candidates.length);
    const high = candidates.filter(c => c.matchScore >= 80).length;
    const medium = candidates.filter(c => c.matchScore >= 60 && c.matchScore < 80).length;
    const low = candidates.filter(c => c.matchScore < 60).length;
    return { avgScore: avg, highMatch: high, mediumMatch: medium, lowMatch: low };
  }, [candidates]);

  const getScoreClass = (score: number) => {
    if (score >= 80) return 'match-score-high';
    if (score >= 60) return 'match-score-medium';
    return 'match-score-low';
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return '#52c41a';
    if (score >= 60) return '#faad14';
    return '#ff4d4f';
  };

  const getStatusColor = (status: string) => STATUS_COLORS[status] || 'default';

  if (!job && !loading) {
    return <div style={{ padding: 100, textAlign: 'center' }}><Spin size="large" /></div>;
  }

  return (
    <div>
      <div style={{ marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate('/jobs')}
            style={{ marginBottom: 12 }}
          >
            返回岗位列表
          </Button>
          <Title level={2} style={{ margin: 0 }}>
            {job?.title}
            <Tag color="blue" style={{ marginLeft: 12, fontSize: 14 }}>{job?.department}</Tag>
          </Title>
          <Space style={{ marginTop: 8 }} size={12}>
            <Tag color="geekblue" style={{ fontSize: 13 }}>📍 {job?.location}</Tag>
            {job?.salary && <Tag color="red" style={{ fontSize: 13, fontWeight: 600 }}>💰 {job.salary}</Tag>}
            {job?.experience_required && <Tag color="purple">🎓 {job.experience_required}</Tag>}
            {job?.education_required && <Tag color="cyan">📚 {job.education_required}</Tag>}
          </Space>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={refreshMatches} loading={loading}>
            刷新匹配
          </Button>
          <Dropdown menu={exportMenu} placement="bottomRight">
            <Button type="primary" icon={<ExportOutlined />}>
              导出Excel <DownloadOutlined />
            </Button>
          </Dropdown>
          <Button type="default" icon={<EditOutlined />} onClick={() => navigate(`/jobs/${id}/edit`)}>
            编辑岗位
          </Button>
        </Space>
      </div>

      {job && (
        <Card style={{ marginBottom: 16 }}>
          <Row gutter={[24, 16]}>
            <Col xs={24} md={6}>
              <Statistic
                title="平均匹配分"
                value={stats.avgScore}
                suffix="分"
                valueStyle={{ color: getScoreColor(stats.avgScore) }}
              />
            </Col>
            <Col xs={24} md={6}>
              <Statistic
                title="高度匹配 (≥80)"
                value={stats.highMatch}
                suffix="人"
                valueStyle={{ color: '#52c41a' }}
                prefix={<CheckCircleOutlined />}
              />
            </Col>
            <Col xs={24} md={6}>
              <Statistic
                title="中度匹配 (60-79)"
                value={stats.mediumMatch}
                suffix="人"
                valueStyle={{ color: '#faad14' }}
              />
            </Col>
            <Col xs={24} md={6}>
              <Statistic
                title="待优化 (<60)"
                value={stats.lowMatch}
                suffix="人"
                valueStyle={{ color: '#ff4d4f' }}
                prefix={<CloseCircleOutlined />}
              />
            </Col>
          </Row>
          <Divider style={{ margin: '20px 0 12px' }} />
          {job.skills_required && job.skills_required.length > 0 && (
            <div>
              <div style={{ marginBottom: 8, fontWeight: 500 }}>技能关键词：</div>
              <Space size={[6, 6]} wrap>
                {job.skills_required.map((s, i) => (
                  <Tag key={i} color="blue" style={{ fontSize: 13 }}>{s}</Tag>
                ))}
              </Space>
            </div>
          )}
        </Card>
      )}

      <Card style={{ marginBottom: 16 }} title={<span><FilterOutlined style={{ marginRight: 8 }} />筛选与排序</span>}>
        <Space wrap size={[12, 12]}>
          <Select
            placeholder="候选人状态"
            allowClear
            style={{ width: 150 }}
            value={statusFilter}
            onChange={v => { setStatusFilter(v); setPage(1); }}
          >
            {STATUS_OPTIONS.map(s => (
              <Option key={s} value={s}>{s}</Option>
            ))}
          </Select>
          <Space>
            <span style={{ color: '#666' }}>匹配分：</span>
            <InputNumber
              placeholder="最低分"
              min={0}
              max={100}
              value={minScore}
              onChange={v => { setMinScore(v === null ? undefined : v); setPage(1); }}
              style={{ width: 110 }}
            />
            <span>~</span>
            <InputNumber
              placeholder="最高分"
              min={0}
              max={100}
              value={maxScore}
              onChange={v => { setMaxScore(v === null ? undefined : v); setPage(1); }}
              style={{ width: 110 }}
            />
          </Space>
          <Space>
            <span style={{ color: '#666' }}>排序：</span>
            <Select
              value={sortBy}
              style={{ width: 130 }}
              onChange={v => setSortBy(v)}
            >
              <Option value="score">匹配分</Option>
              <Option value="work_years">工作年限</Option>
              <Option value="age">年龄</Option>
            </Select>
            <Button
              icon={sortOrder === 'desc' ? <SortDescendingOutlined /> : <SortAscendingOutlined />}
              onClick={() => setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')}
            >
              {sortOrder === 'desc' ? '降序' : '升序'}
            </Button>
          </Space>
          <Button
            onClick={() => {
              setStatusFilter(undefined);
              setMinScore(undefined);
              setMaxScore(undefined);
              setSortBy('score');
              setSortOrder('desc');
              setPage(1);
              setTimeout(loadMatches, 0);
            }}
          >
            重置
          </Button>
          <div style={{ marginLeft: 'auto', color: '#999' }}>
            共 <strong style={{ color: '#1677ff' }}>{total}</strong> 位候选人
          </div>
        </Space>
      </Card>

      <Spin spinning={loading}>
        {candidates.length === 0 && !loading ? (
          <Card>
            <Empty
              description="暂无匹配的候选人，请先上传简历或调整筛选条件"
              style={{ padding: '40px 0' }}
            />
          </Card>
        ) : (
          <Row gutter={[16, 16]}>
            {candidates.map((cand, idx) => (
              <Col xs={24} lg={12} xl={8} key={cand.candidateId}>
                <Card
                  className="candidate-card"
                  hoverable
                  actions={[
                    <Tooltip key="detail" title="查看详情">
                      <EyeOutlined onClick={() => openCandidateDetail(cand.candidateId)} />
                    </Tooltip>,
                    <Tooltip key="note" title="添加备注">
                      <CommentOutlined onClick={() => openCandidateDrawer(cand)} />
                    </Tooltip>,
                    <Select
                      key="status"
                      size="small"
                      value={cand.status}
                      bordered={false}
                      style={{ width: '100%' }}
                      onChange={v => handleStatusChange(cand.candidateId, v)}
                      popupMatchSelectWidth={false}
                      defaultValue={cand.status}
                    >
                      {STATUS_OPTIONS.map(s => (
                        <Option key={s} value={s}>
                          <Tag color={getStatusColor(s)}>{s}</Tag>
                        </Option>
                      ))}
                    </Select>
                  ]}
                >
                  <Meta
                    avatar={
                      <Badge
                        count={`#${(page - 1) * pageSize + idx + 1}`}
                        style={{ backgroundColor: getScoreColor(cand.matchScore) }}
                      >
                        <Avatar
                          size={48}
                          style={{
                            background: 'linear-gradient(135deg, #1677ff, #0052d9)',
                            fontWeight: 600,
                            fontSize: 18
                          }}
                        >
                          {cand.name?.charAt(0) || <UserOutlined />}
                        </Avatar>
                      </Badge>
                    }
                    title={
                      <Space style={{ width: '100%' }}>
                        <span style={{ fontSize: 16, fontWeight: 600 }}>{cand.name}</span>
                        <Tag color={getStatusColor(cand.status)} style={{ marginLeft: 'auto' }}>
                          {cand.status}
                        </Tag>
                      </Space>
                    }
                    description={
                      <div style={{ marginTop: 8 }}>
                        <div style={{ marginBottom: 8 }}>
                          <span style={{ color: '#666' }}>{cand.currentPosition || '-'}</span>
                          <span style={{ color: '#999' }}> · {cand.currentCompany || '-'}</span>
                        </div>
                        <Space size={[4, 4]} wrap style={{ marginBottom: 12 }}>
                          <Tag color="purple">{cand.education || '-'}</Tag>
                          {cand.workYears ? <Tag>{cand.workYears}年经验</Tag> : <Tag>应届</Tag>}
                          {cand.location && <Tag color="geekblue">{cand.location}</Tag>}
                        </Space>
                      </div>
                    }
                  />

                  <div style={{ marginTop: 12, marginBottom: 12 }}>
                    <Space align="center" style={{ width: '100%' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ marginBottom: 4 }}>
                          <span className={getScoreClass(cand.matchScore)} style={{ fontSize: 22, fontWeight: 700 }}>
                            {cand.matchScore}
                          </span>
                          <span style={{ color: '#999', marginLeft: 4 }}> / 100 分</span>
                        </div>
                        <Progress
                          percent={cand.matchScore}
                          strokeColor={getScoreColor(cand.matchScore)}
                          showInfo={false}
                          size="small"
                        />
                      </div>
                    </Space>
                  </div>

                  <Divider style={{ margin: '12px 0' }} />

                  {cand.matchDetails?.matchedPoints?.length > 0 && (
                    <div style={{ marginBottom: 8 }}>
                      <div style={{ fontSize: 12, color: '#389e0d', fontWeight: 500, marginBottom: 4 }}>
                        <CheckCircleOutlined /> 匹配亮点 ({cand.matchDetails.matchedPoints.length})
                      </div>
                      <div>
                        {cand.matchDetails.matchedPoints.slice(0, 3).map((p, i) => (
                          <span key={i} className="match-point match-point-match">
                            {p.replace('技能匹配：', '').replace('学历达标：', '').replace('经验达标：', '').replace('地点匹配：', '')}
                          </span>
                        ))}
                        {cand.matchDetails.matchedPoints.length > 3 && (
                          <Tag color="success" style={{ margin: '4px 0 0 4px' }}>
                            +{cand.matchDetails.matchedPoints.length - 3}
                          </Tag>
                        )}
                      </div>
                    </div>
                  )}

                  {cand.matchDetails?.gapPoints?.length > 0 && (
                    <div>
                      <div style={{ fontSize: 12, color: '#cf1322', fontWeight: 500, marginBottom: 4 }}>
                        <CloseCircleOutlined /> 待考察项 ({cand.matchDetails.gapPoints.length})
                      </div>
                      <div>
                        {cand.matchDetails.gapPoints.slice(0, 2).map((p, i) => (
                          <span key={i} className="match-point match-point-gap">
                            {p.replace('技能待考察：', '').replace('学历差距：', '').replace('经验差距：', '').replace('地点差异：', '')}
                          </span>
                        ))}
                        {cand.matchDetails.gapPoints.length > 2 && (
                          <Tag color="error" style={{ margin: '4px 0 0 4px' }}>
                            +{cand.matchDetails.gapPoints.length - 2}
                          </Tag>
                        )}
                      </div>
                    </div>
                  )}

                  {cand.skills && cand.skills.length > 0 && (
                    <div style={{ marginTop: 12 }}>
                      <Space size={[4, 4]} wrap>
                        {cand.skills.slice(0, 5).map((s, i) => {
                          const jobSkills = job?.skills_required?.map(x => x.toLowerCase()) || [];
                          const sLower = s.toLowerCase();
                          const isMatch = jobSkills.some(js => {
                            if (sLower === js) return true;
                            const conflicting = [['java','javascript'],['java','typescript'],['c','c++'],['c','c#']];
                            for (const [a,b] of conflicting) {
                              if ((sLower===a&&js===b)||(sLower===b&&js===a)) return false;
                            }
                            if (js.includes(sLower)||sLower.includes(js)) {
                              return Math.min(js.length, sLower.length) >= 3;
                            }
                            return false;
                          });
                          return (
                            <Tag
                              key={i}
                              color={isMatch ? 'success' : 'default'}
                              style={{ margin: 2 }}
                            >
                              {isMatch && '✓ '}{s}
                            </Tag>
                          );
                        })}
                        {cand.skills.length > 5 && (
                          <Tag style={{ margin: 2 }}>+{cand.skills.length - 5}</Tag>
                        )}
                      </Space>
                    </div>
                  )}
                </Card>
              </Col>
            ))}
          </Row>
        )}

        {candidates.length > 0 && total > pageSize && (
          <div style={{ textAlign: 'center', marginTop: 24 }}>
            <Space>
              <Button disabled={page <= 1} onClick={() => setPage(p => p - 1)}>上一页</Button>
              <span>
                第 <strong>{page}</strong> / {Math.ceil(total / pageSize)} 页
              </span>
              <Button
                disabled={page >= Math.ceil(total / pageSize)}
                onClick={() => setPage(p => p + 1)}
              >
                下一页
              </Button>
            </Space>
          </div>
        )}
      </Spin>

      <Drawer
        title={
          selectedCandidate && (
            <div>
              <Space>
                <Avatar style={{ background: '#1677ff', fontWeight: 600 }}>
                  {selectedCandidate.name?.charAt(0)}
                </Avatar>
                <span style={{ fontSize: 16 }}>{selectedCandidate.name}</span>
                <Tag color={getStatusColor(selectedCandidate.status)}>
                  {selectedCandidate.status}
                </Tag>
                <Tag color={getScoreColor(selectedCandidate.matchScore)}>
                  匹配分 {selectedCandidate.matchScore}
                </Tag>
              </Space>
            </div>
          )
        }
        width={480}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        extra={
          <Button icon={<EyeOutlined />} onClick={() => openCandidateDetail(selectedCandidate!.candidateId)}>
            查看完整简历
          </Button>
        }
      >
        {selectedCandidate && (
          <div>
            <Card size="small" style={{ marginBottom: 16 }} title="基本信息">
              <Paragraph style={{ marginBottom: 4 }}>
                <strong>{selectedCandidate.currentPosition || '-'}</strong> @ {selectedCandidate.currentCompany || '-'}
              </Paragraph>
              <Space size={[6, 4]} wrap>
                <Tag color="purple">{selectedCandidate.education}</Tag>
                <Tag>{selectedCandidate.workYears}年经验</Tag>
                <Tag color="geekblue">{selectedCandidate.location || '-'}</Tag>
                {selectedCandidate.phone && <Tag color="green">📞 {selectedCandidate.phone}</Tag>}
                {selectedCandidate.email && <Tag color="cyan">✉️ {selectedCandidate.email}</Tag>}
              </Space>
            </Card>

            <Card size="small" style={{ marginBottom: 16 }} title="匹配分析">
              <div style={{ textAlign: 'center', marginBottom: 16 }}>
                <div style={{ fontSize: 36, fontWeight: 700, color: getScoreColor(selectedCandidate.matchScore) }}>
                  {selectedCandidate.matchScore}
                  <span style={{ fontSize: 14, color: '#999' }}>分</span>
                </div>
                <Progress
                  percent={selectedCandidate.matchScore}
                  strokeColor={getScoreColor(selectedCandidate.matchScore)}
                  showInfo={false}
                />
              </div>

              {selectedCandidate.matchDetails?.matchedPoints?.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 13, color: '#389e0d', fontWeight: 600, marginBottom: 6 }}>
                    ✅ 匹配亮点
                  </div>
                  {selectedCandidate.matchDetails.matchedPoints.map((p, i) => (
                    <div key={i} className="match-point match-point-match" style={{ display: 'block', marginBottom: 4 }}>
                      {p}
                    </div>
                  ))}
                </div>
              )}

              {selectedCandidate.matchDetails?.gapPoints?.length > 0 && (
                <div>
                  <div style={{ fontSize: 13, color: '#cf1322', fontWeight: 600, marginBottom: 6 }}>
                    ⚠️ 待考察项
                  </div>
                  {selectedCandidate.matchDetails.gapPoints.map((p, i) => (
                    <div key={i} className="match-point match-point-gap" style={{ display: 'block', marginBottom: 4 }}>
                      {p}
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card
              size="small"
              style={{ marginBottom: 16 }}
              title={
                <Space>
                  <CommentOutlined />
                  内部备注
                  <Tag color="blue" style={{ marginLeft: 'auto' }}>{notes.length}</Tag>
                </Space>
              }
            >
              <Form form={noteForm} layout="vertical" style={{ marginBottom: 16 }}>
                <Form.Item
                  name="content"
                  rules={[{ required: true, message: '请输入备注内容' }]}
                  style={{ marginBottom: 8 }}
                >
                  <TextArea
                    rows={3}
                    placeholder={`关于 ${selectedCandidate.name} 的内部备注，仅HR可见`}
                    value={noteContent}
                    onChange={e => {
                      setNoteContent(e.target.value);
                      noteForm.setFieldsValue({ content: e.target.value });
                    }}
                  />
                </Form.Item>
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  block
                  onClick={handleAddNote}
                  loading={noteLoading}
                >
                  添加备注
                </Button>
              </Form>

              {notes.length === 0 ? (
                <Empty description="暂无备注" image={Empty.PRESENTED_IMAGE_SIMPLE} style={{ padding: '20px 0' }} />
              ) : (
                <List
                  dataSource={notes}
                  renderItem={(item) => (
                    <List.Item
                      key={item.id}
                      actions={[
                        <Popconfirm
                          key="del"
                          title="确认删除该备注？"
                          onConfirm={() => handleDeleteNote(item.id)}
                          okText="删除"
                          okButtonProps={{ danger: true }}
                        >
                          <Button type="text" size="small" danger icon={<DeleteOutlined />} />
                        </Popconfirm>
                      ]}
                      style={{ padding: '12px 0', borderBottom: '1px dashed #f0f0f0' }}
                    >
                      <List.Item.Meta
                        title={
                          <Space>
                            <span style={{ fontWeight: 500 }}>{item.created_by}</span>
                            {item.job_title && <Tag color="blue">关联岗位</Tag>}
                            <span style={{ color: '#999', fontSize: 12 }}>
                              {dayjs(item.created_at).format('YYYY-MM-DD HH:mm')}
                            </span>
                          </Space>
                        }
                        description={
                          <div style={{ whiteSpace: 'pre-wrap', marginTop: 4 }}>
                            {item.content}
                          </div>
                        }
                      />
                    </List.Item>
                  )}
                />
              )}
            </Card>

            <Card size="small" title="状态管理">
              <div style={{ marginBottom: 12 }}>
                <span style={{ color: '#666' }}>当前状态：</span>
                <Tag color={getStatusColor(selectedCandidate.status)} style={{ fontSize: 14 }}>
                  {selectedCandidate.status}
                </Tag>
              </div>
              <Space wrap size={[6, 6]}>
                {STATUS_OPTIONS.map(s => (
                  <Button
                    key={s}
                    type={selectedCandidate.status === s ? 'primary' : 'default'}
                    size="small"
                    onClick={() => handleStatusChange(selectedCandidate.candidateId, s)}
                  >
                    设为{s}
                  </Button>
                ))}
              </Space>
            </Card>
          </div>
        )}
      </Drawer>

      <Modal
        title="候选人完整简历"
        open={detailModalOpen}
        onCancel={() => setDetailModalOpen(false)}
        footer={[
          <Button key="close" onClick={() => setDetailModalOpen(false)}>关闭</Button>,
          <Button
            key="edit"
            type="primary"
            onClick={() => {
              setDetailModalOpen(false);
              setDrawerOpen(false);
              navigate(`/candidates/${candidateDetail?.id}`);
            }}
          >
            编辑简历
          </Button>
        ]}
        width={800}
        bodyStyle={{ maxHeight: '70vh', overflowY: 'auto' }}
      >
        <Spin spinning={detailLoading}>
          {candidateDetail && (
            <div>
              <Card style={{ marginBottom: 16 }}>
                <Row gutter={24}>
                  <Col xs={24} sm={12}>
                    <h3 style={{ margin: 0 }}>
                      {candidateDetail.name}
                      <Tag color={getStatusColor(candidateDetail.status)} style={{ marginLeft: 12 }}>
                        {candidateDetail.status}
                      </Tag>
                    </h3>
                    <div style={{ marginTop: 8, color: '#666' }}>
                      {candidateDetail.gender && <span>{candidateDetail.gender} · </span>}
                      {candidateDetail.age && <span>{candidateDetail.age}岁 · </span>}
                      {candidateDetail.location && <span>📍 {candidateDetail.location}</span>}
                    </div>
                    <div style={{ marginTop: 8 }}>
                      {candidateDetail.phone && <div>📞 {candidateDetail.phone}</div>}
                      {candidateDetail.email && <div>✉️ {candidateDetail.email}</div>}
                    </div>
                  </Col>
                  <Col xs={24} sm={12} style={{ textAlign: 'right' }}>
                    <div style={{ marginBottom: 6 }}>
                      <Tag color="purple" style={{ fontSize: 14 }}>{candidateDetail.education || '-'}</Tag>
                    </div>
                    <div style={{ color: '#666' }}>{candidateDetail.major || '-'}</div>
                    <div style={{ marginTop: 4, color: '#666' }}>
                      {candidateDetail.work_years ? `${candidateDetail.work_years}年工作经验` : '应届毕业生'}
                    </div>
                    {candidateDetail.current_position && (
                      <div style={{ marginTop: 8 }}>
                        <strong>{candidateDetail.current_position}</strong>
                        {candidateDetail.current_company && <span> @ {candidateDetail.current_company}</span>}
                      </div>
                    )}
                    {candidateDetail.expected_salary && (
                      <div style={{ marginTop: 4, color: '#faad14' }}>
                        期望薪资：{candidateDetail.expected_salary}
                      </div>
                    )}
                  </Col>
                </Row>
              </Card>

              {candidateDetail.self_intro && (
                <Card title="自我介绍" style={{ marginBottom: 16 }} size="small">
                  <Paragraph style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>
                    {candidateDetail.self_intro}
                  </Paragraph>
                </Card>
              )}

              {candidateDetail.skills?.length > 0 && (
                <Card title="技能标签" style={{ marginBottom: 16 }} size="small">
                  <Space size={[6, 6]} wrap>
                    {candidateDetail.skills.map((s: string, i: number) => (
                      <Tag key={i} color="blue" style={{ fontSize: 13, padding: '2px 10px' }}>
                        {s}
                      </Tag>
                    ))}
                  </Space>
                </Card>
              )}

              {candidateDetail.work_list?.length > 0 && (
                <Card title="工作经历" style={{ marginBottom: 16 }} size="small">
                  {candidateDetail.work_list.map((w: any, i: number) => (
                    <div key={i} style={{ marginBottom: i < candidateDetail.work_list.length - 1 ? 16 : 0, paddingBottom: i < candidateDetail.work_list.length - 1 ? 16 : 0, borderBottom: i < candidateDetail.work_list.length - 1 ? '1px dashed #f0f0f0' : 'none' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <div>
                          <strong>{w.company}</strong>
                          <Tag color="blue" style={{ marginLeft: 8 }}>{w.position}</Tag>
                        </div>
                        <div style={{ color: '#999' }}>{w.startDate} - {w.endDate}</div>
                      </div>
                      {w.description && (
                        <div style={{ marginTop: 8, whiteSpace: 'pre-wrap', color: '#555' }}>
                          {w.description}
                        </div>
                      )}
                    </div>
                  ))}
                </Card>
              )}

              {candidateDetail.education_list?.length > 0 && (
                <Card title="教育经历" size="small">
                  {candidateDetail.education_list.map((e: any, i: number) => (
                    <div key={i} style={{ marginBottom: i < candidateDetail.education_list.length - 1 ? 12 : 0, paddingBottom: i < candidateDetail.education_list.length - 1 ? 12 : 0, borderBottom: i < candidateDetail.education_list.length - 1 ? '1px dashed #f0f0f0' : 'none' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <div>
                          <strong>{e.school}</strong>
                          <Tag color="purple" style={{ marginLeft: 8 }}>{e.degree}</Tag>
                          <span style={{ color: '#666', marginLeft: 8 }}>{e.major}</span>
                        </div>
                        <div style={{ color: '#999' }}>{e.startDate} - {e.endDate}</div>
                      </div>
                      {e.description && (
                        <div style={{ marginTop: 4, color: '#555' }}>{e.description}</div>
                      )}
                    </div>
                  ))}
                </Card>
              )}
            </div>
          )}
        </Spin>
      </Modal>
    </div>
  );
};

export default JobDetail;
