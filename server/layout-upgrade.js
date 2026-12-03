import { isDeepStrictEqual } from 'node:util';
import defaults from '../site-defaults.js';
import { pageVisibilityDefaults, serviceVideos } from '../site-model.js';

export const layoutVersion = 'tri-layout-2026-12';

const normalizedLabel = value => (value || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// Ghép mục từng được thêm bằng UUID khi có đúng một nhãn tương ứng.
function matchImportedItems(current, aliases) {
  const result = structuredClone(current);
  for (const [id, labels] of Object.entries(aliases)) {
    if (result.some(item => item.id === id)) continue;
    const matches = result.filter(item => labels.includes(normalizedLabel(item.alt || item.discoverTitle)));
    if (matches.length === 1) matches[0].id = id;
  }
  return result;
}

function mergeSamples(samples, current, fields) {
  const existing = new Map(current.map(item => [item.id, item]));
  const known = new Set(samples.map(item => item.id));
  return [
    ...samples.map(sample => {
      const before = existing.get(sample.id);
      const patch = fields ? Object.fromEntries(fields.map(key => [key, sample[key]])) : sample;
      return { ...(before || sample), ...patch, enabled: before?.enabled ?? sample.enabled };
    }),
    ...current.filter(item => !known.has(item.id))
  ];
}

export function planLayoutUpgrade(records) {
  const before = Object.fromEntries(records.map(row => [row.section, row]));
  for (const section of ['contact', 'home', 'services', 'banners', 'interests']) {
    if (!before[section]) throw new Error('Chạy npm run db:init trước khi nâng cấp.');
  }
  const contact = { ...defaults.contact, ...before.contact.data };
  for (const key of ['role', 'logo', 'publicEmail', 'contactPortrait', 'ticker']) contact[key] = defaults.contact[key];
  const data = {
    contact,
    home: { ...before.home.data, ...defaults.home },
    services: mergeSamples(defaults.services, before.services.data,
      ['label', 'title', 'description', 'benefits', 'image', 'alt', 'caption', 'steps']),
    banners: mergeSamples(defaults.banners, matchImportedItems(before.banners.data, {
      'poster-11': ['tv360', 'truyen hinh tv360', 'truyen hinh viettel tv360'],
      'poster-12': ['home camera', 'home camera viettel'],
      'poster-13': ['tendoo van tai', 'tendoo van tai giam sat hanh trinh o to']
    })),
    interests: mergeSamples(defaults.interests, before.interests.data),
    videos: mergeSamples(defaults.videos, matchImportedItems(before.videos?.data ?? serviceVideos(before.services.data), {
      'video-tammi': ['tammi', 'tammi viettel', 'huong dan tai va su dung ung dung tammi viettel']
    })),
    pageVisibility: { ...pageVisibilityDefaults, ...before.pageVisibility?.data, faq: false }
  };
  return Object.entries(data).filter(([section, next]) => !isDeepStrictEqual(before[section]?.data, next))
    .map(([section, next]) => ({ section, data: next, revision: before[section]?.revision ?? 0 }));
}

async function snapshotGuard(sql, records) {
  // Khóa và đối chiếu revision trong cùng transaction với các thay đổi bên dưới.
  return [
    sql`SELECT section FROM site_content ORDER BY section FOR UPDATE`,
    sql`SELECT 1 / CASE WHEN NOT EXISTS (
      SELECT 1 FROM site_content c FULL JOIN jsonb_to_recordset(${JSON.stringify(records.map(({ section, revision }) => ({ section, revision })))}::jsonb)
      AS expected(section text, revision integer) USING (section)
      WHERE c.revision IS DISTINCT FROM expected.revision
    ) THEN 1 ELSE 0 END AS unchanged`
  ];
}

export async function upgradeApplied(sql) {
  const [table] = await sql`SELECT to_regclass('public.site_migrations') AS name`;
  if (!table.name) return false;
  const rows = await sql`SELECT version FROM site_migrations WHERE version = ${layoutVersion}`;
  return rows.length > 0;
}

export async function applyLayoutUpgrade(sql, records) {
  if (await upgradeApplied(sql)) return [];
  const changes = planLayoutUpgrade(records);
  const guard = await snapshotGuard(sql, records);
  await sql.transaction([
    sql`CREATE TABLE IF NOT EXISTS site_migrations (version text PRIMARY KEY, backup jsonb NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`,
    ...guard,
    ...changes.map(({ section, data, revision }) => revision === 0
      ? sql`INSERT INTO site_content (section, data) VALUES (${section}, ${JSON.stringify(data)}::jsonb)`
      : sql`UPDATE site_content SET data = ${JSON.stringify(data)}::jsonb, revision = revision + 1 WHERE section = ${section}`),
    sql`INSERT INTO site_migrations (version, backup) VALUES (${layoutVersion}, ${JSON.stringify({ records, sections: changes.map(item => item.section) })}::jsonb)`
  ]);
  return changes;
}

export async function restoreLayoutUpgrade(sql, backup) {
  if (backup.version !== layoutVersion || !Array.isArray(backup.records) || !Array.isArray(backup.sections) ||
      backup.sections.some(section => !['contact', 'home', 'services', 'banners', 'interests', 'videos', 'pageVisibility'].includes(section))) {
    throw new Error('Bản sao lưu giao diện không hợp lệ.');
  }
  const current = await sql`SELECT section, data, revision FROM site_content ORDER BY section`;
  const guard = await snapshotGuard(sql, current);
  await sql.transaction([
    ...guard,
    ...backup.sections.map(section => {
      const previous = backup.records.find(row => row.section === section);
      return previous
        ? sql`INSERT INTO site_content (section, data) VALUES (${section}, ${JSON.stringify(previous.data)}::jsonb)
            ON CONFLICT (section) DO UPDATE SET data = EXCLUDED.data, revision = site_content.revision + 1`
        : sql`DELETE FROM site_content WHERE section = ${section}`;
    }),
    sql`DELETE FROM site_migrations WHERE version = ${layoutVersion}`
  ]);
}
