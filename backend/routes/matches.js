import express from 'express';
import db from '../database.js';
import ExcelJS from 'exceljs';
import {
  getEmbedding,
  buildCandidateText,
  buildJobText,
  calculateMatchScore,
  cosineSimilarity
} from '../services/embeddingService.js';

const router = express.Router();

const parseEmbedding = (raw) => {
  if (!raw) return null;
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return Array.isArray(parsed) ? parsed : null;
  } catch (e) {
    return null;
  }
};

const computeAllMatchesForJob = async (jobId) => {
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId);
  if (!job) return [];

  let jobEmbedding = parseEmbedding(job.embedding);
  if (!jobEmbedding) {
    const jobText = buildJobText(job);
    jobEmbedding = await getEmbedding(jobText);
    db.prepare('UPDATE jobs SET embedding = ? WHERE id = ?').run(
      JSON.stringify(jobEmbedding), jobId
    );
  }

  const candidates = db.prepare('SELECT * FROM candidates').all();
  const results = [];

  for (const cand of candidates) {
    let candEmbedding = parseEmbedding(cand.embedding);
    if (!candEmbedding) {
      const candText = buildCandidateText(cand);
      candEmbedding = await getEmbedding(candText);
      db.prepare('UPDATE candidates SET embedding = ? WHERE id = ?').run(
        JSON.stringify(candEmbedding), cand.id
      );
    }

    const { score, details } = calculateMatchScore(job, cand, jobEmbedding, candEmbedding);

    const matchRow = db.prepare(`
      SELECT id FROM candidate_job_matches WHERE candidate_id = ? AND job_id = ?
    `).get(cand.id, jobId);

    if (matchRow) {
      db.prepare(`
        UPDATE candidate_job_matches
        SET match_score = ?, match_details = ?
        WHERE id = ?
      `).run(score, JSON.stringify(details), matchRow.id);
    } else {
      db.prepare(`
        INSERT INTO candidate_job_matches (candidate_id, job_id, match_score, match_details)
        VALUES (?, ?, ?, ?)
      `).run(cand.id, jobId, score, JSON.stringify(details));
    }

    results.push({
      candidateId: cand.id,
      jobId,
      score,
      details
    });
  }

  return results;
};

router.get('/job/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const {
      page = 1, pageSize = 50, status,
      minScore, maxScore, sortBy = 'score', sortOrder = 'desc'
    } = req.query;

    const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId);
    if (!job) {
      return res.status(404).json({ error: '岗位不存在' });
    }

    await computeAllMatchesForJob(jobId);

    const jidNum = parseInt(jobId);
    const allMatches = db.prepare('SELECT * FROM candidate_job_matches WHERE job_id = ?').all(jidNum);
    const candidatesMap = new Map();
    for (const c of db.prepare('SELECT * FROM candidates').all()) {
      candidatesMap.set(c.id, c);
    }

    let joined = allMatches
      .map(m => ({ ...candidatesMap.get(m.candidate_id), match_score: m.match_score, match_details: m.match_details }))
      .filter(row => row && row.id !== undefined);

    if (status) {
      joined = joined.filter(r => r.status === status);
    }
    if (minScore !== undefined && minScore !== null && minScore !== '') {
      joined = joined.filter(r => r.match_score >= parseFloat(minScore));
    }
    if (maxScore !== undefined && maxScore !== null && maxScore !== '') {
      joined = joined.filter(r => r.match_score <= parseFloat(maxScore));
    }

    const validSorts = ['score', 'age', 'work_years'];
    const validOrders = ['asc', 'desc'];
    const sortCol = validSorts.includes(sortBy) ? (sortBy === 'score' ? 'match_score' : sortBy) : 'match_score';
    const sortDir = validOrders.includes(sortOrder) ? sortOrder : 'desc';

    joined.sort((a, b) => {
      let va = a[sortCol];
      let vb = b[sortCol];
      if (va === undefined || va === null) va = 0;
      if (vb === undefined || vb === null) vb = 0;
      if (typeof va === 'number' && typeof vb === 'number') {
        return sortDir === 'asc' ? va - vb : vb - va;
      }
      va = String(va); vb = String(vb);
      return sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
    });

    const total = joined.length;
    const pageNum = parseInt(page);
    const psNum = parseInt(pageSize);
    const start = (pageNum - 1) * psNum;
    const paged = joined.slice(start, start + psNum);

    const list = paged.map(r => {
      let details = { matchedPoints: [], gapPoints: [], skillMatchRate: 0 };
      try {
        details = r.match_details ? JSON.parse(r.match_details) : details;
      } catch (e) {}
      let skills = [];
      try {
        skills = r.skills ? JSON.parse(r.skills) : [];
      } catch (e) {}
      return {
        candidateId: r.id,
        name: r.name,
        gender: r.gender,
        age: r.age,
        phone: r.phone,
        email: r.email,
        education: r.education,
        major: r.major,
        workYears: r.work_years,
        currentCompany: r.current_company,
        currentPosition: r.current_position,
        location: r.location,
        status: r.status,
        skills,
        matchScore: r.match_score,
        matchDetails: details
      };
    });

    res.json({
      job: {
        id: job.id,
        title: job.title,
        department: job.department,
        location: job.location,
        salary: job.salary
      },
      list,
      total,
      page: pageNum,
      pageSize: psNum
    });
  } catch (error) {
    console.error('获取匹配列表失败:', error);
    res.status(500).json({ error: '获取匹配列表失败' });
  }
});

router.post('/job/:jobId/refresh', async (req, res) => {
  try {
    const { jobId } = req.params;
    const results = await computeAllMatchesForJob(jobId);
    res.json({
      message: '匹配计算完成',
      matchedCount: results.length
    });
  } catch (error) {
    console.error('刷新匹配失败:', error);
    res.status(500).json({ error: '刷新匹配失败' });
  }
});

router.get('/job/:jobId/export', async (req, res) => {
  try {
    const { jobId } = req.params;
    const { status, minScore, maxScore, limit } = req.query;

    const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId);
    if (!job) {
      return res.status(404).json({ error: '岗位不存在' });
    }

    const jidNum = parseInt(jobId);
    const matches = db.prepare('SELECT * FROM candidate_job_matches WHERE job_id = ?').all(jidNum);
    const candsMap = new Map();
    for (const c of db.prepare('SELECT * FROM candidates').all()) candsMap.set(c.id, c);
    let rows = matches
      .map(m => ({ ...candsMap.get(m.candidate_id), match_score: m.match_score, match_details: m.match_details }))
      .filter(r => r && r.id !== undefined);

    if (status) rows = rows.filter(r => r.status === status);
    if (minScore !== undefined && minScore !== null && minScore !== '') rows = rows.filter(r => r.match_score >= parseFloat(minScore));
    if (maxScore !== undefined && maxScore !== null && maxScore !== '') rows = rows.filter(r => r.match_score <= parseFloat(maxScore));
    rows.sort((a, b) => b.match_score - a.match_score);

    if (limit && parseInt(limit) > 0) {
      rows = rows.slice(0, parseInt(limit));
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = '智能招聘系统';
    workbook.created = new Date();

    const worksheet = workbook.addWorksheet(`${job.title}-候选人列表`);

    worksheet.columns = [
      { header: '匹配分', key: 'score', width: 10, style: { numFmt: '0' } },
      { header: '状态', key: 'status', width: 12 },
      { header: '姓名', key: 'name', width: 12 },
      { header: '性别', key: 'gender', width: 8 },
      { header: '年龄', key: 'age', width: 8 },
      { header: '学历', key: 'education', width: 10 },
      { header: '专业', key: 'major', width: 18 },
      { header: '工作年限', key: 'workYears', width: 10 },
      { header: '当前职位', key: 'position', width: 20 },
      { header: '当前公司', key: 'company', width: 22 },
      { header: '所在城市', key: 'location', width: 12 },
      { header: '电话', key: 'phone', width: 15 },
      { header: '邮箱', key: 'email', width: 25 },
      { header: '技能标签', key: 'skills', width: 40 },
      { header: '匹配项', key: 'matched', width: 50 },
      { header: '差距项', key: 'gaps', width: 50 },
      { header: '备注', key: 'notes', width: 40 }
    ];

    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1677FF' } };
    headerRow.height = 22;
    headerRow.alignment = { vertical: 'middle', horizontal: 'center' };

    for (const r of rows) {
      let details = { matchedPoints: [], gapPoints: [] };
      try { details = r.match_details ? JSON.parse(r.match_details) : details; } catch (e) {}

      let skills = [];
      try { skills = r.skills ? JSON.parse(r.skills) : []; } catch (e) {}

      const noteRows = db.prepare(
        'SELECT content FROM notes WHERE candidate_id = ? AND (job_id = ? OR job_id IS NULL) ORDER BY created_at DESC'
      ).all(r.id, jobId);
      const noteContent = noteRows.map(n => n.content).join('; ');

      worksheet.addRow({
        score: r.match_score,
        status: r.status,
        name: r.name,
        gender: r.gender,
        age: r.age,
        education: r.education,
        major: r.major,
        workYears: r.work_years ? `${r.work_years}年` : '',
        position: r.current_position,
        company: r.current_company,
        location: r.location,
        phone: r.phone,
        email: r.email,
        skills: skills.join('、'),
        matched: details.matchedPoints.join('\n'),
        gaps: details.gapPoints.join('\n'),
        notes: noteContent
      });
    }

    worksheet.eachRow((row, rowNumber) => {
      row.alignment = { vertical: 'top', wrapText: true };
      if (rowNumber > 1 && row.values[1] >= 80) {
        row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD4EDDA' } };
        row.getCell(1).font = { color: { argb: 'FF0F5132' }, bold: true };
      } else if (rowNumber > 1 && row.values[1] >= 60) {
        row.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF3CD' } };
        row.getCell(1).font = { color: { argb: 'FF664D03' } };
      }
    });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const safeTitle = job.title.replace(/[\\/:*?"<>|]/g, '_');
    res.setHeader('Content-Disposition', `attachment; filename="${safeTitle}-候选人-${Date.now()}.xlsx"`);

    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    console.error('导出Excel失败:', error);
    res.status(500).json({ error: '导出Excel失败' });
  }
});

router.get('/candidate/:candidateId', async (req, res) => {
  try {
    const { candidateId } = req.params;
    const candidate = db.prepare('SELECT * FROM candidates WHERE id = ?').get(candidateId);
    if (!candidate) {
      return res.status(404).json({ error: '候选人不存在' });
    }

    let candEmbedding = parseEmbedding(candidate.embedding);
    if (!candEmbedding) {
      const candText = buildCandidateText(candidate);
      candEmbedding = await getEmbedding(candText);
      db.prepare('UPDATE candidates SET embedding = ? WHERE id = ?').run(
        JSON.stringify(candEmbedding), candidateId
      );
    }

    const jobs = db.prepare('SELECT * FROM jobs').all();
    const results = [];

    for (const job of jobs) {
      let jobEmbedding = parseEmbedding(job.embedding);
      if (!jobEmbedding) {
        const jobText = buildJobText(job);
        jobEmbedding = await getEmbedding(jobText);
        db.prepare('UPDATE jobs SET embedding = ? WHERE id = ?').run(
          JSON.stringify(jobEmbedding), job.id
        );
      }
      const { score, details } = calculateMatchScore(job, candidate, jobEmbedding, candEmbedding);
      results.push({
        jobId: job.id,
        jobTitle: job.title,
        department: job.department,
        location: job.location,
        salary: job.salary,
        matchScore: score,
        matchDetails: details
      });
    }

    results.sort((a, b) => b.matchScore - a.matchScore);
    res.json({ candidateName: candidate.name, list: results });
  } catch (error) {
    console.error('获取候选人匹配岗位失败:', error);
    res.status(500).json({ error: '获取候选人匹配岗位失败' });
  }
});

export default router;
