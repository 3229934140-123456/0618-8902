import express from 'express';
import db from '../database.js';

const router = express.Router();

router.post('/', (req, res) => {
  try {
    const { candidate_id, job_id, content, created_by = 'HR' } = req.body;
    if (!candidate_id || !content) {
      return res.status(400).json({ error: '候选人和备注内容必填' });
    }
    const stmt = db.prepare(`
      INSERT INTO notes (candidate_id, job_id, content, created_by)
      VALUES (?, ?, ?, ?)
    `);
    const result = stmt.run(candidate_id, job_id || null, content, created_by);
    res.json({
      id: result.lastInsertRowid,
      message: '备注添加成功'
    });
  } catch (error) {
    console.error('添加备注失败:', error);
    res.status(500).json({ error: '添加备注失败' });
  }
});

router.get('/candidate/:candidateId', (req, res) => {
  try {
    const { candidateId } = req.params;
    const { job_id } = req.query;
    const cid = parseInt(candidateId);
    let notes = db.prepare('SELECT * FROM notes WHERE candidate_id = ?').all(cid);
    if (job_id) {
      const jid = parseInt(job_id);
      notes = notes.filter(n => n.job_id === jid || n.job_id === null || n.job_id === undefined);
    }
    const jobsMap = new Map();
    for (const j of db.prepare('SELECT id, title FROM jobs').all()) jobsMap.set(j.id, j.title);
    const rows = notes
      .map(n => ({ ...n, job_title: n.job_id ? jobsMap.get(n.job_id) : undefined }))
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    res.json({ list: rows });
  } catch (error) {
    console.error('获取备注失败:', error);
    res.status(500).json({ error: '获取备注失败' });
  }
});

router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { content } = req.body;
    const existing = db.prepare('SELECT id FROM notes WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: '备注不存在' });
    }
    db.prepare('UPDATE notes SET content = ? WHERE id = ?').run(content, id);
    res.json({ message: '备注更新成功' });
  } catch (error) {
    console.error('更新备注失败:', error);
    res.status(500).json({ error: '更新备注失败' });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;
    db.prepare('DELETE FROM notes WHERE id = ?').run(id);
    res.json({ message: '备注已删除' });
  } catch (error) {
    console.error('删除备注失败:', error);
    res.status(500).json({ error: '删除备注失败' });
  }
});

export default router;
