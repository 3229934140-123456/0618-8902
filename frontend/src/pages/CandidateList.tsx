import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Table,
  Card,
  Input,
  Select,
  Button,
  Tag,
  Space,
  Popconfirm,
  App as AntdApp,
  Tooltip
} from 'antd';
import {
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  UserOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { candidateApi } from '../services/api';
import type { Candidate } from '../types';
import { STATUS_OPTIONS, STATUS_COLORS } from '../types';

const { Option } = Select;

const CandidateList = () => {
  const navigate = useNavigate();
  const { message, modal } = AntdApp.useApp();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<Candidate[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [keyword, setKeyword] = useState('');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [locationFilter, setLocationFilter] = useState<string | undefined>();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadData = useCallback(async (opts?: { p?: number; ps?: number; kw?: string; status?: string; location?: string }) => {
    try {
      setLoading(true);
      const res = await candidateApi.list({
        page: opts?.p ?? page,
        pageSize: opts?.ps ?? pageSize,
        keyword: (opts?.kw ?? searchKeyword) || undefined,
        status: opts?.status ?? statusFilter,
        location: opts?.location ?? locationFilter
      });
      setData(res.list);
      setTotal(res.total);
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, searchKeyword, statusFilter, locationFilter, message]);

  useEffect(() => {
    loadData();
  }, [page, pageSize, searchKeyword, statusFilter, locationFilter]);

  const handleKeywordChange = (value: string) => {
    setKeyword(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearchKeyword(value);
      setPage(1);
    }, 300);
  };

  const handleStatusFilterChange = (value: string | undefined) => {
    setStatusFilter(value);
    setPage(1);
  };

  const handleLocationFilterChange = (value: string | undefined) => {
    setLocationFilter(value);
    setPage(1);
  };

  const handleReset = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setKeyword('');
    setSearchKeyword('');
    setStatusFilter(undefined);
    setLocationFilter(undefined);
    setPage(1);
  };

  const handleRowStatusChange = async (id: number, status: string) => {
    try {
      await candidateApi.updateStatus(id, status);
      message.success('状态已更新');
      loadData();
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await candidateApi.remove(id);
      message.success('已删除');
      loadData();
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const columns = [
    {
      title: '候选人',
      dataIndex: 'name',
      width: 120,
      fixed: 'left' as const,
      render: (text: string, record: Candidate) => (
        <Space>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #1677ff, #0052d9)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              fontWeight: 600
            }}
          >
            <UserOutlined />
          </div>
          <div>
            <div style={{ fontWeight: 500 }}>{text}</div>
            <div style={{ color: '#999', fontSize: 12 }}>
              {record.gender ? record.gender : ''} {record.age ? `${record.age}岁` : ''}
            </div>
          </div>
        </Space>
      )
    },
    {
      title: '联系方式',
      dataIndex: 'current_position',
      width: 200,
      render: (_: any, record: Candidate) => (
        <div>
          <div>{record.current_position || '-'}</div>
          <div style={{ color: '#999', fontSize: 12 }}>
          {record.current_company || '-'}
        </div>
        </div>
      )
    },
    {
      title: '学历 / 经验',
      width: 150,
      render: (_: any, record: Candidate) => (
        <Space direction="vertical" size={0}>
          <Tag color="purple">{record.education || '-'}</Tag>
          <span style={{ fontSize: 12, color: '#666' }}>
            {record.work_years ? `${record.work_years}年经验` : '应届'}
          </span>
        </Space>
      )
    },
    {
      title: '专业',
      dataIndex: 'major',
      width: 150,
      ellipsis: true
    },
    {
      title: '城市',
      dataIndex: 'location',
      width: 100
    },
    {
      title: '技能标签',
      dataIndex: 'skills',
      width: 240,
      render: (skills: string[]) => (
        <Space size={[4, 4]} wrap>
          {skills?.slice(0, 5).map((s, i) => (
            <Tag key={i} color="blue" style={{ margin: 2 }}>
              {s}
            </Tag>
          ))}
          {skills?.length > 5 && (
            <Tooltip title={skills.slice(5).join(', ')}>
              <Tag>
                +{skills.length - 5}
              </Tag>
            </Tooltip>
          )}
        </Space>
      )
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 140,
      render: (status: string, record: Candidate) => (
        <Select
          value={status}
          size="small"
          style={{ width: '100%' }}
          onChange={(v) => handleRowStatusChange(record.id, v)}
        >
          {STATUS_OPTIONS.map(s => (
            <Option key={s} value={s}>
              <Tag color={STATUS_COLORS[s]}>{s}</Tag>
            </Option>
          ))}
        </Select>
      )
    },
    {
      title: '操作',
      key: 'action',
      width: 180,
      fixed: 'right' as const,
      render: (_: any, record: Candidate) => (
        <Space size="small">
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/candidates/${record.id}`)}
          >
            详情
          </Button>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => navigate(`/candidates/${record.id}`)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确认删除该候选人？"
            description="删除后数据不可恢复"
            onConfirm={() => handleDelete(record.id)}
            okText="删除"
            okButtonProps={{ danger: true }}
          >
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      )
    }
  ];

  return (
    <div>
      <Card style={{ marginBottom: 16 }}>
      <Space wrap>
        <Input
          placeholder="搜索姓名/职位/技能"
          allowClear
          value={keyword}
          onChange={e => handleKeywordChange(e.target.value)}
          onClear={() => handleKeywordChange('')}
          style={{ width: 260 }}
          prefix={<SearchOutlined />}
          suffix={keyword && <SearchOutlined style={{ color: '#1677ff', cursor: 'pointer' }} onClick={() => { setSearchKeyword(keyword); setPage(1); }} />}
        />
        <Select
          placeholder="状态筛选"
          allowClear
          value={statusFilter}
          onChange={handleStatusFilterChange}
          style={{ width: 140 }}
        >
          {STATUS_OPTIONS.map(s => (
            <Option key={s} value={s}>{s}</Option>
          ))}
        </Select>
        <Select
          placeholder="城市"
          allowClear
          value={locationFilter}
          onChange={handleLocationFilterChange}
          style={{ width: 120 }}
        >
          <Option value="北京">北京</Option>
          <Option value="上海">上海</Option>
          <Option value="深圳">深圳</Option>
          <Option value="杭州">杭州</Option>
          <Option value="广州">广州</Option>
          <Option value="南京">南京</Option>
        </Select>
        <Button onClick={handleReset}>重置</Button>
        <div style={{ marginLeft: 'auto' }}>
          <Button type="primary" onClick={() => navigate('/upload')}>
            上传简历
          </Button>
        </div>
      </Space>
      </Card>

      <Card>
      <Table
        rowKey="id"
        columns={columns}
        dataSource={data}
        loading={loading}
        scroll={{ x: 1400 }}
        pagination={{
          current: page,
          pageSize,
          total,
          showSizeChanger: true,
          showQuickJumper: true,
          showTotal: (t, range) => `${range[0]}-${range[1]} 共 ${t} 条`,
          onChange: (p, ps) => { setPage(p); setPageSize(ps); }
        }}
      />
      </Card>
    </div>
  );
};

export default CandidateList;
