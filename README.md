# 招聘简历解析与智能匹配系统

一个完整的招聘管理系统，支持简历PDF上传解析、结构化信息提取、岗位JD智能匹配、状态管理、备注、筛选和Excel导出。

## 功能特性

### 候选人端
- ✅ **简历智能上传解析**：支持 PDF / Word(docx) / TXT 格式，自动提取文本内容
- ✅ **大模型API结构化解析**：调用大模型提取基本信息、教育经历、工作经历、技能标签
- ✅ **候选人二次确认编辑**：解析结果可人工审核，支持增删改所有字段
- ✅ **候选人库管理**：列表展示、关键词搜索、状态筛选

### HR端
- ✅ **岗位发布**：完整的岗位JD录入，含技能关键词标签
- ✅ **语义向量匹配**：基于Embedding向量余弦相似度计算匹配得分
- ✅ **匹配得分排序**：按匹配分、工作年限、年龄多种排序方式
- ✅ **匹配亮点/差距高亮**：每条结果详细展示匹配项与待考察项
- ✅ **状态标签管理**：待筛选 / 初筛 / 面试 / 发Offer / 淘汰 / 已入职
- ✅ **候选人内部备注**：HR可在候选人卡片添加内部备注（仅内部可见）
- ✅ **多维筛选**：按状态筛选 + 匹配分区间筛选
- ✅ **Excel导出**：导出候选人列表，含匹配分析、状态、备注等完整信息
- ✅ **数据统计仪表盘**：实时展示招聘数据

## 技术架构

```
招聘系统/
├── backend/                 # Node.js + Express 后端
│   ├── database.js          # 纯JSON文件数据库（零依赖、免安装）
│   ├── server.js            # 服务入口
│   ├── database.json        # 数据自动保存在此文件（运行后生成）
│   ├── routes/
│   │   ├── candidates.js    # 候选人接口（上传、解析、CRUD、状态）
│   │   ├── jobs.js          # 岗位接口（CRUD）
│   │   ├── matches.js       # 匹配接口（匹配、筛选、Excel导出）
│   │   └── notes.js         # 备注接口（增删改查）
│   └── services/
│       ├── llmService.js    # 大模型API调用 + 模拟解析
│       └── embeddingService.js # 向量Embedding + 相似度匹配
│
└── frontend/                # React + TypeScript + Ant Design 前端
    └── src/
        ├── pages/
        │   ├── Home.tsx          # 数据仪表盘
        │   ├── CandidateUpload.tsx # 简历上传+解析+编辑
        │   ├── CandidateList.tsx   # 候选人库
        │   ├── JobsList.tsx        # 岗位列表
        │   ├── JobForm.tsx         # 岗位发布/编辑
        │   └── JobDetail.tsx       # 岗位详情（匹配列表+亮点+筛选+导出）
        ├── services/api.ts         # 接口封装
        └── types/index.ts          # 类型定义
```

## 快速开始

### 环境要求

- Node.js >= 18
- npm >= 9

### 1. 安装依赖

```bash
# 在项目根目录执行：
npm run install:all
```

### 2. 配置大模型API（可选，不配置会使用模拟模式）

复制 `backend/.env.example` 为 `backend/.env`，填写API配置：

```bash
cp backend/.env.example backend/.env
```

编辑 `.env`：
```env
LLM_API_URL=https://api.deepseek.com/v1/chat/completions  # 或其他兼容OpenAI协议的接口
LLM_API_KEY=sk-xxxxxxxxxxxxxxxx
LLM_MODEL=deepseek-chat
EMBEDDING_API_URL=https://api.deepseek.com/v1/embeddings
EMBEDDING_MODEL=deepseek-embedding
```

> **未配置API时**，系统将使用内置的模拟解析和哈希向量，功能可以正常演示。

### 3. 初始化示例数据（推荐）

```bash
cd backend
node initData.js
```

会插入：
- 3 个示例岗位（高级前端、资深Java后端、数据分析师）
- 7 个示例候选人（各种经验、技能组合）
- 5 条示例内部备注
- 已计算好匹配结果

### 4. 启动开发模式（前后端同时运行）

```bash
# 在项目根目录执行：
npm run dev
```

- **前端地址**：http://localhost:5173
- **后端地址**：http://localhost:3001

### 5. 生产模式构建与启动

```bash
# 构建前端
npm run build:frontend

# 启动后端（自动托管前端静态文件）
npm start
# 访问 http://localhost:3001
```

## 使用流程

### 典型招聘流程

1. **发布岗位**：进入「岗位管理」→ 发布新岗位，填写JD和技能要求
2. **上传简历**：进入「简历上传解析」→ 上传候选人PDF简历
3. **确认信息**：审核AI解析结果，手动修正补充信息后保存
4. **查看匹配**：进入岗位详情页，查看按匹配分排序的候选人列表
5. **管理流程**：
   - 设置状态（初筛 → 面试 → 发Offer）
   - 添加内部备注，记录面试评价
   - 按状态/匹配分区间筛选
6. **导出数据**：点击「导出Excel」下载完整候选人列表

### 匹配分计算逻辑

匹配分（0-100分）由以下因素加权：

- **语义相似度（40%）**：岗位与简历文本的Embedding余弦相似度
- **技能匹配度（30%）**：候选人技能与岗位技能要求的匹配率
- **硬性条件（+/-分）**：
  - 学历达标 +分，不达标 -分
  - 经验满足 +分，不满足 -分
  - 地点匹配 +分，不匹配 -分

### Excel导出内容

导出文件包含：匹配分、状态、姓名、性别、年龄、学历、专业、工作年限、当前职位/公司、城市、联系方式、技能标签、匹配亮点、差距项、内部备注。

> 匹配分≥80的行自动标绿，60-79的行自动标黄。

## 核心接口列表

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | /api/candidates/upload | 上传并解析简历 |
| GET | /api/candidates | 候选人列表（支持筛选分页） |
| GET | /api/candidates/:id | 候选人详情 |
| PUT | /api/candidates/:id | 更新候选人信息 |
| PATCH | /api/candidates/:id/status | 更改状态标签 |
| POST | /api/jobs | 发布岗位 |
| GET | /api/jobs | 岗位列表 |
| GET | /api/matches/job/:jobId | 获取岗位的候选人匹配列表 |
| POST | /api/matches/job/:jobId/refresh | 重新计算匹配 |
| GET | /api/matches/job/:jobId/export | 导出匹配结果Excel |
| POST | /api/notes | 添加内部备注 |
| GET | /api/notes/candidate/:id | 查询候选人备注 |

## 目录结构

```
8902/
├── package.json              # 根项目配置（一键启动脚本）
├── backend/
│   ├── package.json
│   ├── .env.example          # 环境变量模板
│   ├── server.js             # Express服务入口
│   ├── database.js           # SQLite初始化与模型定义
│   ├── initData.js           # 示例数据初始化脚本
│   ├── routes/
│   │   ├── candidates.js
│   │   ├── jobs.js
│   │   ├── matches.js
│   │   └── notes.js
│   └── services/
│       ├── llmService.js     # LLM简历解析（含模拟降级）
│       └── embeddingService.js # 向量匹配（含模拟降级）
└── frontend/
    ├── package.json
    ├── vite.config.ts
    ├── tsconfig.json
    └── src/
        ├── App.tsx           # 主布局+路由
        ├── main.tsx
        ├── types/index.ts
        ├── utils/request.ts  # Axios封装
        ├── services/api.ts   # 所有API接口
        ├── styles/global.css
        └── pages/            # 6个页面组件
```

## 常见问题

**Q: 简历上传后解析为空？**
A: 检查文件格式是否为PDF/DOCX/TXT，部分加密PDF可能无法正常解析。建议使用标准格式的简历。

**Q: 匹配分不够准确？**
A: 1) 在岗位JD的「技能要求」中填写精确的技能关键词可大幅提升匹配精度；2) 配置真实的Embedding API可获得比模拟模式更准确的语义匹配。

**Q: Excel导出后中文乱码？**
A: 请使用Excel/WPS打开，本系统导出为标准的UTF-8 BOM编码xlsx格式。

---

**启动命令总览**：
```bash
npm run install:all     # 第一次：安装所有依赖
cd backend && node initData.js  # 可选：初始化示例数据
npm run dev             # 开发模式启动
```
