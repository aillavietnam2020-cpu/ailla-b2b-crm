// Chép DNA chuẩn + quy tắc viết vào máy chủ web để viết bài SEO (web không đọc được ổ D).
// DNA đổi thì chạy lại: node scripts/nap-dna-seo.mjs  rồi đưa web lên.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HUB = 'D:/Shared drives/01 Tư liệu chung/00_AILLA KNOWLEDGE HUB - TÀI LIỆU CHÍNH THỨC';
const doc = (f) => readFileSync(f, 'utf8').replace(/\r/g, '');
const dna = doc(`${HUB}/01_TỔNG QUAN & ĐỊNH VỊ THƯƠNG HIỆU AILLA/DNA-AILLA-CHUAN.md`);
const so = `${HUB}/08_THAY ĐỔI & BÀI HỌC/SỔ THAY ĐỔI - bao bì, công thức, claim.md`;
const quyTac = doc(path.join(os.homedir(), '.claude/skills/viet-bai-seo-ailla/SKILL.md')).replace(/^---[\s\S]*?---\n/, '');

const phan = dna.split(/^(?=## |### 4\.\d)/m);
const sanPham = {};
for (const p of phan) {
  const m = p.match(/^### 4\.(\d+)\. (.+)/);
  if (m && +m[1] <= 21) sanPham[m[2].trim()] = p;
}
const data = {
  ngay: new Date().toISOString().slice(0, 10),
  chung: phan.filter((p) => /^## [0-5]\. /.test(p)).join('\n'),
  sanPham,
  thayDoi: existsSync(so) ? doc(so) : '',
  quyTac,
};
if (Object.keys(sanPham).length !== 21) throw new Error('DNA phải có 21 sản phẩm, đang đọc được ' + Object.keys(sanPham).length);
writeFileSync('src/server/lib/seoDna.json', JSON.stringify(data));
console.log('Đã chép DNA ngày', data.ngay);
