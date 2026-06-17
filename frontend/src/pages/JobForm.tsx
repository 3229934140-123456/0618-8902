import { useState, useEffect } from 'react';
import {
  Form,
  Input,
  Button,
  Card,
  Row,
  Col,
  Space,
  Tag,
  App as AntdApp,
  Divider,
  Select
} from 'antd';
import { SaveOutlined, PlusOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { jobApi } from '../services/api';
import type { Job } from '../types';

const { TextArea } = Input;
const { Option } = Select;

const SkillTagInput = ({
  value = [],
  onChange
}: {
  value?: string[];
  onChange?: (v: string[]) => void;
}) => {
  const [inputValue, setInputValue] = useState('');

  const handleAdd = () => {
    const trimmed = inputValue.trim();
    if (trimmed && !value.includes(trimmed)) {
      onChange?.([...value, trimmed]);
    }
    setInputValue('');
  };

  const handleClose = (removed: string) => {
    onChange?.(value.filter(v => v !== removed));
  };

  const handleInputKeydown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleAdd();
    }
  };

  return (
    <Space wrap size={[8, 8]}>
      {value.map((item, index) => (
        <Tag
          key={index}
          color="blue"
          closable
          onClose={() => handleClose(item)}
          style={{ padding: '4px 12px', fontSize: 13 }}
        >
          {item}
        </Tag>
      ))}
      <Input
        size="small"
        style={{ width: 200 }}
        placeholder="输入技能，回车添加"
        value={inputValue}
        onChange={e => setInputValue(e.target.value)}
        onKeyDown={handleInputKeydown}
        suffix={
          <Button
            type="link"
            size="small"
            icon={<PlusOutlined />}
            onClick={handleAdd}
          />
        }
      />
    </Space>
  );
};

const JobForm = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const { message } = AntdApp.useApp();
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isEdit) {
      loadJob();
    }
  }, [id]);

  const loadJob = async () => {
    try {
      setLoading(true);
      const job: Job = await jobApi.get(parseInt(id!));
      form.setFieldsValue({
        title: job.title,
        department: job.department,
        location: job.location,
        salary: job.salary,
        experience_required: job.experience_required,
        education_required: job.education_required,
        description: job.description,
        requirements: job.requirements,
        benefits: job.benefits,
        skills_required: job.skills_required || []
      });
    } catch (error: any) {
      message.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);
      if (isEdit) {
        await jobApi.update(parseInt(id!), values);
        message.success('岗位更新成功');
      } else {
        const res = await jobApi.create(values);
        message.success('岗位发布成功');
        navigate(`/jobs/${res.id}`);
        return;
      }
      navigate(-1);
    } catch (error: any) {
      if (error?.errorFields) {
        // 表单校验错误，不需要提示
        return;
      }
      message.error(error.message || '提交失败');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      <div style={{ marginBottom: 24 }}>
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate(-1)}
          style={{ marginBottom: 16 }}
        >
          返回
        </Button>
        <h2 style={{ margin: 0 }}>{isEdit ? '编辑岗位' : '发布新岗位'}</h2>
      </div>

      <Form
        form={form}
        layout="vertical"
        initialValues={{ skills_required: [] }}
      >
        <Card title={<span className="section-title">基本信息</span>} style={{ marginBottom: 16 }} loading={loading}>
          <Row gutter={24}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item
                label="岗位名称"
                name="title"
                rules={[{ required: true, message: '请输入岗位名称' }]}
              >
                <Input placeholder="如：高级前端工程师" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item label="所属部门" name="department">
                <Input placeholder="如：技术部" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item
                label="工作地点"
                name="location"
                rules={[{ required: true, message: '请输入工作地点' }]}
              >
                <Input placeholder="如：北京" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={24}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item label="薪资范围" name="salary">
                <Input placeholder="如：25-40K·14薪" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item label="经验要求" name="experience_required">
                <Select placeholder="请选择经验要求" allowClear>
                  <Option value="不限">不限</Option>
                  <Option value="应届毕业生">应届毕业生</Option>
                  <Option value="1年以内">1年以内</Option>
                  <Option value="1-3年">1-3年</Option>
                  <Option value="3-5年">3-5年</Option>
                  <Option value="5-10年">5-10年</Option>
                  <Option value="10年以上">10年以上</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={12} md={8}>
              <Form.Item label="学历要求" name="education_required">
                <Select placeholder="请选择学历要求" allowClear>
                  <Option value="不限">不限</Option>
                  <Option value="大专">大专</Option>
                  <Option value="本科">本科</Option>
                  <Option value="硕士">硕士</Option>
                  <Option value="博士">博士</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>
        </Card>

        <Card
          title={<span className="section-title">技能要求</span>}
          style={{ marginBottom: 16 }}
          loading={loading}
          extra={<span style={{ color: '#999', fontSize: 12 }}>用于精确计算候选人技能匹配度</span>}
        >
          <Form.Item name="skills_required" valuePropName="children" noStyle>
            <SkillTagInput />
          </Form.Item>
        </Card>

        <Card title={<span className="section-title">岗位职责</span>} style={{ marginBottom: 16 }} loading={loading}>
          <Form.Item
            name="description"
            rules={[{ required: true, message: '请输入岗位职责' }]}
          >
            <TextArea
              rows={6}
              placeholder="请详细描述该岗位的主要职责，例如：&#10;1. 负责公司核心产品的前端开发工作&#10;2. 参与技术方案设计和代码评审&#10;3. 与产品、设计、后端紧密配合，确保项目高质量交付"
            />
          </Form.Item>
        </Card>

        <Card title={<span className="section-title">任职要求</span>} style={{ marginBottom: 16 }} loading={loading}>
          <Form.Item
            name="requirements"
            rules={[{ required: true, message: '请输入任职要求' }]}
          >
            <TextArea
              rows={6}
              placeholder="请详细描述任职要求，例如：&#10;1. 本科及以上学历，计算机相关专业优先&#10;2. 3年以上前端开发经验，精通 React/Vue 等框架&#10;3. 具备良好的代码风格和工程化意识"
            />
          </Form.Item>
        </Card>

        <Card title={<span className="section-title">福利待遇</span>} style={{ marginBottom: 24 }} loading={loading}>
          <Form.Item name="benefits">
            <TextArea
              rows={4}
              placeholder="如：五险一金、补充医疗、年终奖、弹性工作、定期团建、带薪年假等"
            />
          </Form.Item>
        </Card>

        <Divider />

        <div style={{ textAlign: 'center' }}>
          <Space size="large">
            <Button size="large" onClick={() => navigate(-1)}>
              取消
            </Button>
            <Button
              type="primary"
              size="large"
              icon={<SaveOutlined />}
              loading={submitting}
              onClick={handleSubmit}
            >
              {isEdit ? '保存修改' : '立即发布'}
            </Button>
          </Space>
        </div>
      </Form>
    </div>
  );
};

export default JobForm;
