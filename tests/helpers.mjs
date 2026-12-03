import { PGlite } from '@electric-sql/pglite';
import { neonConfig } from '@neondatabase/serverless';
import { randomBytes, scryptSync } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { db, initialize } from '../server/db.js';
import admin from '../api/admin.js';
import adminPage from '../api/admin-page.js';
import content from '../api/content.js';
import leads from '../api/leads.js';
import servicePage from '../api/service-page.js';

export async function testDatabase() {
  const pg = new PGlite();
  process.env.DATABASE_URL = 'postgresql://test:test@local-test.invalid/test';
  process.env.ADMIN_USERNAME = 'test-admin';
  const salt = randomBytes(16).toString('hex');
  process.env.ADMIN_PASSWORD_HASH = salt + ':' + scryptSync('test-password-only', salt, 64).toString('hex');
  delete process.env.VERCEL_ENV;
  delete process.env.VERCEL;
  delete process.env.RESEND_API_KEY;
  delete process.env.RESEND_FROM_EMAIL;
  const encode = (value, type) => {
    if (value === null || value === undefined) return null;
    if (type === 114 || type === 3802) return JSON.stringify(value);
    if (Array.isArray(value)) return '{' + value.map(s => '"' + String(s).replaceAll('\\', '\\\\').replaceAll('"', '\\"') + '"').join(',') + '}';
    if (typeof value === 'boolean') return value ? 't' : 'f';
    if (value instanceof Date) return value.toISOString();
    return String(value);
  };
  neonConfig.fetchFunction = async (_url, options) => {
    const payload = JSON.parse(options.body);
    const run = async (tx, query) => {
      const result = await tx.query(query.query, query.params);
      return { fields: result.fields, rows: result.rows.map(row => result.fields.map(field => encode(row[field.name], field.dataTypeID))),
        rowCount: result.affectedRows ?? result.rows.length, command: query.query.trim().split(/\s/)[0] };
    };
    try {
      const data = payload.queries
        ? { results: await pg.transaction(async tx => { const results = []; for (const query of payload.queries) results.push(await run(tx, query)); return results; }) }
        : await run(pg, payload);
      return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
    } catch (error) {
      return new Response(JSON.stringify({ message: error.message, code: error.code, severity: 'ERROR' }), { status: 400 });
    }
  };
  await initialize();
  return { pg, sql: db() };
}

export async function testSite() {
  const database = await testDatabase();
  const root = resolve('dist');
  const routes = new Map([['/api/admin', admin], ['/admin', adminPage], ['/api/content', content], ['/api/leads', leads]]);
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
  const server = createServer(async (req, res) => {
    const pathname = new URL(req.url, 'http://local').pathname;
    const handler = routes.get(pathname) || (pathname.startsWith('/dich-vu/') ? servicePage : null);
    if (handler) return handler(req, res);
    try {
      const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
      if (!file.startsWith(root + sep)) throw new Error('Invalid path');
      const data = await readFile(file);
      res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream'); res.end(data);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port;
  return { ...database, url, stop: async () => { await new Promise(resolve => server.close(resolve)); await database.pg.close(); } };
}
