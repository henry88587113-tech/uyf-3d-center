// 7개국어 사전 정합성 테스트 (모든 행 7개 언어 · 코드에서 쓰는 t('키') 모두 존재)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DICT, LANGS } from '../js/data/i18n-dict.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) { pass++; } else { fail++; console.log('  ✗ FAIL:', msg); } }

ok(LANGS.length === 7, '7개국어 (KO·EN·JA·ZH·VI·ID·ES)');
ok(LANGS.map((l) => l.code).join(',') === 'ko,en,ja,zh,vi,id,es', '언어 코드 순서');
let rows = 0, empty = 0, badLen = 0;
Object.entries(DICT).forEach(([key, vals]) => {
  rows++;
  if (!Array.isArray(vals) || vals.length !== 7) { badLen++; console.log('  ✗ 길이≠7:', key); return; }
  vals.forEach((v, i) => { if (typeof v !== 'string' || !v.trim()) { empty++; console.log(`  ✗ 빈 번역: ${key}[${i}]`); } });
  if (new Set(vals.map((v) => v.trim())).size === 1 && vals[0].length > 6 && /[가-힣]/.test(vals[0])) {
    // 한국어만 그대로 남은 키 (브랜드/명칭 등 의도된 것은 제외)
    fail++; console.log(`  ✗ 번역 누락 의심(모두 한국어 동일): ${key}`);
  }
});
ok(badLen === 0, '모든 행 7개 언어 길이');
ok(empty === 0, '모든 번역 비어 있지 않음');
console.log(`    사전 ${rows}키 × 7개 언어`);

// 소스에서 사용하는 t('키') 전부 존재 확인
function walk(dir) {
  let out = [];
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) { if (f.name === 'vendor') continue; out = out.concat(walk(p)); }
    else if (f.name.endsWith('.js')) out.push(p);
  }
  return out;
}
const files = walk(path.join(ROOT, 'js'));
const used = new Map();
const re = /\bt\(\s*'([A-Za-z0-9_.]+)'/g;
files.forEach((f) => {
  const src = fs.readFileSync(f, 'utf8');
  let m;
  while ((m = re.exec(src))) used.set(m[1], path.relative(ROOT, f));
});
const missing = [...used.keys()].filter((k) => !(k in DICT));
ok(missing.length === 0, `t('키') 모두 사전에 존재 (누락: ${missing.slice(0, 8).join(', ')})`);
console.log(`    코드에서 쓰는 t('키') ${used.size}개 확인`);

// 동적 키(home.step1t 등) 명시 확인
const dynamic = ['home.step1t', 'home.step1d', 'home.step2t', 'home.step2d', 'home.step3t', 'home.step3d',
  'how.s1t', 'how.s1d', 'how.s2t', 'how.s2d', 'how.s3t', 'how.s3d', 'how.s4t', 'how.s4d'];
dynamic.forEach((k) => ok(k in DICT, `동적 키 존재: ${k}`));

console.log(`\n${fail === 0 ? '✅ PASS' : '❌ FAIL'} — i18n 정합성 ${pass} 통과 / ${fail} 실패`);
process.exit(fail === 0 ? 0 : 1);
