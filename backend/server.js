import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import './database.js';
import candidatesRouter from './routes/candidates.js';
import jobsRouter from './routes/jobs.js';
import matchesRouter from './routes/matches.js';
import notesRouter from './routes/notes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
  origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

const uploadDir = process.env.UPLOAD_DIR || './uploads';
const absUploadDir = path.resolve(__dirname, uploadDir);
if (!fs.existsSync(absUploadDir)) {
  fs.mkdirSync(absUploadDir, { recursive: true });
}
app.use('/uploads', express.static(absUploadDir));

const frontendDist = path.resolve(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: '招聘简历解析与智能匹配系统已启动' });
});

app.get('/api/config', (req, res) => {
  res.json({
    llmConfigured: !!process.env.LLM_API_KEY && process.env.LLM_API_KEY !== 'your_llm_api_key_here',
    statusOptions: ['待筛选', '初筛', '面试', '发Offer', '淘汰', '已入职']
  });
});

app.use('/api/candidates', candidatesRouter);
app.use('/api/jobs', jobsRouter);
app.use('/api/matches', matchesRouter);
app.use('/api/notes', notesRouter);

if (fs.existsSync(frontendDist)) {
  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

app.use((err, req, res, next) => {
  console.error('服务器错误:', err);
  res.status(500).json({ error: err.message || '服务器内部错误' });
});

app.listen(PORT, () => {
  console.log(`\n==================================================`);
  console.log(`  招聘简历解析与智能匹配系统 - 后端服务已启动`);
  console.log(`  地址: http://localhost:${PORT}`);
  console.log(`  健康检查: http://localhost:${PORT}/api/health`);
  console.log(`==================================================\n`);
});
