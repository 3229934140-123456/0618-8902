import express from 'express';
import db from '../database.js';
import { getEmbedding, buildJobText } from '../services/embeddingService.js';

const router = express.Router();

router.post('/', async (req, res) => {
  try {
    const data = req.body;
    const skillsRequired = JSON.stringify(data.skills_required || []);

    const stmt = db.prepare(`
      INSERT INTO jobs (
        title, department, location, salary, experience_required,
        education_required, description, requirements, benefits,
        skills_required, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const result = stmt.run(
      data.title || '', data.department || '', data.location || '',
      data.salary || '', data.experience_required || '',
      data.education_required || '', data.description || '',
      data.requirements || '', data.benefits || '',
      skillsRequired, data.created_by || 'HR'
    );

    const jobId = result.lastInsertRowid;

    setImmediate(async () => {
      try {
        const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(jobId);
        const jobText = buildJobText(job);
        const embedding = await getEmbedding(jobText);
        db.prepare('UPDATE jobs SET embedding = ? WHERE id = ?').run(
          JSON.stringify(embedding), jobId
        );
      } catch (e) {
        console.error('生成岗位Embedding失败:', e);
      }
    });

    res.json({ id: jobId, message: '岗位创建成功' });
  } catch (error) {
    console.error('创建岗位失败:', error);
    res.status(500).json({ error: '创建岗位失败' });
  }
});

router.get('/', (req, res) => {
  try {
    const { page = 1, pageSize = 20, keyword, location, department } = req.query;
    const offset = (page - 1) * pageSize;
    const where = [];
    const params = [];

    if (keyword) {
      where.push('(title LIKE ? OR description LIKE ? OR requirements LIKE ?)');
      const kw = `%${keyword}%`;
      params.push(kw, kw, kw);
    }
    if (location) {
      where.push('location = ?');
      params.push(location);
    }
    if (department) {
      where.push('department = ?');
      params.push(department);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const total = db.prepare(`SELECT COUNT(*) as cnt FROM jobs ${whereClause}`).get(...params).cnt;
    const rows = db.prepare(`
      SELECT id, title, department, location, salary, experience_required,
             education_required, description, requirements, benefits,
             skills_required, created_by, created_at
      FROM jobs ${whereClause}
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, parseInt(pageSize), offset);

    const list = rows.map(r => {
      try { r.skills_required = r.skills_required ? JSON.parse(r.skills_required) : []; } catch (e) { r.skills_required = []; }
      return r;
    });

    res.json({ list, total, page: parseInt(page), pageSize: parseInt(pageSize) });
  } catch (error) {
    console.error('获取岗位列表失败:', error);
    res.status(500).json({ error: '获取岗位列表失败' });
  }
});

router.get('/:id', (req, res) => {
  try {
    const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(req.params.id);
    if (!row) {
      return res.status(404).json({ error: '岗位不存在' });
    }
    try { row.skills_required = row.skills_required ? JSON.parse(row.skills_required) : []; } catch (e) { row.skills_required = []; }
    if (row.embedding) delete row.embedding;
    res.json(row);
  } catch (error) {
    console.error('获取岗位详情失败:', error);
    res.status(500).json({ error: '获取岗位详情失败' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const data = req.body;

    const existing = db.prepare('SELECT id FROM jobs WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: '岗位不存在' });
    }

    const skillsRequired = JSON.stringify(data.skills_required || []);

    db.prepare(`
      UPDATE jobs SET
        title = ?, department = ?, location = ?, salary = ?,
        experience_required = ?, education_required = ?,
        description = ?, requirements = ?, benefits = ?,
        skills_required = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      data.title || '', data.department || '', data.location || '',
      data.salary || '', data.experience_required || '',
      data.education_required || '', data.description || '',
      data.requirements || '', data.benefits || '',
      skillsRequired, id
    );

    setImmediate(async () => {
      try {
        const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
        const jobText = buildJobText(job);
        const embedding = await getEmbedding(jobText);
        db.prepare('UPDATE jobs SET embedding = ? WHERE id = ?').run(
          JSON.stringify(embedding), id
        );
        db.prepare('DELETE FROM candidate_job_matches WHERE job_id = ?').run(id);
      } catch (e) {
        console.error('更新岗位Embedding失败:', e);
      }
    });

    res.json({ message: '岗位更新成功' });
  } catch (error) {
    console.error('更新岗位失败:', error);
    res.status(500).json({ error: '更新岗位失败' });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const id = req.params.id;
    db.prepare('DELETE FROM jobs WHERE id = ?').run(id);
    res.json({ message: '岗位已删除' });
  } catch (error) {
    console.error('删除岗位失败:', error);
    res.status(500).json({ error: '删除岗位失败' });
  }
});

export default router;
