import { useState, useEffect, useRef } from 'react';
import {
  Form,
  Input,
  Button,
  Card,
  Row,
  Col,
  InputNumber,
  Upload,
  message,
  Spin,
  Tag,
  Divider,
  Space,
  Modal,
  List,
  Steps,
  App as AntdApp
} from 'antd';
import {
  InboxOutlined,
  SaveOutlined,
  PlusOutlined,
  DeleteOutlined,
  EditOutlined,
  CheckCircleOutlined
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { candidateApi } from '../services/api';
import type { BasicInfo, EducationItem, ParsedResume, WorkItem } from '../types';

const { Dragger } = Upload;
const { TextArea } = Input;
const { Step } = Steps;

const CandidateUpload = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { message: msgApi } = AntdApp.useApp();
  const [form] = Form.useForm();
  const [currentStep, setCurrentStep] = useState(0);
  const [parsedData, setParsedData] = useState<ParsedResume | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [candidateId, setCandidateId] = useState<number | null>(null);
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [educationList, setEducationList] = useState<EducationItem[]>([]);
  const [workList, setWorkList] = useState<WorkItem[]>([]);
  const [eduModalOpen, setEduModalOpen] = useState(false);
  const [workModalOpen, setWorkModalOpen] = useState(false);
  const [editingEduIndex, setEditingEduIndex] = useState<number | null>(null);
  const [editingWorkIndex, setEditingWorkIndex] = useState<number | null>(null);
  const [eduForm] = Form.useForm();
  const [workForm] = Form.useForm();
  const uploadedFile = useRef<File | null>(null);

  useEffect(() => {
    if (id) {
      loadCandidate(parseInt(id));
    }
  }, [id]);

  const loadCandidate = async (candId: number) => {
    try {
      setLoading(true);
      const data = await candidateApi.get(candId);
      setCandidateId(candId);
      setCurrentStep(2);
      const basic: BasicInfo = {
        name: data.name,
        gender: data.gender,
        age: data.age,
        phone: data.phone,
        email: data.email,
        education: data.education,
        major: data.major,
        workYears: data.work_years,
        currentCompany: data.current_company,
        currentPosition: data.current_position,
        expectedSalary: data.expected_salary,
        location: data.location,
        selfIntro: data.self_intro
      };
      setParsedData({
        basicInfo: basic,
        educationList: data.education_list || [],
        workList: data.work_list || [],
        skills: data.skills || []
      });
      form.setFieldsValue(basic);
      setSkills(data.skills || []);
      setEducationList(data.education_list || []);
      setWorkList(data.work_list || []);
    } catch (error) {
      msgApi.error('加载候选人失败');
    } finally {
      setLoading(false);
    }
  };

  const customRequest = async (options: any) => {
    const { file, onSuccess, onError } = options;
    uploadedFile.current = file;
    try {
      setUploading(true);
      const result = await candidateApi.upload(file);
      setCandidateId(result.id);
      setParsedData(result.parsedData);
      form.setFieldsValue(result.parsedData.basicInfo);
      setSkills(result.parsedData.skills || []);
      setEducationList(result.parsedData.educationList || []);
      setWorkList(result.parsedData.workList || []);
      setCurrentStep(1);
      msgApi.success('简历解析成功，请确认信息无误后保存');
      onSuccess?.(result);
    } catch (error: any) {
      msgApi.error(error.message || '简历上传解析失败');
      onError?.(error);
    } finally {
      setUploading(false);
    }
  };

  const handleAddSkill = () => {
    const trimmed = skillInput.trim();
    if (trimmed && !skills.includes(trimmed)) {
      setSkills([...skills, trimmed]);
    }
    setSkillInput('');
  };

  const handleRemoveSkill = (skill: string) => {
    setSkills(skills.filter(s => s !== skill));
  };

  const openEduModal = (index?: number) => {
    if (index !== undefined) {
      setEditingEduIndex(index);
      eduForm.setFieldsValue(educationList[index]);
    } else {
      setEditingEduIndex(null);
      eduForm.resetFields();
    }
    setEduModalOpen(true);
  };

  const saveEducation = async () => {
    try {
      const values = await eduForm.validateFields();
      if (editingEduIndex !== null) {
        const list = [...educationList];
        list[editingEduIndex] = values;
        setEducationList(list);
      } else {
        setEducationList([...educationList, values]);
      }
      setEduModalOpen(false);
      eduForm.resetFields();
    } catch {}
  };

  const removeEducation = (index: number) => {
    setEducationList(educationList.filter((_, i) => i !== index));
  };

  const openWorkModal = (index?: number) => {
    if (index !== undefined) {
      setEditingWorkIndex(index);
      workForm.setFieldsValue(workList[index]);
    } else {
      setEditingWorkIndex(null);
      workForm.resetFields();
    }
    setWorkModalOpen(true);
  };

  const saveWork = async () => {
    try {
      const values = await workForm.validateFields();
      if (editingWorkIndex !== null) {
        const list = [...workList];
        list[editingWorkIndex] = values;
        setWorkList(list);
      } else {
        setWorkList([...workList, values]);
      }
      setWorkModalOpen(false);
      workForm.resetFields();
    } catch {}
  };

  const removeWork = (index: number) => {
    setWorkList(workList.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    try {
      const basicValues = await form.validateFields();
      if (!candidateId) {
        msgApi.warning('请先上传简历');
        return;
      }

      setLoading(true);
      await candidateApi.update(candidateId, {
        name: basicValues.name,
        gender: basicValues.gender,
        age: basicValues.age,
        phone: basicValues.phone,
        email: basicValues.email,
        education: basicValues.education,
        major: basicValues.major,
        work_years: basicValues.workYears,
        current_company: basicValues.currentCompany,
        current_position: basicValues.currentPosition,
        expected_salary: basicValues.expectedSalary,
        location: basicValues.location,
        self_intro: basicValues.selfIntro,
        skills,
        education_list: educationList,
        work_list: workList
      });

      setCurrentStep(2);
      msgApi.success('信息保存成功！');
      setTimeout(() => {
        navigate('/candidates');
      }, 1500);
    } catch (error: any) {
      msgApi.error(error.message || '保存失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <Steps current={currentStep} style={{ marginBottom: 32 }}>
        <Step title="上传简历" description="上传PDF/Word格式简历" />
        <Step title="确认编辑" description="核对并完善解析结果" />
        <Step title="完成入库" description="信息保存至候选人库" icon={<CheckCircleOutlined />} />
      </Steps>

      {loading && (
        <div style={{ textAlign: 'center', padding: 40 }}>
          <Spin size="large" />
        </div>
      )}

      {!loading && currentStep === 0 && (
        <Card>
          <Dragger
            name="resume"
            multiple={false}
            accept=".pdf,.docx,.doc,.txt"
            customRequest={customRequest}
            showUploadList={false}
            disabled={uploading}
            style={{ padding: '20px 0' }}
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined style={{ fontSize: 48, color: '#1677ff' }} />
            </p>
            <p className="ant-upload-text" style={{ fontSize: 18, marginTop: 16 }}>
              {uploading ? '简历正在解析中，请稍候...' : '点击或拖拽文件到此处上传简历'}
            </p>
            <p className="ant-upload-hint" style={{ color: '#999', marginTop: 8 }}>
              支持 PDF、Word (docx/doc)、TXT 格式，单个文件不超过 20MB
            </p>
            {uploading && (
              <div style={{ marginTop: 24 }}>
                <Spin size="large" />
              </div>
            )}
          </Dragger>
        </Card>
      )}

      {!loading && currentStep >= 1 && parsedData && (
        <div>
          <Card title={<span className="section-title">基本信息</span>} style={{ marginBottom: 16 }}>
            <Form
              form={form}
              layout="vertical"
              initialValues={parsedData.basicInfo}
            >
              <Row gutter={24}>
                <Col xs={24} sm={12} md={6}>
                  <Form.Item label="姓名" name="name" rules={[{ required: true, message: '请输入姓名' }]}>
                    <Input placeholder="请输入姓名" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                  <Form.Item label="性别" name="gender">
                    <Input placeholder="男/女" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                  <Form.Item label="年龄" name="age">
                    <InputNumber min={16} max={70} style={{ width: '100%' }} placeholder="岁" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                  <Form.Item label="电话" name="phone">
                    <Input placeholder="手机号" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                  <Form.Item label="所在城市" name="location">
                    <Input placeholder="如：北京" />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={24}>
                <Col xs={24} sm={12} md={8}>
                  <Form.Item label="邮箱" name="email">
                    <Input placeholder="email@example.com" />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                  <Form.Item label="最高学历" name="education">
                    <Input placeholder="本科/硕士/..." />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={6}>
                  <Form.Item label="专业" name="major">
                    <Input placeholder="计算机/金融/..." />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={4}>
                  <Form.Item label="工作年限" name="workYears">
                    <InputNumber min={0} style={{ width: '100%' }} addonAfter="年" />
                  </Form.Item>
                </Col>
              </Row>
              <Row gutter={24}>
                <Col xs={24} sm={12} md={8}>
                  <Form.Item label="当前公司" name="currentCompany">
                    <Input />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                  <Form.Item label="当前职位" name="currentPosition">
                    <Input />
                  </Form.Item>
                </Col>
                <Col xs={24} sm={12} md={8}>
                  <Form.Item label="期望薪资" name="expectedSalary">
                    <Input placeholder="如 20-30K" />
                  </Form.Item>
                </Col>
              </Row>
              <Row>
                <Col span={24}>
                  <Form.Item label="自我介绍" name="selfIntro">
                    <TextArea rows={3} placeholder="候选人的自我介绍或个人评价" />
                  </Form.Item>
                </Col>
              </Row>
            </Form>
          </Card>

          <Card
            title={<span className="section-title">技能标签</span>}
            style={{ marginBottom: 16 }}
            extra={
              <Space.Compact style={{ width: 300 }}>
                <Input
                  value={skillInput}
                  onChange={e => setSkillInput(e.target.value)}
                  onPressEnter={handleAddSkill}
                  placeholder="输入技能，回车添加"
                />
                <Button onClick={handleAddSkill} type="primary" icon={<PlusOutlined />}>添加</Button>
              </Space.Compact>
            }
          >
            {skills.length === 0 ? (
              <div style={{ color: '#999', padding: '16px 0' }}>暂无技能，请输入技能标签后点击添加</div>
            ) : (
              <Space size={[8, 8]} wrap>
                {skills.map((skill, idx) => (
                  <Tag
                    key={idx}
                    color="blue"
                    closable
                    onClose={() => handleRemoveSkill(skill)}
                    style={{ padding: '4px 12px', fontSize: 13 }}
                  >
                    {skill}
                  </Tag>
                ))}
              </Space>
            )}
          </Card>

          <Card
            title={<span className="section-title">教育经历</span>}
            style={{ marginBottom: 16 }}
            extra={
              <Button type="primary" icon={<PlusOutlined />} onClick={() => openEduModal()}>
                添加教育经历
              </Button>
            }
          >
            {educationList.length === 0 ? (
              <div style={{ color: '#999', padding: '16px 0' }}>暂无教育经历</div>
            ) : (
              <List
                dataSource={educationList}
                renderItem={(item, index) => (
                  <List.Item
                    key={index}
                    actions={[
                      <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openEduModal(index)}>编辑</Button>,
                      <Button type="link" size="small" danger icon={<DeleteOutlined />} onClick={() => removeEducation(index)}>删除</Button>
                    ]}
                  >
                    <List.Item.Meta
                      title={
                        <Space>
                          <strong>{item.school}</strong>
                          <Tag color="purple">{item.degree}</Tag>
                          <span style={{ color: '#666' }}>{item.major}</span>
                        </Space>
                      }
                      description={
                        <div>
                          <div style={{ color: '#999' }}>{item.startDate} - {item.endDate}</div>
                          {item.description && <div style={{ marginTop: 4 }}>{item.description}</div>}
                        </div>
                      }
                    />
                  </List.Item>
                )}
              />
            )}
          </Card>

          <Card
            title={<span className="section-title">工作经历</span>}
            style={{ marginBottom: 16 }}
            extra={
              <Button type="primary" icon={<PlusOutlined />} onClick={() => openWorkModal()}>
                添加工作经历
              </Button>
            }
          >
            {workList.length === 0 ? (
              <div style={{ color: '#999', padding: '16px 0' }}>暂无工作经历</div>
            ) : (
              <List
                dataSource={workList}
                renderItem={(item, index) => (
                  <List.Item
                    key={index}
                    actions={[
                      <Button type="link" size="small" icon={<EditOutlined />} onClick={() => openWorkModal(index)}>编辑</Button>,
                      <Button type="link" size="small" danger icon={<DeleteOutlined />} onClick={() => removeWork(index)}>删除</Button>
                    ]}
                  >
                    <List.Item.Meta
                      title={
                        <Space>
                          <strong>{item.company}</strong>
                          <Tag color="blue">{item.position}</Tag>
                        </Space>
                      }
                      description={
                        <div>
                          <div style={{ color: '#999' }}>{item.startDate} - {item.endDate}</div>
                          {item.description && <div style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{item.description}</div>}
                        </div>
                      }
                    />
                  </List.Item>
                )}
              />
            )}
          </Card>

          <Divider />

          <div style={{ textAlign: 'center' }}>
            <Space>
              <Button size="large" onClick={() => navigate('/upload')}>
                重新上传
              </Button>
              <Button
                type="primary"
                size="large"
                icon={<SaveOutlined />}
                onClick={handleSave}
                loading={loading}
              >
                确认并保存到候选人库
              </Button>
            </Space>
          </div>
        </div>
      )}

      <Modal
        title={editingEduIndex !== null ? '编辑教育经历' : '添加教育经历'}
        open={eduModalOpen}
        onOk={saveEducation}
        onCancel={() => setEduModalOpen(false)}
        okText="保存"
        width={600}
      >
        <Form form={eduForm} layout="vertical">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="学校" name="school" rules={[{ required: true, message: '请输入学校名称' }]}>
                <Input placeholder="例如：清华大学" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="学历" name="degree" rules={[{ required: true, message: '请输入学历' }]}>
                <Input placeholder="本科/硕士/博士" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={24}>
              <Form.Item label="专业" name="major" rules={[{ required: true, message: '请输入专业' }]}>
                <Input placeholder="例如：计算机科学与技术" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="开始时间" name="startDate">
                <Input placeholder="例如：2016.09" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="结束时间" name="endDate">
                <Input placeholder="例如：2020.06" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item label="描述" name="description">
            <TextArea rows={3} placeholder="主修课程、获奖情况、GPA等" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={editingWorkIndex !== null ? '编辑工作经历' : '添加工作经历'}
        open={workModalOpen}
        onOk={saveWork}
        onCancel={() => setWorkModalOpen(false)}
        okText="保存"
        width={600}
      >
        <Form form={workForm} layout="vertical">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="公司" name="company" rules={[{ required: true, message: '请输入公司名称' }]}>
                <Input placeholder="例如：阿里巴巴" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="职位" name="position" rules={[{ required: true, message: '请输入职位' }]}>
                <Input placeholder="例如：高级前端工程师" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="开始时间" name="startDate">
                <Input placeholder="例如：2020.07" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="结束时间" name="endDate">
                <Input placeholder="例如：至今" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item label="工作描述" name="description">
            <TextArea rows={5} placeholder="主要职责、项目经验、业绩成果等" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default CandidateUpload;
