#!/usr/bin/env node
// scripts/build-geo-regions.js — بيبني جدول "المحافظة/المنطقة من الـ IP" (data/geo/regions.json).
//
// المصدر: DB-IP IP to City Lite (مجاني، رخصة CC BY 4.0 — لازم نكتب "IP geolocation by DB-IP"
// في الأماكن اللي بتعرض النتيجة). بينزل كل شهر: https://db-ip.com/db/download/ip-to-city-lite
// وبينزل كمان قاعدة الدول من نفس الشهر (DB-IP IP to Country Lite, MMDB) → data/geo/dbip-country.mmdb
// عشان الاتنين يتفقوا (utils/geo.js).
//
// الاستخدام (مرة كل كام شهر، النتيجة بتترفع مع الكود):
//   node scripts/build-geo-regions.js                 ← بينزل ملف الشهر ده
//   node scripts/build-geo-regions.js path/to/dbip-city-lite-YYYY-MM.csv.gz
//
// بناخد الدول العربية بس (مصر أولًا) عشان الملف يفضل صغير، والنطاقات المتلاصقة اللي ليها
// نفس المنطقة بتتدمج في نطاق واحد.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const https = require('https');
const readline = require('readline');
const net = require('net');

const COUNTRIES = new Set(['EG', 'SA', 'AE', 'KW', 'QA', 'BH', 'OM', 'JO', 'IQ', 'LB', 'LY', 'SD', 'PS', 'MA', 'DZ', 'TN', 'YE', 'SY']);
const OUT = path.join(__dirname, '..', 'data', 'geo', 'regions.json');

function v4num(ip) { return ip.split('.').reduce((n, p) => n * 256 + Number(p), 0); }
/** أول 64 بت من IPv6 (البادئة — كفاية لتحديد المكان) كنص hex طوله 16 */
function v6prefix(ip) {
  const [head, tail] = ip.split('::');
  const h = head ? head.split(':') : [];
  const t = tail !== undefined ? (tail ? tail.split(':') : []) : null;
  const groups = t === null ? h : [...h, ...Array(8 - h.length - t.length).fill('0'), ...t];
  return groups.slice(0, 4).map((g) => g.padStart(4, '0')).join('');
}

function csvFields(line) {
  const out = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"') q = true;
    else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur);
  return out;
}

function download(url, dest) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode !== 200) { reject(new Error(`HTTP ${res.statusCode} ${url}`)); res.resume(); return; }
      const f = fs.createWriteStream(dest); res.pipe(f); f.on('finish', () => f.close(() => resolve(dest)));
    }).on('error', reject);
  });
}

async function main() {
  let src = process.argv[2];
  const month = new Date().toISOString().slice(0, 7);
  if (!src) {
    src = path.join(require('os').tmpdir(), `dbip-city-lite-${month}.csv.gz`);
    if (!fs.existsSync(src)) { console.log('downloading', month); await download(`https://download.db-ip.com/free/dbip-city-lite-${month}.csv.gz`, src); }
  }
  const regions = []; const regionIdx = new Map();
  const idxOf = (cc, r) => { const k = `${cc}|${r}`; if (!regionIdx.has(k)) { regionIdx.set(k, regions.length); regions.push([cc, r]); } return regionIdx.get(k); };
  const v4 = []; const v6 = [];
  const rl = readline.createInterface({ input: fs.createReadStream(src).pipe(zlib.createGunzip()), crlfDelay: Infinity });
  for await (const line of rl) {
    if (!line) continue;
    const f = csvFields(line);
    const cc = f[3];
    if (!COUNTRIES.has(cc) || !f[4]) continue;
    const idx = idxOf(cc, f[4].trim());
    if (net.isIPv4(f[0])) {
      const s = v4num(f[0]); const e = v4num(f[1]);
      const last = v4[v4.length - 1];
      if (last && last[2] === idx && last[1] + 1 === s) last[1] = e; else v4.push([s, e, idx]);
    } else if (net.isIPv6(f[0])) {
      const s = v6prefix(f[0]); const e = v6prefix(f[1]);
      const last = v6[v6.length - 1];
      if (last && last[2] === idx && (last[1] === s || BigInt('0x' + last[1]) + 1n === BigInt('0x' + s))) last[1] = e; else v6.push([s, e, idx]);
    }
  }
  // قاعدة الدول من نفس الشهر
  const ym = path.basename(src).match(/\d{4}-\d{2}/)?.[0] || month;
  const mmdbGz = path.join(require('os').tmpdir(), `dbip-country-lite-${ym}.mmdb.gz`);
  if (!fs.existsSync(mmdbGz)) await download(`https://download.db-ip.com/free/dbip-country-lite-${ym}.mmdb.gz`, mmdbGz);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(path.join(path.dirname(OUT), 'dbip-country.mmdb'), zlib.gunzipSync(fs.readFileSync(mmdbGz)));
  v4.sort((a, b) => a[0] - b[0]); v6.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const out = {
    source: `DB-IP IP to City Lite ${path.basename(src).match(/\d{4}-\d{2}/)?.[0] || month} (CC BY 4.0, https://db-ip.com)`,
    regions, v4: v4.flat(), v6: v6.flat(),
  };
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(out));
  console.log(`regions ${regions.length} · v4 ${v4.length} · v6 ${v6.length} · ${(fs.statSync(OUT).size / 1e6).toFixed(2)} MB → ${OUT}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
