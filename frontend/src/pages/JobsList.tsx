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
  App as AntdApp
} from 'antd';
import {
  SearchOutlined,
  EditOutlined,
  DeleteOutlined,
  EyeOutlined,
  PlusOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { jobApi, matchApi } from '../services/api';
import type { Job } from '../types';
import dayjs from 'dayjs';

const { Option } = Select;

const JobsList = () => {
  const navigate = useNavigate();
  const { message } = AntdApp.useApp();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<Job[]>([]);
  const [candidateCounts, setCandidateCounts] = useState<Record<number, number>>({});
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [keyword, setKeyword] = useState('');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [locationFilter, setLocationFilter] = useState<string | undefined>();
  const [departmentFilter, setDepartmentFilter] = useState<string | undefined>();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await jobApi.list({
        page, pageSize,
        keyword: searchKeyword || undefined,
        location: locationFilter,
        department: departmentFilter
      });
      setData(res.list);
      setTotal(res.total);

      const counts: Record<number, number> = {};
      for (const job of res.list) {
        try {
          const matchRes = await matchApi.getMatchesByJob(job.id, { page: 1, pageSize: 1 });
          counts[job.id] = matchRes.total || 0;
        } catch (e) {
          counts[job.id] = 0;
        }
      }
      setCandidateCounts(counts);
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, searchKeyword, locationFilter, departmentFilter, message]);

  useEffect(() => {
    loadData();
  }, [page, pageSize, searchKeyword, locationFilter, departmentFilter]);

  const handleKeywordChange = (value: string) => {
    setKeyword(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setSearchKeyword(value);
      setPage(1);
    }, 300);
  };

  const handleLocationFilterChange = (value: string | undefined) => {
    setLocationFilter(value);
    setPage(1);
  };

  const handleDepartmentFilterChange = (value: string | undefined) => {
    setDepartmentFilter(value);
    setPage(1);
  };

  const handleReset = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setKeyword('');
    setSearchKeyword('');
    setLocationFilter(undefined);
    setDepartmentFilter(undefined);
    setPage(1);
  };

  const handleDelete = async (id: number) => {
    try {
      await jobApi.remove(id);
      message.success('已删除');
      loadData();
    } catch (error: any) {
      message.error(error.message);
    }
  };

  const columns = [
    {
      title: '岗位名称',
      dataIndex: 'title',
      width: 220,
      fixed: 'left' as const,
      render: (text: string, record: Job) => (
        <div onClick={() => navigate(`/jobs/${record.id}`)} style={{ cursor: 'pointer' }}>
          <div style={{ fontWeight: 500, color: '#1677ff' }}>{text}</div>
          <div style={{ color: '#999', fontSize: 12, marginTop: 4 }}>{record.department || '-'}</div>
        </div>
      )
    },
    {
      title: '工作地点',
      dataIndex: 'location',
      width: 100,
      render: (v: string) => v ? <Tag color="geekblue">{v}</Tag> : '-'
    },
    {
      title: '薪资范围',
      dataIndex: 'salary',
      width: 120,
      render: (v: string) => v ? <Tag color="red" style={{ fontSize: 13, fontWeight: 500 }}>{v}</Tag> : '-'
    },
    {
      title: '经验要求',
      dataIndex: 'experience_required',
      width: 130,
      render: (v: string) => v || '-'
    },
    {
      title: '学历要求',
      dataIndex: 'education_required',
      width: 110,
      render: (v: string) => v ? <Tag color="purple">{v}</Tag> : '-'
    },
    {
      title: '技能要求',
      dataIndex: 'skills_required',
      width: 220,
      render: (skills: string[]) => (
        <Space size={[4, 4]} wrap>
          {skills?.slice(0, 4).map((s, i) => (
            <Tag key={i} color="blue" style={{ margin: 2 }}>{s}</Tag>
          ))}
          {skills?.length > 4 && <Tag>+{skills.length - 4}</Tag>}
        </Space>
      )
    },
    {
      title: '匹配候选人',
      dataIndex: 'id',
      width: 110,
      render: (id: number) => {
        const count = candidateCounts[id] || 0;
        return (
          <Tag color={count > 0 ? 'green' : 'default'} style={{ fontSize: 13 }}>
            {count > 0 ? `${count} 人` : '暂无'}
          </Tag>
        );
      }
    },
    {
      title: '发布时间',
      dataIndex: 'created_at',
      width: 130,
      render: (v: string) => dayjs(v).format('YYYY-MM-DD HH:mm')
    },
    {
      title: '操作',
      key: 'action',
      width: 180,
      fixed: 'right' as const,
      render: (_: any, record: Job) => (
        <Space size="small">
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => navigate(`/jobs/${record.id}`)}
          >
            匹配
          </Button>
          <Button
            type="link"
            size="small"
            icon={<EditOutlined />}
            onClick={() => navigate(`/jobs/${record.id}/edit`)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确认删除该岗位？"
            description="删除后相关匹配数据将丢失"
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
            placeholder="搜索岗位名称/职责/要求"
            allowClear
            value={keyword}
            onChange={e => handleKeywordChange(e.target.value)}
            onClear={() => handleKeywordChange('')}
            style={{ width: 280 }}
            prefix={<SearchOutlined />}
            suffix={keyword && <SearchOutlined style={{ color: '#1677ff', cursor: 'pointer' }} onClick={() => { setSearchKeyword(keyword); setPage(1); }} />}
          />
          <Select
            placeholder="工作地点"
            allowClear
            value={locationFilter}
            onChange={handleLocationFilterChange}
            style={{ width: 140 }}
          >
            <Option value="北京">北京</Option>
            <Option value="上海">上海</Option>
            <Option value="深圳">深圳</Option>
            <Option value="杭州">杭州</Option>
            <Option value="广州">广州</Option>
            <Option value="南京">南京</Option>
            <Option value="成都">成都</Option>
          </Select>
          <Select
            placeholder="部门"
            allowClear
            value={departmentFilter}
            onChange={handleDepartmentFilterChange}
            style={{ width: 160 }}
          >
            <Option value="技术部">技术部</Option>
            <Option value="产品部">产品部</Option>
            <Option value="运营部">运营部</Option>
            <Option value="市场部">市场部</Option>
            <Option value="人力资源部">人力资源部</Option>
            <Option value="财务部">财务部</Option>
          </Select>
          <Button onClick={handleReset}>重置</Button>
          <div style={{ marginLeft: 'auto' }}>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate('/jobs/new')}>
              发布新岗位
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

export default JobsList;
