import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchLiveCoursePayload } from '../src/utils/liveSources.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const payload = await fetchLiveCoursePayload();
  const outPath = path.resolve(__dirname, '..', 'public', 'courses.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');

  console.log(
    `Synced ${payload.courses.length} courses (BOB: ${payload.counts.BOB}, Centrum: ${payload.counts.Centrum}, source: ${payload.source}) -> public/courses.json`,
  );
  if (payload.warnings.length > 0) {
    console.warn('Warnings:', payload.warnings.join(' | '));
  }
}

main().catch((err) => {
  console.error('Failed to sync courses:', err);
  process.exit(1);
});
