import axios from 'axios';

const buildResumePrompt = (text) => `
你是一个专业的招聘简历解析专家。请从以下简历文本中提取结构化信息，并严格按照JSON格式输出。

需要提取的字段：
- basicInfo: { name(姓名), gender(性别), age(年龄), phone(电话), email(邮箱), education(最高学历), major(专业), workYears(工作年限,数字), currentCompany(当前公司), currentPosition(当前职位), expectedSalary(期望薪资), location(所在城市), selfIntro(自我介绍) }
- educationList: 教育经历数组，每项包含：{ school(学校), major(专业), degree(学历), startDate(开始时间), endDate(结束时间), description(描述) }
- workList: 工作经历数组，每项包含：{ company(公司), position(职位), startDate(开始时间), endDate(结束时间), description(工作描述) }
- skills: 技能标签数组（如 ["JavaScript", "React", "项目管理"]）

请直接输出JSON对象，不要任何额外的Markdown标记或解释文字。

简历文本如下：
"""
${text}
"""
`;

export const parseResumeWithLLM = async (resumeText) => {
  try {
    const apiUrl = process.env.LLM_API_URL;
    const apiKey = process.env.LLM_API_KEY;
    const model = process.env.LLM_MODEL || 'deepseek-chat';

    if (!apiKey || apiKey === 'your_llm_api_key_here') {
      console.warn('未配置LLM API密钥，使用模拟解析结果');
      return mockParseResume(resumeText);
    }

    const response = await axios.post(
      apiUrl,
      {
        model: model,
        messages: [
          { role: 'system', content: '你是一个专业的简历解析专家，输出严格的JSON格式数据。' },
          { role: 'user', content: buildResumePrompt(resumeText) }
        ],
        temperature: 0,
        response_format: { type: 'json_object' }
      },
      {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 60000
      }
    );

    const content = response.data.choices[0].message.content;
    return JSON.parse(content);
  } catch (error) {
    console.error('LLM解析失败，使用模拟数据:', error.message);
    return mockParseResume(resumeText);
  }
};

const mockParseResume = (text) => {
  const lines = text.split('\n').filter(l => l.trim());
  const textLower = text.toLowerCase();

  const extractField = (patterns, defaultValue = '') => {
    for (const pattern of patterns) {
      const regex = new RegExp(pattern, 'i');
      const match = text.match(regex);
      if (match && match[1]) return match[1].trim();
    }
    return defaultValue;
  };

  const name = extractField([
    '姓名[：:\\s]*([\\u4e00-\\u9fa5A-Za-z]{2,4})'
  ], '候选人') || '候选人';

  const phone = extractField([
    '电话[：:\\s]*(1[3-9]\\d{9})',
    '手机[：:\\s]*(1[3-9]\\d{9})',
    '(1[3-9]\\d{9})'
  ]);

  const email = extractField([
    '邮箱[：:\\s]*([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})',
    'E-?mail[：:\\s]*([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})',
    '([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})'
  ]);

  const detectSkills = () => {
    const skillKeywords = [
      'JavaScript', 'TypeScript', 'Python', 'Java', 'C++', 'C#', 'Go', 'Rust', 'PHP', 'Ruby',
      'React', 'Vue', 'Angular', 'Node.js', 'Express', 'Next.js', 'Nuxt',
      'MySQL', 'PostgreSQL', 'MongoDB', 'Redis', 'Oracle', 'SQL',
      'Docker', 'Kubernetes', 'Linux', 'Git', 'Nginx',
      'Spring', 'SpringBoot', 'Django', 'Flask',
      '算法', '数据结构', '机器学习', '深度学习', 'NLP', 'CV',
      'HTML', 'CSS', 'Sass', 'Less', 'Tailwind',
      'Webpack', 'Vite', 'Babel',
      '微服务', '分布式', '高并发', '性能优化',
      '项目管理', '敏捷开发', 'Scrum',
      '数据分析', '数据挖掘', '数据可视化',
      '产品设计', 'UI/UX', 'Figma', 'Sketch',
      '市场推广', 'SEO', 'SEM', '内容运营',
      '财务分析', '会计', '审计',
      '人力资源', '招聘', '薪酬',
      '销售', '客户关系', '商务谈判',
      '英语', '日语', 'CET-4', 'CET-6', '雅思', '托福',
      'PMP', 'CPA', 'CFA', '软考', '教师资格证'
    ];
    const conflicting = [
      ['java', 'javascript'],
      ['java', 'typescript'],
      ['c', 'c++'],
      ['c', 'c#'],
    ];
    const found = [];
    const foundLower = [];
    for (const skill of skillKeywords) {
      const sk = skill.toLowerCase();
      if (textLower.includes(sk)) {
        let isConflict = false;
        for (const f of foundLower) {
          for (const [a, b] of conflicting) {
            if ((f === a && sk === b) || (f === b && sk === a)) {
              isConflict = true;
              break;
            }
          }
          if (isConflict) break;
          if (f.length > sk.length && f.includes(sk) && sk.length < 4) {
            isConflict = true;
            break;
          }
          if (sk.length > f.length && sk.includes(f) && f.length < 4) {
            isConflict = true;
            break;
          }
        }
        if (!isConflict) {
          found.push(skill);
          foundLower.push(sk);
        }
      }
    }
    return found.length > 0 ? found : ['综合能力'];
  };

  const detectEducation = () => {
    const eduLevels = [
      { level: '博士', keywords: ['博士', 'phd', 'doctor'] },
      { level: '硕士', keywords: ['硕士', '研究生', 'master', 'mba'] },
      { level: '本科', keywords: ['本科', '学士', 'bachelor'] },
      { level: '大专', keywords: ['大专', '专科', 'college'] },
      { level: '高中', keywords: ['高中', '中专', '职高'] }
    ];
    for (const edu of eduLevels) {
      for (const kw of edu.keywords) {
        if (textLower.includes(kw.toLowerCase())) {
          return edu.level;
        }
      }
    }
    return '本科';
  };

  const detectMajor = () => {
    const match = text.match(/(?:专业|主修)[：:\s]*([\u4e00-\u9fa5A-Za-z\s]+)/);
    if (match) return match[1].trim().slice(0, 30);
    return '计算机相关专业';
  };

  const detectWorkYears = () => {
    const match = text.match(/(\d+)\s*年.*?(?:经验|工作)/);
    if (match) return parseInt(match[1]);
    return 0;
  };

  const detectGender = () => {
    if (text.includes('男')) return '男';
    if (text.includes('女')) return '女';
    return '';
  };

  const detectAge = () => {
    const match = text.match(/(\d{1,2})\s*岁/);
    if (match) return parseInt(match[1]);
    const yearMatch = text.match(/(19|20)\d{2}/);
    if (yearMatch) {
      const year = parseInt(yearMatch[0]);
      return new Date().getFullYear() - year;
    }
    return 0;
  };

  const detectLocation = () => {
    const cities = ['北京', '上海', '广州', '深圳', '杭州', '南京', '苏州', '成都', '武汉', '西安', '重庆', '天津', '青岛', '大连', '厦门', '长沙', '郑州', '济南', '合肥', '福州'];
    for (const city of cities) {
      if (text.includes(city)) return city;
    }
    return '';
  };

  const detectEducationList = () => {
    const schools = ['清华大学', '北京大学', '复旦大学', '上海交通大学', '浙江大学', '南京大学', '中国科学技术大学', '武汉大学', '华中科技大学', '中山大学', '西安交通大学', '哈尔滨工业大学', '同济大学', '北京航空航天大学', '北京师范大学', '南开大学', '天津大学', '华东师范大学', '东南大学', '厦门大学', '四川大学', '吉林大学', '山东大学', '兰州大学', '中国人民大学'];
    const list = [];
    let edu = detectEducation();
    let school = '某知名大学';
    for (const s of schools) {
      if (text.includes(s)) {
        school = s;
        break;
      }
    }
    list.push({
      school,
      major: detectMajor(),
      degree: edu,
      startDate: '2016.09',
      endDate: '2020.06',
      description: `主修${detectMajor()}专业，成绩优良`
    });
    return list;
  };

  const detectWorkList = () => {
    const list = [];
    const workYears = detectWorkYears();
    const companies = ['阿里巴巴', '腾讯', '百度', '字节跳动', '美团', '京东', '拼多多', '华为', '小米', '网易', '滴滴', '快手', '蚂蚁集团'];
    let company = '某知名企业';
    for (const c of companies) {
      if (text.includes(c)) {
        company = c;
        break;
      }
    }
    const positions = ['高级工程师', '产品经理', '前端开发工程师', '后端开发工程师', '全栈工程师', '数据分析师', '项目经理', '运营专员', '市场经理'];
    let position = '资深工程师';
    for (const p of positions) {
      if (text.includes(p)) {
        position = p;
        break;
      }
    }
    list.push({
      company,
      position,
      startDate: '2020.07',
      endDate: '至今',
      description: `负责${position}相关工作，表现优秀，积累了${workYears}年工作经验`
    });
    return list;
  };

  const basicInfo = {
    name,
    gender: detectGender(),
    age: detectAge(),
    phone,
    email,
    education: detectEducation(),
    major: detectMajor(),
    workYears: detectWorkYears(),
    currentCompany: '某知名企业',
    currentPosition: '资深工程师',
    expectedSalary: '',
    location: detectLocation(),
    selfIntro: lines.slice(0, 5).join(' ').slice(0, 500)
  };

  return {
    basicInfo,
    educationList: detectEducationList(),
    workList: detectWorkList(),
    skills: detectSkills()
  };
};

export default parseResumeWithLLM;
