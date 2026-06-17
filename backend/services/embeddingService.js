import axios from 'axios';
import crypto from 'crypto';

export const cosineSimilarity = (vecA, vecB) => {
  if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
};

export const getEmbedding = async (text) => {
  try {
    const apiUrl = process.env.EMBEDDING_API_URL;
    const apiKey = process.env.LLM_API_KEY;
    const model = process.env.EMBEDDING_MODEL || 'deepseek-embedding';

    if (!apiKey || apiKey === 'your_llm_api_key_here' || !apiUrl || apiUrl.includes('your_')) {
      return getMockEmbedding(text);
    }

    const response = await axios.post(
      apiUrl,
      {
        model: model,
        input: text.slice(0, 8000)
      },
      {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      }
    );

    return response.data.data[0].embedding;
  } catch (error) {
    console.error('获取Embedding失败，使用模拟向量:', error.message);
    return getMockEmbedding(text);
  }
};

const getMockEmbedding = (text) => {
  const dim = 256;
  const hash = crypto.createHash('md5').update(text).digest('hex');
  const vec = new Array(dim).fill(0);

  for (let i = 0; i < dim; i++) {
    const seedStr = `${hash}-${i}-${text.length}`;
    const h = crypto.createHash('sha256').update(seedStr).digest('hex');
    const num = parseInt(h.slice(0, 8), 16);
    vec[i] = (num / 0xffffffff) * 2 - 1;
  }

  let norm = 0;
  for (const v of vec) norm += v * v;
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < dim; i++) vec[i] /= norm;
  }

  return vec;
};

export const buildCandidateText = (candidate) => {
  const parts = [];
  if (candidate.name) parts.push(`姓名：${candidate.name}`);
  if (candidate.current_position) parts.push(`职位：${candidate.current_position}`);
  if (candidate.education) parts.push(`学历：${candidate.education}`);
  if (candidate.major) parts.push(`专业：${candidate.major}`);
  if (candidate.work_years !== undefined && candidate.work_years !== null) {
    parts.push(`工作年限：${candidate.work_years}年`);
  }
  if (candidate.location) parts.push(`城市：${candidate.location}`);
  if (candidate.self_intro) parts.push(candidate.self_intro);

  try {
    if (candidate.skills) {
      const skills = typeof candidate.skills === 'string' ? JSON.parse(candidate.skills) : candidate.skills;
      if (Array.isArray(skills) && skills.length) {
        parts.push(`技能：${skills.join('、')}`);
      }
    }
  } catch (e) {}

  try {
    if (candidate.work_list) {
      const workList = typeof candidate.work_list === 'string' ? JSON.parse(candidate.work_list) : candidate.work_list;
      if (Array.isArray(workList)) {
        workList.forEach(w => {
          if (w.company && w.position) {
            parts.push(`工作经历：${w.company} - ${w.position}`);
            if (w.description) parts.push(w.description);
          }
        });
      }
    }
  } catch (e) {}

  try {
    if (candidate.education_list) {
      const eduList = typeof candidate.education_list === 'string' ? JSON.parse(candidate.education_list) : candidate.education_list;
      if (Array.isArray(eduList)) {
        eduList.forEach(e => {
          if (e.school && e.major) {
            parts.push(`教育经历：${e.school} - ${e.major} - ${e.degree}`);
          }
        });
      }
    }
  } catch (e) {}

  return parts.join('\n');
};

export const buildJobText = (job) => {
  const parts = [];
  if (job.title) parts.push(`岗位：${job.title}`);
  if (job.department) parts.push(`部门：${job.department}`);
  if (job.location) parts.push(`地点：${job.location}`);
  if (job.salary) parts.push(`薪资：${job.salary}`);
  if (job.experience_required) parts.push(`经验要求：${job.experience_required}`);
  if (job.education_required) parts.push(`学历要求：${job.education_required}`);
  if (job.description) parts.push(`岗位职责：${job.description}`);
  if (job.requirements) parts.push(`任职要求：${job.requirements}`);

  try {
    if (job.skills_required) {
      const skills = typeof job.skills_required === 'string' ? JSON.parse(job.skills_required) : job.skills_required;
      if (Array.isArray(skills) && skills.length) {
        parts.push(`技能要求：${skills.join('、')}`);
      }
    }
  } catch (e) {}

  return parts.join('\n');
};

const SKILL_ALIASES = {
  'js': 'javascript',
  'ts': 'typescript',
  'py': 'python',
  'k8s': 'kubernetes',
  'golang': 'go',
  'node': 'node.js',
  'nodejs': 'node.js',
  'react.js': 'react',
  'reactjs': 'react',
  'vue.js': 'vue',
  'vuejs': 'vue',
  'angular.js': 'angular',
  'angularjs': 'angular',
  'next.js': 'next',
  'nuxt.js': 'nuxt',
  'springboot': 'spring boot',
  'spring-boot': 'spring boot',
  'tensorflow': '深度学习',
  'pytorch': '深度学习',
};

const CONFLICTING_SKILLS = [
  ['java', 'javascript'],
  ['java', 'typescript'],
  ['c', 'c++'],
  ['c', 'c#'],
];

const isSkillMatch = (candidateSkill, jobSkill) => {
  const cs = candidateSkill.toLowerCase().trim();
  const js = jobSkill.toLowerCase().trim();

  if (cs === js) return true;

  const csNorm = SKILL_ALIASES[cs] || cs;
  const jsNorm = SKILL_ALIASES[js] || js;
  if (csNorm === jsNorm) return true;
  if (csNorm === js || cs === jsNorm) return true;

  for (const [a, b] of CONFLICTING_SKILLS) {
    if ((cs === a && js === b) || (cs === b && js === a)) return false;
  }

  if (js.includes(cs) || cs.includes(js)) {
    if (cs.length >= 3 && js.length >= 3) return true;
    return false;
  }

  return false;
};

export const analyzeMatchDetails = (job, candidate) => {
  const matchedPoints = [];
  const gapPoints = [];
  let skillMatchCount = 0;

  const jobSkills = [];
  try {
    if (job.skills_required) {
      const parsed = typeof job.skills_required === 'string' ? JSON.parse(job.skills_required) : job.skills_required;
      if (Array.isArray(parsed)) jobSkills.push(...parsed.map(s => s.toLowerCase()));
    }
  } catch (e) {}
  if (job.requirements) {
    const skillsInReq = ['javascript', 'typescript', 'python', 'java', 'react', 'vue', 'node', 'spring', 'mysql', 'mongodb', 'redis', 'docker', 'linux', 'git', '算法', '数据分析'];
    for (const sk of skillsInReq) {
      if (job.requirements.toLowerCase().includes(sk) && !jobSkills.includes(sk)) {
        let conflictWithExisting = false;
        for (const existing of jobSkills) {
          if (!isSkillMatch(existing, sk) && (existing.includes(sk) || sk.includes(existing))) {
            conflictWithExisting = true;
            break;
          }
        }
        if (!conflictWithExisting) {
          jobSkills.push(sk);
        }
      }
    }
  }

  const candidateSkills = [];
  try {
    if (candidate.skills) {
      const parsed = typeof candidate.skills === 'string' ? JSON.parse(candidate.skills) : candidate.skills;
      if (Array.isArray(parsed)) candidateSkills.push(...parsed.map(s => s.toLowerCase()));
    }
  } catch (e) {}

  if (jobSkills.length > 0) {
    for (const js of jobSkills) {
      const matched = candidateSkills.some(cs => isSkillMatch(cs, js));
      if (matched) {
        matchedPoints.push(`技能匹配：${js}`);
        skillMatchCount++;
      } else {
        gapPoints.push(`技能待考察：${js}`);
      }
    }
  }

  if (job.education_required && candidate.education) {
    const eduRank = { '高中': 1, '大专': 2, '本科': 3, '硕士': 4, '博士': 5 };
    const jobRank = eduRank[job.education_required] || 3;
    const candRank = eduRank[candidate.education] || 0;
    if (candRank >= jobRank) {
      matchedPoints.push(`学历达标：${candidate.education} >= ${job.education_required}`);
    } else {
      gapPoints.push(`学历差距：${candidate.education} < ${job.education_required}`);
    }
  }

  if (job.experience_required && candidate.work_years !== undefined && candidate.work_years !== null) {
    const expMatch = job.experience_required.match(/(\d+)/);
    if (expMatch) {
      const required = parseInt(expMatch[1]);
      if (candidate.work_years >= required) {
        matchedPoints.push(`经验达标：${candidate.work_years}年 >= ${required}年`);
      } else {
        gapPoints.push(`经验差距：${candidate.work_years}年 < ${required}年`);
      }
    }
  }

  if (job.location && candidate.location) {
    if (job.location.includes(candidate.location) || candidate.location.includes(job.location)) {
      matchedPoints.push(`地点匹配：${candidate.location}`);
    } else {
      gapPoints.push(`地点差异：${candidate.location} vs ${job.location}`);
    }
  }

  return {
    matchedPoints,
    gapPoints,
    skillMatchRate: jobSkills.length > 0 ? (skillMatchCount / jobSkills.length) : 0
  };
};

export const calculateMatchScore = (job, candidate, jobEmbedding, candidateEmbedding) => {
  let baseScore = 50;

  if (jobEmbedding && candidateEmbedding) {
    const similarity = cosineSimilarity(jobEmbedding, candidateEmbedding);
    baseScore += similarity * 40;
  }

  const details = analyzeMatchDetails(job, candidate);
  baseScore += details.skillMatchRate * 30;

  if (details.matchedPoints.length > 0) {
    baseScore += details.matchedPoints.length * 2;
  }
  if (details.gapPoints.length > 0) {
    baseScore -= details.gapPoints.length * 3;
  }

  const score = Math.max(0, Math.min(100, Math.round(baseScore)));
  return {
    score,
    details
  };
};

export default {
  cosineSimilarity,
  getEmbedding,
  calculateMatchScore,
  analyzeMatchDetails
};
