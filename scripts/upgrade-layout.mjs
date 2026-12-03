import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { db } from '../server/db.js';
import { applyLayoutUpgrade, layoutVersion, planLayoutUpgrade, restoreLayoutUpgrade, upgradeApplied } from '../server/layout-upgrade.js';

const args = process.argv.slice(2);
if (args.some(arg => arg !== '--apply' && !arg.startsWith('--restore='))) throw new Error('Chỉ hỗ trợ --apply và --restore=đường-dẫn-backup.json');
const sql = db();
const restoring = args.find(arg => arg.startsWith('--restore='));
if (restoring) {
  if (!args.includes('--apply')) throw new Error('Khôi phục cần --apply. Thao tác đưa các phần đã nâng cấp về nội dung trong bản sao lưu.');
  const backup = JSON.parse(await readFile(resolve(restoring.slice('--restore='.length)), 'utf8'));
  await restoreLayoutUpgrade(sql, backup);
  console.log('Đã khôi phục các phần giao diện. Giá gói và yêu cầu tư vấn được giữ nguyên.');
} else if (await upgradeApplied(sql)) {
  console.log('Bản giao diện này đã được áp dụng. Giữ nguyên các chỉnh sửa sau nâng cấp.');
} else {
  const records = await sql`SELECT section, data, revision FROM site_content ORDER BY section`;
  const changes = planLayoutUpgrade(records);
  console.log('Phiên bản: ' + layoutVersion);
  for (const change of changes) console.log('- ' + change.section + (Array.isArray(change.data) ? ': ' + change.data.length + ' mục' : ': cập nhật chữ / ảnh'));
  if (!args.includes('--apply')) console.log('Chỉ xem trước; chưa ghi database. Áp dụng bằng npm run db:upgrade-layout -- --apply');
  else {
    await mkdir('backups', { recursive: true });
    const file = 'backups/' + layoutVersion + '-' + Date.now() + '.json';
    await writeFile(file, JSON.stringify({ version: layoutVersion, sections: changes.map(item => item.section), records }, null, 2), { mode: 0o600 });
    await applyLayoutUpgrade(sql, records);
    console.log('Đã nâng cấp. Bản sao lưu: ' + file);
  }
}
