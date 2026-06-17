import 'dotenv/config';
import db from './database.js';
import { getEmbedding, buildCandidateText, buildJobText, calculateMatchScore } from './services/embeddingService.js';

const sampleCandidates = [
  {
    name: '张明远',
    gender: '男',
    age: 28,
    phone: '13800138001',
    email: 'zhangmy@example.com',
    education: '本科',
    major: '计算机科学与技术',
    work_years: 5,
    current_company: '字节跳动',
    current_position: '高级前端工程师',
    expected_salary: '35-50K',
    location: '北京',
    self_intro: '5年前端开发经验，精通React生态，熟悉TypeScript、Vite等现代前端工程化工具链。主导过多个千万级用户产品的前端架构设计，具备良好的团队协作能力和项目管理经验。',
    skills: ['JavaScript', 'TypeScript', 'React', 'Vue', 'Node.js', 'Webpack', 'Vite', 'HTML', 'CSS', 'Git', 'Linux', '性能优化', '微前端'],
    education_list: [
      { school: '北京邮电大学', major: '计算机科学与技术', degree: '本科', startDate: '2014.09', endDate: '2018.06', description: '主修计算机科学，GPA 3.8/4.0，校级优秀毕业生' }
    ],
    work_list: [
      { company: '字节跳动', position: '高级前端工程师', startDate: '2021.07', endDate: '至今', description: '负责抖音电商核心交易链路前端开发\n主导微前端架构升级，提升团队开发效率40%\n优化首屏加载性能，LCP从3.2s降至1.8s' },
      { company: '阿里巴巴', position: '前端工程师', startDate: '2018.07', endDate: '2021.06', description: '参与淘宝营销中台前端开发\n搭建低代码配置平台，支持千级活动页面快速上线' }
    ]
  },
  {
    name: '李思涵',
    gender: '女',
    age: 26,
    phone: '13900139002',
    email: 'lisihan@example.com',
    education: '硕士',
    major: '软件工程',
    work_years: 3,
    current_company: '腾讯',
    current_position: '前端开发工程师',
    expected_salary: '28-40K',
    location: '深圳',
    self_intro: '硕士毕业于华中科技大学，3年React开发经验。对前端性能优化、用户体验有深入研究，热爱技术分享，多次在内部技术大会做主题分享。',
    skills: ['JavaScript', 'TypeScript', 'React', 'Next.js', 'CSS', 'Sass', 'Node.js', 'MySQL', '性能优化', 'Webpack', 'Jest', '英语'],
    education_list: [
      { school: '华中科技大学', major: '软件工程', degree: '硕士', startDate: '2016.09', endDate: '2021.06', description: '软件工程本硕连读，研究方向：Web前端性能优化' }
    ],
    work_list: [
      { company: '腾讯', position: '前端开发工程师', startDate: '2021.07', endDate: '至今', description: '负责微信小程序核心模块开发\n优化包体积，首包减少30%\n推动TypeScript覆盖率从60%提升至95%' }
    ]
  },
  {
    name: '王建华',
    gender: '男',
    age: 30,
    phone: '13700137003',
    email: 'wangjh@example.com',
    education: '本科',
    major: '电子信息工程',
    work_years: 7,
    current_company: '美团',
    current_position: '全栈工程师',
    expected_salary: '40-60K',
    location: '北京',
    self_intro: '7年互联网全栈开发经验，前后端技术栈全面。曾负责过亿级流量系统的设计与开发，擅长高并发、分布式架构。',
    skills: ['Java', 'SpringBoot', 'MySQL', 'Redis', 'JavaScript', 'Vue', 'Node.js', 'Docker', 'Kubernetes', 'Linux', 'Nginx', '微服务', '分布式', '高并发', 'MQ'],
    education_list: [
      { school: '西安电子科技大学', major: '电子信息工程', degree: '本科', startDate: '2013.09', endDate: '2017.06', description: '主修电子信息工程，辅修计算机科学' }
    ],
    work_list: [
      { company: '美团', position: '全栈工程师', startDate: '2020.03', endDate: '至今', description: '负责外卖订单系统核心链路设计开发\n支持日均千万级订单，系统可用性99.99%' },
      { company: '京东', position: '后端开发工程师', startDate: '2017.07', endDate: '2020.02', description: '参与京东商城商品中心系统开发' }
    ]
  },
  {
    name: '陈雨晴',
    gender: '女',
    age: 24,
    phone: '13600136004',
    email: 'chenyq@example.com',
    education: '本科',
    major: '数据科学',
    work_years: 1,
    current_company: '拼多多',
    current_position: '数据分析师',
    expected_salary: '20-30K',
    location: '上海',
    self_intro: '统计学专业背景，具备扎实的数据分析和数据建模能力。熟练使用Python、SQL进行数据清洗、分析和可视化，有互联网大厂实习经历。',
    skills: ['Python', 'SQL', '数据分析', '数据挖掘', '数据可视化', 'Excel', 'MySQL', '机器学习', 'Tableau', '统计学', '英语', 'CET-6'],
    education_list: [
      { school: '复旦大学', major: '数据科学与大数据技术', degree: '本科', startDate: '2018.09', endDate: '2022.06', description: '数据科学专业，GPA 3.7/4.0，国家奖学金获得者' }
    ],
    work_list: [
      { company: '拼多多', position: '数据分析师', startDate: '2022.07', endDate: '至今', description: '负责电商业务数据分析与用户增长策略\n搭建核心业务数据看板，支持决策分析' }
    ]
  },
  {
    name: '刘大伟',
    gender: '男',
    age: 32,
    phone: '13500135005',
    email: 'liudw@example.com',
    education: '硕士',
    major: '计算机应用',
    work_years: 8,
    current_company: '华为',
    current_position: '后端技术专家',
    expected_salary: '50-80K',
    location: '深圳',
    self_intro: '8年后端研发经验，精通Java生态和分布式系统设计。主导过多个千万级用户系统的架构设计与开发，有丰富的团队管理经验。',
    skills: ['Java', 'Spring', 'SpringBoot', 'MySQL', 'PostgreSQL', 'MongoDB', 'Redis', 'Elasticsearch', 'RabbitMQ', 'Kafka', '微服务', '分布式', '高并发', 'Docker', 'Kubernetes', 'Linux', 'Git', '算法', '数据结构'],
    education_list: [
      { school: '浙江大学', major: '计算机应用技术', degree: '硕士', startDate: '2013.09', endDate: '2016.06', description: '研究方向：分布式数据库系统' },
      { school: '武汉大学', major: '软件工程', degree: '本科', startDate: '2009.09', endDate: '2013.06', description: '软件工程学士' }
    ],
    work_list: [
      { company: '华为', position: '后端技术专家', startDate: '2020.01', endDate: '至今', description: '负责云产品核心服务架构设计\n带领10人团队完成核心系统微服务化改造' },
      { company: '百度', position: '高级后端工程师', startDate: '2016.07', endDate: '2019.12', description: '搜索广告系统核心模块研发' }
    ]
  },
  {
    name: '赵雅婷',
    gender: '女',
    age: 27,
    phone: '13400134006',
    email: 'zhaoyt@example.com',
    education: '本科',
    major: '人力资源管理',
    work_years: 4,
    current_company: '网易',
    current_position: '高级产品经理',
    expected_salary: '30-45K',
    location: '杭州',
    self_intro: '4年互联网产品经验，擅长用户研究、需求分析和产品规划。主导过多款千万级用户产品的从0到1，有成功的产品增长案例。',
    skills: ['产品设计', '项目管理', '用户研究', '数据分析', 'Axure', 'Figma', 'SQL', 'Excel', '敏捷开发', 'Scrum', 'UI/UX', '市场分析'],
    education_list: [
      { school: '中国人民大学', major: '人力资源管理', degree: '本科', startDate: '2015.09', endDate: '2019.06', description: '主修人力资源管理，辅修市场营销' }
    ],
    work_list: [
      { company: '网易', position: '高级产品经理', startDate: '2022.05', endDate: '至今', description: '负责网易云音乐社交模块产品设计\n独立负责从0到1打造新功能，MAU增长20%' },
      { company: '小米', position: '产品经理', startDate: '2019.07', endDate: '2022.04', description: '小米社区产品经理' }
    ]
  },
  {
    name: '孙浩然',
    gender: '男',
    age: 25,
    phone: '13300133007',
    email: 'sunhr@example.com',
    education: '硕士',
    major: '人工智能',
    work_years: 1,
    current_company: '快手',
    current_position: '算法工程师',
    expected_salary: '35-55K',
    location: '北京',
    self_intro: '人工智能硕士毕业，精通深度学习、推荐算法。发表过2篇顶会论文。熟悉PyTorch、TensorFlow等主流深度学习框架。',
    skills: ['Python', '机器学习', '深度学习', 'PyTorch', 'TensorFlow', 'NLP', 'CV', '算法', '数据结构', 'MySQL', 'Redis', 'Linux', 'Git', '推荐系统', '数学建模'],
    education_list: [
      { school: '清华大学', major: '人工智能', degree: '硕士', startDate: '2019.09', endDate: '2022.06', description: '研究方向：推荐系统与深度学习' }
    ],
    work_list: [
      { company: '快手', position: '推荐算法工程师', startDate: '2022.07', endDate: '至今', description: '负责短视频推荐核心算法优化\nCTR/CVR指标显著提升' }
    ]
  }
];

const sampleJobs = [
  {
    title: '高级前端工程师',
    department: '技术部-前端中台',
    location: '北京',
    salary: '30-50K·14薪',
    experience_required: '3-5年',
    education_required: '本科',
    description: '1. 负责公司核心业务系统的前端架构设计与开发\n2. 主导前端工程化建设，优化开发流程和工作效率\n3. 与产品经理、设计师、后端工程师紧密协作，确保高质量产品交付\n4. 进行技术选型和技术预研，推动团队技术进步\n5. 负责团队前端代码质量把控和代码评审',
    requirements: '1. 本科及以上学历，计算机相关专业优先\n2. 3年以上前端开发经验，精通 JavaScript/TypeScript\n3. 精通 React/Vue 至少一种主流前端框架，了解其实现原理\n4. 熟悉现代前端工程化工具：Webpack/Vite/Rollup 等\n5. 具备良好的代码风格和工程化意识\n6. 有大型项目架构设计经验者优先\n7. 具备良好的沟通能力和团队协作精神',
    benefits: '五险一金、补充商业保险、带薪年假15天、弹性工作、免费三餐、年度体检、团建活动、技术分享会、学习补贴',
    skills_required: ['JavaScript', 'TypeScript', 'React', 'Vue', 'Webpack', 'Vite', 'Node.js', 'CSS', '性能优化']
  },
  {
    title: '资深Java后端工程师',
    department: '技术部-交易中台',
    location: '深圳',
    salary: '40-70K·15薪',
    experience_required: '5-10年',
    education_required: '本科',
    description: '1. 负责交易系统核心模块的设计和开发\n2. 解决系统高并发、高可用、高一致性等技术难题\n3. 参与系统架构升级和性能优化工作\n4. 主导技术方案评审和代码评审\n5. 指导初中级工程师成长',
    requirements: '1. 本科及以上学历，5年以上Java开发经验\n2. 精通 Java/Spring/SpringBoot 技术栈\n3. 熟悉 MySQL、Redis、MQ 等中间件的使用和原理\n4. 有大型分布式、高并发系统设计和开发经验\n5. 熟悉微服务架构设计，有微服务治理经验\n6. 熟悉至少一种 JVM 调优和性能优化方法\n7. 具备良好的问题分析和解决能力',
    benefits: '五险一金、股票期权、补充医疗、14薪起、弹性工作、免费健身房、带薪年假、年度旅游、学习培训',
    skills_required: ['Java', 'SpringBoot', 'MySQL', 'Redis', '分布式', '微服务', '高并发', 'Kafka', 'Docker', 'Kubernetes']
  },
  {
    title: '数据分析师',
    department: '数据部-商业分析',
    location: '上海',
    salary: '20-35K·13薪',
    experience_required: '1-3年',
    education_required: '本科',
    description: '1. 负责核心业务指标体系搭建和日常监控\n2. 深入业务场景进行专题数据分析，输出洞察和建议\n3. 搭建业务数据看板，推动数据驱动决策\n4. 对接各业务方，提供数据咨询和支持\n5. 参与A/B测试设计和效果评估',
    requirements: '1. 本科及以上学历，统计学、数学、计算机相关专业优先\n2. 1年以上数据分析相关工作经验\n3. 熟练使用 SQL，精通至少一种关系型数据库\n4. 熟练使用 Python/R 进行数据处理和分析\n5. 熟悉常用数据可视化工具\n6. 具备良好的数据敏感度和业务理解能力\n7. 有互联网电商/内容平台经验优先',
    benefits: '五险一金、补充医疗、13薪、弹性工作、免费午餐、年度体检、数据技能培训',
    skills_required: ['Python', 'SQL', '数据分析', 'MySQL', '数据可视化', '统计学', 'Excel', '机器学习']
  }
];

const initData = async () => {
  console.log('========== 开始初始化示例数据 ==========\n');

  const jobCount = db.prepare('SELECT COUNT(*) as cnt FROM jobs').get().cnt;
  const candCount = db.prepare('SELECT COUNT(*) as cnt FROM candidates').get().cnt;

  if (jobCount > 0 || candCount > 0) {
    console.log('数据库已有数据，跳过初始化。如需重新初始化，请删除 database.sqlite 文件。');
    process.exit(0);
  }

  console.log(`📝 插入 ${sampleJobs.length} 个示例岗位...`);
  const jobIds = [];
  for (const job of sampleJobs) {
    const stmt = db.prepare(`
      INSERT INTO jobs (title, department, location, salary, experience_required,
        education_required, description, requirements, benefits, skills_required, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      job.title, job.department, job.location, job.salary, job.experience_required,
      job.education_required, job.description, job.requirements, job.benefits,
      JSON.stringify(job.skills_required), '系统初始化'
    );
    jobIds.push(result.lastInsertRowid);

    const jobData = { ...job, id: result.lastInsertRowid, skills_required: job.skills_required };
    const text = buildJobText(jobData);
    const embedding = await getEmbedding(text);
    db.prepare('UPDATE jobs SET embedding = ? WHERE id = ?').run(JSON.stringify(embedding), result.lastInsertRowid);
  }
  console.log(`✅ 岗位插入完成！\n`);

  console.log(`👤 插入 ${sampleCandidates.length} 个示例候选人...`);
  const candidateIds = [];
  for (const cand of sampleCandidates) {
    const stmt = db.prepare(`
      INSERT INTO candidates (
        name, gender, age, phone, email, education, major, work_years,
        current_company, current_position, expected_salary, location,
        self_intro, skills, education_list, work_list, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(
      cand.name, cand.gender, cand.age, cand.phone, cand.email,
      cand.education, cand.major, cand.work_years, cand.current_company,
      cand.current_position, cand.expected_salary, cand.location,
      cand.self_intro, JSON.stringify(cand.skills),
      JSON.stringify(cand.education_list), JSON.stringify(cand.work_list), '待筛选'
    );
    candidateIds.push(result.lastInsertRowid);

    const candData = { ...cand, id: result.lastInsertRowid, skills: cand.skills, education_list: cand.education_list, work_list: cand.work_list };
    const text = buildCandidateText(candData);
    const embedding = await getEmbedding(text);
    db.prepare('UPDATE candidates SET embedding = ? WHERE id = ?').run(JSON.stringify(embedding), result.lastInsertRowid);
  }
  console.log(`✅ 候选人插入完成！\n`);

  console.log(`📝 插入示例备注...`);
  const noteStmt = db.prepare(`INSERT INTO notes (candidate_id, job_id, content, created_by) VALUES (?, ?, ?, ?)`);
  if (candidateIds.length >= 1 && jobIds.length >= 1) {
    noteStmt.run(candidateIds[0], jobIds[0], '前端技术扎实，React经验丰富，沟通顺畅。建议安排技术面试。', 'HR张经理');
    noteStmt.run(candidateIds[1], jobIds[0], '学历背景好，性能优化经验匹配，电话初筛通过，推荐技术二面。', 'HR张经理');
    noteStmt.run(candidateIds[4], jobIds[1], '8年经验，技术栈完全匹配，有团队管理经验。已通过初筛，约CTO面试。', 'HR李主管');
    noteStmt.run(candidateIds[3], jobIds[2], '数据分析基本功扎实，统计学背景优势。', 'HR王助理');
    noteStmt.run(candidateIds[6], null, '算法能力出众，有顶会论文。建议重点关注AI相关岗位。', 'HR张经理');
  }
  console.log(`✅ 备注插入完成！\n`);

  console.log(`🧮 计算岗位-候选人匹配结果...`);
  const jobs = db.prepare('SELECT * FROM jobs').all();
  const candidates = db.prepare('SELECT * FROM candidates').all();

  const { calculateMatchScore } = await import('./services/embeddingService.js');

  for (const job of jobs) {
    let jobEmbedding = null;
    try { jobEmbedding = JSON.parse(job.embedding); } catch (e) {}

    for (const cand of candidates) {
      let candEmbedding = null;
      try { candEmbedding = JSON.parse(cand.embedding); } catch (e) {}

      const { score, details } = calculateMatchScore(job, cand, jobEmbedding, candEmbedding);
      db.prepare(`
        INSERT INTO candidate_job_matches (candidate_id, job_id, match_score, match_details)
        VALUES (?, ?, ?, ?)
      `).run(cand.id, job.id, score, JSON.stringify(details));
    }
  }
  console.log(`✅ 匹配计算完成！\n`);

  console.log('========== 示例数据初始化完成 ==========');
  console.log(`
📊 数据统计：
   - 岗位：${jobIds.length} 个
   - 候选人：${candidateIds.length} 人
   - 匹配记录：${jobIds.length * candidateIds.length} 条
   - 备注：5 条

🚀 现在可以启动后端服务了！
`);
  process.exit(0);
};

initData().catch(err => {
  console.error('初始化失败:', err);
  process.exit(1);
});
