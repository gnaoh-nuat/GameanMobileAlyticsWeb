// Xuất dữ liệu giả (cùng seed với api mock) ra fixtures/fake/ theo đúng cấu trúc `train_away.event`.
// Thư mục này không commit (.gitignore). Chạy: npm run fake:export -w @trainaway/api

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../src/config';
import { generateFakeDocs } from '../src/sources/mock/generate';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'fake');
mkdirSync(out, { recursive: true });

const today = loadConfig().today();
const docs = generateFakeDocs({ today });
writeFileSync(join(out, 'fake_events.json'), JSON.stringify(docs, null, 2) + '\n');

console.log(`Hôm nay (mock): ${today}. Đã ghi ${docs.length} event vào ${out}`);
