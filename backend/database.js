import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH.replace('.sqlite', '.json'))
  : path.join(__dirname, 'database.json');

class JsonDatabase {
  constructor() {
    this.data = {
      candidates: [],
      jobs: [],
      candidate_job_matches: [],
      notes: [],
      meta: { nextId: { candidates: 1, jobs: 1, candidate_job_matches: 1, notes: 1 } }
    };
    this.autoSave = true;
    this.saveTimer = null;
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(DB_PATH)) {
        const raw = fs.readFileSync(DB_PATH, 'utf-8');
        this.data = JSON.parse(raw);
        if (!this.data.meta) this.data.meta = { nextId: {} };
        if (!this.data.meta.nextId) this.data.meta.nextId = {};
        for (const table of ['candidates', 'jobs', 'candidate_job_matches', 'notes']) {
          if (!this.data.meta.nextId[table]) {
            this.data.meta.nextId[table] = this.data[table]?.length
              ? Math.max(...this.data[table].map(r => r.id)) + 1
              : 1;
          }
        }
      } else {
        this.saveToDisk();
      }
    } catch (e) {
      console.error('加载数据库失败，使用空数据库:', e.message);
    }
  }

  saveToDisk() {
    try {
      const dir = path.dirname(DB_PATH);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(DB_PATH, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (e) {
      console.error('保存数据库失败:', e.message);
    }
  }

  scheduleSave() {
    if (!this.autoSave) return;
    this.saveToDisk();
  }

  close() {
    this.saveToDisk();
  }

  pragma() {}

  exec(sql) {
    const stmts = sql.split(';').map(s => s.trim()).filter(Boolean);
    for (const stmt of stmts) {
      if (stmt.startsWith('CREATE TABLE')) continue;
      this.prepare(stmt).run();
    }
  }

  prepare(sql) {
    return new JsonStatement(this, sql);
  }
}

class JsonStatement {
  constructor(db, sql) {
    this.db = db;
    this.sql = sql.trim();
    this.analyze();
  }

  analyze() {
    const sql = this.sql;
    const upper = sql.toUpperCase();

    if (upper.startsWith('INSERT INTO')) {
      this.type = 'INSERT';
      const match = sql.match(/INSERT INTO\s+(\w+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)/i);
      if (match) {
        this.table = match[1];
        this.columns = match[2].split(',').map(s => s.trim());
        this.placeholders = match[3].split(',').map(s => s.trim());
      }
    } else if (upper.startsWith('SELECT')) {
      this.type = 'SELECT';
      const fromMatch = sql.match(/FROM\s+(\w+)/i);
      this.table = fromMatch ? fromMatch[1] : null;
      this.isCount = /SELECT\s+COUNT\s*\(\s*\*\s*\)/i.test(sql);
      const whereMatch = sql.match(/WHERE\s+(.+?)(?=\s+ORDER\s+BY|\s+LIMIT|$)/is);
      this.whereClause = whereMatch ? whereMatch[1].trim() : null;
      const orderMatch = sql.match(/ORDER\s+BY\s+(.+?)(?=\s+LIMIT|$)/is);
      if (orderMatch) {
        const parts = orderMatch[1].trim().split(/\s+/);
        this.orderBy = { column: parts[0], direction: (parts[1] || 'ASC').toUpperCase() };
      }
      const limitMatch = sql.match(/LIMIT\s+(\d+)\s*(?:OFFSET\s+(\d+))?/i);
      if (limitMatch) {
        this.limit = parseInt(limitMatch[1]);
        this.offset = limitMatch[2] ? parseInt(limitMatch[2]) : 0;
      }
    } else if (upper.startsWith('UPDATE')) {
      this.type = 'UPDATE';
      const match = sql.match(/UPDATE\s+(\w+)\s+SET\s+(.+?)(?:\s+WHERE\s+(.+))?$/is);
      if (match) {
        this.table = match[1];
        this.setClause = match[2].trim();
        this.whereClause = match[3] ? match[3].trim() : null;
      }
    } else if (upper.startsWith('DELETE FROM')) {
      this.type = 'DELETE';
      const match = sql.match(/DELETE FROM\s+(\w+)(?:\s+WHERE\s+(.+))?$/is);
      if (match) {
        this.table = match[1];
        this.whereClause = match[2] ? match[2].trim() : null;
      }
    }
  }

  bindParams(condition, params) {
    let pIndex = 0;
    return condition.replace(/\?/g, () => {
      const v = params[pIndex++];
      if (typeof v === 'string') return `'${v.replace(/'/g, "''")}'`;
      if (v === null || v === undefined) return 'NULL';
      return String(v);
    });
  }

  evalCondition(cond, row) {
    if (!cond) return true;
    const parts = cond.split(/\s+AND\s+/i);
    for (const part of parts) {
      const eqMatch = part.match(/(\w+)\s*=\s*(.+)$/i);
      if (eqMatch) {
        const col = eqMatch[1].toLowerCase();
        let val = eqMatch[2].trim();
        if (val.startsWith("'") && val.endsWith("'")) {
          val = val.slice(1, -1);
        } else if (val === 'NULL') {
          val = null;
        } else if (!isNaN(Number(val)) && val !== '') {
          val = Number(val);
        }
        const rowVal = row[col];
        if (val === null) {
          if (rowVal !== null && rowVal !== undefined) return false;
        } else if (String(rowVal) !== String(val)) {
          return false;
        }
        continue;
      }
      const likeMatch = part.match(/(\w+)\s+LIKE\s+'%([^%]+)%'/i);
      if (likeMatch) {
        const col = likeMatch[1].toLowerCase();
        const keyword = likeMatch[2].toLowerCase();
        const rowVal = String(row[col] || '').toLowerCase();
        if (!rowVal.includes(keyword)) return false;
        continue;
      }
      const geMatch = part.match(/(\w+)\s*>=\s*(\d+)/i);
      if (geMatch) {
        const col = geMatch[1].toLowerCase();
        const val = Number(geMatch[2]);
        if (Number(row[col]) < val) return false;
        continue;
      }
      const leMatch = part.match(/(\w+)\s*<=\s*(\d+)/i);
      if (leMatch) {
        const col = leMatch[1].toLowerCase();
        const val = Number(leMatch[2]);
        if (Number(row[col]) > val) return false;
        continue;
      }
      const neqMatch = part.match(/(\w+)\s*<>\s*(.+)$/i);
      if (neqMatch) {
        const col = neqMatch[1].toLowerCase();
        let val = neqMatch[2].trim();
        if (val.startsWith("'") && val.endsWith("'")) val = val.slice(1, -1);
        if (String(row[col]) === String(val)) return false;
        continue;
      }
    }
    return true;
  }

  run(...params) {
    const table = this.db.data[this.table];
    if (!table) throw new Error(`表不存在: ${this.table}`);

    if (this.type === 'INSERT') {
      const row = { id: this.db.data.meta.nextId[this.table]++ };
      const flatParams = this.flatten(params);
      let pIdx = 0;
      for (let i = 0; i < this.columns.length; i++) {
        const col = this.columns[i].toLowerCase();
        const placeholder = this.placeholders[i]?.trim();
        let val;
        if (placeholder === '?') {
          val = flatParams[pIdx++];
        } else if (placeholder === "CURRENT_TIMESTAMP") {
          val = new Date().toISOString();
        } else if (placeholder.startsWith("'") && placeholder.endsWith("'")) {
          val = placeholder.slice(1, -1);
        } else if (!isNaN(Number(placeholder)) && placeholder !== '') {
          val = Number(placeholder);
        } else if (placeholder === 'NULL') {
          val = null;
        } else {
          val = placeholder;
        }
        if (col !== 'id') row[col] = val;
      }
      row.created_at = row.created_at || new Date().toISOString();
      row.updated_at = row.updated_at || new Date().toISOString();
      table.push(row);
      this.db.scheduleSave();
      return { lastInsertRowid: row.id, changes: 1 };
    }

    if (this.type === 'UPDATE') {
      const flatParams = this.flatten(params);
      const boundWhere = this.whereClause ? this.bindParams(this.whereClause, flatParams) : null;
      const paramSetStart = (boundWhere?.match(/\?/g) || []).length;

      const setPairs = [];
      const setParts = this.setClause.split(',');
      let remaining = [...flatParams];
      if (paramSetStart > 0) remaining = remaining.slice(paramSetStart);
      let sIdx = 0;
      for (const part of setParts) {
        const m = part.match(/(\w+)\s*=\s*(.+)$/i);
        if (m) {
          const col = m[1].toLowerCase();
          let val = m[2].trim();
          if (val === '?') {
            val = remaining[sIdx++];
          } else if (val === "CURRENT_TIMESTAMP") {
            val = new Date().toISOString();
          } else if (val.startsWith("'") && val.endsWith("'")) {
            val = val.slice(1, -1);
          } else if (!isNaN(Number(val)) && val !== '') {
            val = Number(val);
          } else if (val === 'NULL') {
            val = null;
          }
          setPairs.push([col, val]);
        }
      }

      let changes = 0;
      for (const row of table) {
        if (this.evalCondition(boundWhere, row)) {
          for (const [col, val] of setPairs) {
            if (col !== 'id') row[col] = val;
          }
          row.updated_at = new Date().toISOString();
          changes++;
        }
      }
      this.db.scheduleSave();
      return { changes };
    }

    if (this.type === 'DELETE') {
      const flatParams = this.flatten(params);
      const boundWhere = this.whereClause ? this.bindParams(this.whereClause, flatParams) : null;
      const before = table.length;
      this.db.data[this.table] = table.filter(row => !this.evalCondition(boundWhere, row));
      const changes = before - this.db.data[this.table].length;
      this.db.scheduleSave();
      return { changes };
    }

    return {};
  }

  get(...params) {
    const rows = this._doSelect(params);
    return rows[0] || undefined;
  }

  all(...params) {
    return this._doSelect(params);
  }

  _doSelect(params) {
    const table = this.db.data[this.table];
    if (!table) throw new Error(`表不存在: ${this.table}`);

    const flatParams = this.flatten(params);
    const boundWhere = this.whereClause ? this.bindParams(this.whereClause, flatParams) : null;

    let rows = table.filter(row => this.evalCondition(boundWhere, row));

    if (this.orderBy) {
      const { column, direction } = this.orderBy;
      const col = column.toLowerCase();
      rows.sort((a, b) => {
        let va = a[col];
        let vb = b[col];
        if (typeof va === 'number' && typeof vb === 'number') {
          return direction === 'ASC' ? va - vb : vb - va;
        }
        va = String(va || '');
        vb = String(vb || '');
        return direction === 'ASC' ? va.localeCompare(vb) : vb.localeCompare(va);
      });
    }

    if (this.isCount) {
      return [{ cnt: rows.length }];
    }

    if (this.offset !== undefined) rows = rows.slice(this.offset);
    if (this.limit !== undefined) rows = rows.slice(0, this.limit);

    return rows;
  }

  flatten(params) {
    if (params.length === 1 && Array.isArray(params[0])) return params[0];
    return params;
  }
}

const initDB = () => {
  console.log('JSON文件数据库初始化完成:', DB_PATH);
};

const db = new JsonDatabase();
initDB();

export default db;
