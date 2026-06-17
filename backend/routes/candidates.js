import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import pdf from 'pdf-parse';
import mammoth from 'mammoth';
import db from '../database.js';
import { parseResumeWithLLM } from '../services/llmService.js';
import { getEmbedding, buildCandidateText } from '../services/embeddingService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

const uploadDir = process.env.UPLOAD_DIR || './uploads';
const absUploadDir = path.resolve(__dirname, '..', uploadDir);
if (!fs.existsSync(absUploadDir)) {
  fs.mkdirSync(absUploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, absUploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    cb(null, `${uniqueSuffix}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.pdf', '.docx', '.doc', '.txt'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('只支持 PDF, Word, TXT 格式文件'));
    }
  }
});

const extractTextFromFile = async (filePath) => {
  const ext = path.extname(filePath).toLowerCase();
  const buffer = fs.readFileSync(filePath);

  try {
    if (ext === '.pdf') {
      const data = await pdf(buffer);
      return data.text || '';
    } else if (ext === '.docx') {
      const result = await mammoth.extractRawText({ buffer });
      return result.value || '';
    } else if (ext === '.doc') {
      return buffer.toString('utf-8', 0, Math.min(buffer.length, 100000));
    } else if (ext === '.txt') {
      return buffer.toString('utf-8');
    }
  } catch (e) {
    console.error('文件解析失败:', e);
    return buffer.toString('utf-8', 0, 50000);
  }
  return '';
};

router.post('/upload', upload.single('resume'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: '请上传简历文件' });
    }

    const filePath = req.file.path;
    const resumeText = await extractTextFromFile(filePath);

    if (!resumeText || resumeText.trim().length < 10) {
      return res.status(400).json({ error: '无法解析简历内容，请确认文件格式正确' });
    }

    const parsedData = await parseResumeWithLLM(resumeText);

    const basic = parsedData.basicInfo || {};
    const skills = parsedData.skills || [];
    const educationList = parsedData.educationList || [];
    const workList = parsedData.workList || [];

    const stmt = db.prepare(`
      INSERT INTO candidates (
        resume_file, resume_text, name, gender, age, phone, email,
        education, major, work_years, current_company, current_position,
        expected_salary, location, self_intro, skills, education_list, work_list
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      req.file.filename,
      resumeText,
      basic.name || '',
      basic.gender || '',
      basic.age || 0,
      basic.phone || '',
      basic.email || '',
      basic.education || '',
      basic.major || '',
      basic.workYears || 0,
      basic.currentCompany || '',
      basic.currentPosition || '',
      basic.expectedSalary || '',
      basic.location || '',
      basic.selfIntro || '',
      JSON.stringify(skills),
      JSON.stringify(educationList),
      JSON.stringify(workList)
    );

    const candidateId = result.lastInsertRowid;

    setImmediate(async () => {
      try {
        const candidate = db.prepare('SELECT * FROM candidates WHERE id = ?').get(candidateId);
        const candText = buildCandidateText(candidate);
        const embedding = await getEmbedding(candText);
        db.prepare('UPDATE candidates SET embedding = ? WHERE id = ?').run(
          JSON.stringify(embedding),
          candidateId
        );
      } catch (e) {
        console.error('生成候选人Embedding失败:', e);
      }
    });

    res.json({
      id: candidateId,
      message: '简历上传解析成功',
      resumeFile: req.file.filename,
      parsedData: {
        basicInfo: basic,
        educationList,
        workList,
        skills
      }
    });
  } catch (error) {
    console.error('上传失败:', error);
    res.status(500).json({ error: error.message || '上传失败' });
  }
});

router.get('/', (req, res) => {
  try {
    const { page = 1, pageSize = 20, status, keyword, location } = req.query;
    const offset = (page - 1) * pageSize;
    const where = [];
    const params = [];

    if (status) {
      where.push('status = ?');
      params.push(status);
    }
    if (keyword) {
      where.push('(name LIKE ? OR current_position LIKE ? OR skills LIKE ?)');
      const kw = `%${keyword}%`;
      params.push(kw, kw, kw);
    }
    if (location) {
      where.push('location = ?');
      params.push(location);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const total = db.prepare(`SELECT COUNT(*) as cnt FROM candidates ${whereClause}`).get(...params).cnt;
    const rows = db.prepare(`
      SELECT id, name, gender, age, phone, email, education, major, work_years,
             current_company, current_position, expected_salary, location,
             self_intro, skills, status, created_at
      FROM candidates ${whereClause}
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, parseInt(pageSize), offset);

    const list = rows.map(r => {
      try { r.skills = r.skills ? JSON.parse(r.skills) : []; } catch (e) { r.skills = []; }
      return r;
    });

    res.json({ list, total, page: parseInt(page), pageSize: parseInt(pageSize) });
  } catch (error) {
    console.error('获取候选人列表失败:', error);
    res.status(500).json({ error: '获取候选人列表失败' });
  }
});

router.get('/:id', (req, res) => {
  try {
    const row = db.prepare('SELECT * FROM candidates WHERE id = ?').get(req.params.id);
    if (!row) {
      return res.status(404).json({ error: '候选人不存在' });
    }
    try { row.skills = row.skills ? JSON.parse(row.skills) : []; } catch (e) { row.skills = []; }
    try { row.education_list = row.education_list ? JSON.parse(row.education_list) : []; } catch (e) { row.education_list = []; }
    try { row.work_list = row.work_list ? JSON.parse(row.work_list) : []; } catch (e) { row.work_list = []; }
    if (row.embedding) delete row.embedding;
    res.json(row);
  } catch (error) {
    console.error('获取候选人详情失败:', error);
    res.status(500).json({ error: '获取候选人详情失败' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const data = req.body;

    const existing = db.prepare('SELECT id FROM candidates WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: '候选人不存在' });
    }

    const skills = JSON.stringify(data.skills || []);
    const educationList = JSON.stringify(data.education_list || []);
    const workList = JSON.stringify(data.work_list || []);

    db.prepare(`
      UPDATE candidates SET
        name = ?, gender = ?, age = ?, phone = ?, email = ?,
        education = ?, major = ?, work_years = ?, current_company = ?,
        current_position = ?, expected_salary = ?, location = ?,
        self_intro = ?, skills = ?, education_list = ?, work_list = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      data.name || '', data.gender || '', data.age || 0,
      data.phone || '', data.email || '',
      data.education || '', data.major || '', data.work_years || 0,
      data.current_company || '', data.current_position || '',
      data.expected_salary || '', data.location || '',
      data.self_intro || '', skills, educationList, workList,
      id
    );

    setImmediate(async () => {
      try {
        const candidate = db.prepare('SELECT * FROM candidates WHERE id = ?').get(id);
        const candText = buildCandidateText(candidate);
        const embedding = await getEmbedding(candText);
        db.prepare('UPDATE candidates SET embedding = ? WHERE id = ?').run(
          JSON.stringify(embedding), id
        );
        db.prepare('DELETE FROM candidate_job_matches WHERE candidate_id = ?').run(id);
      } catch (e) {
        console.error('更新Embedding失败:', e);
      }
    });

    res.json({ message: '候选人信息更新成功' });
  } catch (error) {
    console.error('更新候选人失败:', error);
    res.status(500).json({ error: '更新候选人失败' });
  }
});

router.patch('/:id/status', (req, res) => {
  try {
    const id = req.params.id;
    const { status } = req.body;
    const validStatuses = ['待筛选', '初筛', '面试', '发Offer', '淘汰', '已入职'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: '无效的状态' });
    }
    db.prepare('UPDATE candidates SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(status, id);
    res.json({ message: '状态更新成功', status });
  } catch (error) {
    console.error('更新状态失败:', error);
    res.status(500).json({ error: '更新状态失败' });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const id = req.params.id;
    db.prepare('DELETE FROM candidates WHERE id = ?').run(id);
    res.json({ message: '候选人已删除' });
  } catch (error) {
    console.error('删除候选人失败:', error);
    res.status(500).json({ error: '删除候选人失败' });
  }
});

export default router;
