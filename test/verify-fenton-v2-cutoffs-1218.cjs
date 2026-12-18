// verify-fenton-v2-cutoffs-1218.cjs — every size-at-birth cutoff in
// FENTON_WEIGHT equals the official Fenton 2025 v2 table (2026-12-18).
//
// Source: "Fenton 2025 meta-analysis for size for gestational age (small,
// large and appropriate) assignment at birth. V2", the one-page PDF on
// ucalgary.ca/fenton (downloaded 2026-12-17). Fenton TR, Elmrayed S, Alshaikh
// BN. Paediatr Perinat Epidemiol 2025;39(6):543-55. doi:10.1111/ppe.70035,
// PMID 40534585. CC BY-NC-ND 4.0: the numbers below are copied unchanged.
//
// The table gives the 3rd, 10th, 90th and 97th centiles in grams for each
// completed week 22-42, girls and boys: 21 x 4 x 2 = 168 cells. This harness
// compares all 168 against data.js and fails on any difference, however small.
// The 50th is not in the v2 table, so it is not checked here.
//
// On 2026-12-17 a thesis session that had copied FENTON_WEIGHT found 9 rows
// off this table by 1-3 g. A full compare on 2026-12-18 found 37 cells in
// 22 rows off by 1-4 g (girls 23, 25, 28, 30-35, 37-39; boys 23-25, 30-35,
// 42); all are corrected in the same commit. The 2026-09-05 re-check had left
// GA <=35 and GA 42 alone because they were "within +-4 g" of this table.
//
// NEGATIVE CONTROL: run against the commit before the fix (9a444c2):
//   d=$(mktemp -d); git archive --format=tar 9a444c2 | tar -x -C "$d"
//   cp test/verify-fenton-v2-cutoffs-1218.cjs "$d/test/"
//   ( cd "$d" && node test/verify-fenton-v2-cutoffs-1218.cjs )
// Expected there: 37 cells differ (37 FAILED, 173 passed), exit 1.

const fs = require('fs');
const vm = require('vm');
const path = require('path');

// [week, girls p3, p10, p90, p97, boys p3, p10, p90, p97], as printed.
const V2 = [
  [22,  359,  392,  558,  603,  367,  411,  599,  643],
  [23,  423,  464,  662,  713,  436,  488,  704,  754],
  [24,  492,  542,  774,  832,  511,  571,  820,  876],
  [25,  570,  631,  902,  968,  594,  665,  953, 1018],
  [26,  658,  729, 1044, 1120,  684,  767, 1102, 1177],
  [27,  753,  834, 1197, 1285,  785,  877, 1263, 1352],
  [28,  854,  944, 1359, 1463,  899,  996, 1436, 1544],
  [29,  964, 1062, 1536, 1660, 1025, 1125, 1623, 1757],
  [30, 1086, 1194, 1735, 1882, 1159, 1263, 1826, 1990],
  [31, 1220, 1340, 1958, 2130, 1300, 1413, 2046, 2237],
  [32, 1366, 1501, 2199, 2394, 1450, 1577, 2282, 2496],
  [33, 1524, 1673, 2447, 2663, 1616, 1757, 2535, 2766],
  [34, 1691, 1856, 2699, 2932, 1792, 1949, 2796, 3044],
  [35, 1863, 2042, 2954, 3203, 1970, 2143, 3056, 3317],
  [36, 2034, 2229, 3204, 3468, 2141, 2330, 3306, 3579],
  [37, 2213, 2419, 3436, 3707, 2317, 2523, 3558, 3838],
  [38, 2410, 2620, 3645, 3916, 2494, 2714, 3791, 4075],
  [39, 2590, 2801, 3828, 4098, 2655, 2888, 4000, 4288],
  [40, 2736, 2953, 4002, 4276, 2801, 3040, 4178, 4471],
  [41, 2828, 3051, 4128, 4410, 2927, 3171, 4324, 4620],
  [42, 2859, 3087, 4184, 4470, 2973, 3215, 4352, 4643],
];

global.window = global.window || {};
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'data.js'), 'utf8'));
const FW = window.NEOFEED_DATA.FENTON_WEIGHT;

// data.js row: [GA, p3, p10, p50, p90, p97]; the 50th (index 3) is skipped.
const COLS = [['p3', 1], ['p10', 2], ['p90', 4], ['p97', 5]];
let pass = 0, fail = 0;
const diffs = [];

for (const [sex, off] of [['girls', 1], ['boys', 5]]) {
  for (const row of V2) {
    const wk = row[0];
    const got = FW[sex].find((r) => r[0] === wk);
    if (!got) { fail++; diffs.push(`${sex} ${wk}: row missing`); continue; }
    COLS.forEach(([name, idx], i) => {
      const want = row[off + i];
      if (got[idx] === want) pass++;
      else { fail++; diffs.push(`${sex} ${wk} ${name}: data.js ${got[idx]}, v2 ${want} (${got[idx] - want > 0 ? '+' : ''}${got[idx] - want} g)`); }
    });
  }
}

// The 50th sits between the 10th and the 90th in every row 22-42, so the
// corrected cutoffs did not cross the median the table keeps from its LMS.
for (const sex of ['girls', 'boys']) {
  for (const r of FW[sex].filter((r) => r[0] <= 42)) {
    if (r[1] < r[2] && r[2] < r[3] && r[3] < r[4] && r[4] < r[5]) pass++;
    else { fail++; diffs.push(`${sex} ${r[0]}: centiles not in order ${r.slice(1).join(', ')}`); }
  }
}

console.log('Fenton 2025 v2 size-at-birth cutoffs vs data.js FENTON_WEIGHT');
console.log(`cells compared: ${V2.length * 2 * COLS.length} (weeks 22-42, girls and boys, p3/p10/p90/p97)`);
diffs.forEach((d) => console.log('  DIFF ' + d));
console.log(`${pass} passed, ${fail} failed`);
console.log(fail ? `${fail} FAILED` : 'ALL PASS: 0 cells differ');
process.exit(fail ? 1 : 0);
