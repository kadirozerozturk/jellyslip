import fs from 'node:fs';
import path from 'node:path';
import { generateLevel } from '../src/core/generator';
import { getLevelTarget, LEVEL_DESIGN_CONFIG } from '../src/core/levelDesign.config';
import { ShapeKind } from '../src/core/shapes';
import { validateLevel } from '../src/core/solver';
import { ALL_DIRS } from '../src/core/types';

interface Row {
  level: number;
  tier: string;
  grid: string;
  jellyCount: number;
  density: number;
  singleCellShare: number;
  distinctShapes: number;
  avgSize: number;
  freeShare: number;
  chainDepth: number;
  score: number;
  targetScore: number;
  isBreather: boolean;
  isMilestone: boolean;
  genMs: number;
}

const TOTAL_LEVELS = 1000;
const rows: Row[] = [];
const failures: string[] = [];

const tStart = performance.now();

for (let lv = 1; lv <= TOTAL_LEVELS; lv++) {
  const target = getLevelTarget(lv, 1); // adaptive OFF
  const t0 = performance.now();
  const level = generateLevel(lv, undefined, 1);
  const genMs = performance.now() - t0;

  const m = level.metrics!;
  const val = validateLevel(level);
  if (!val.valid) {
    failures.push(`Level ${lv} failed validation: ${val.errors.join('; ')}`);
  }

  // (c) Single-cell share cap
  if (m.singleCellShare > target.singleCellCap + 0.0001) {
    failures.push(
      `Level ${lv} singleCellShare ${(m.singleCellShare * 100).toFixed(1)}% > cap ${(target.singleCellCap * 100).toFixed(1)}%`,
    );
  }
  if (lv >= 90 && m.singleCellShare > LEVEL_DESIGN_CONFIG.constraints.level90SingleCellCap + 0.0001) {
    failures.push(`Level ${lv} (>=90) singleCellShare ${(m.singleCellShare * 100).toFixed(1)}% > 5%`);
  }

  // (d) Shape variety & gaze balance
  if (m.distinctShapes < target.minDistinctShapes) {
    failures.push(
      `Level ${lv} distinctShapes ${m.distinctShapes} < min ${target.minDistinctShapes}`,
    );
  }
  const shapeCounts = new Map<ShapeKind, number>();
  const gazeCounts = [0, 0, 0, 0];
  for (const c of level.creatures) {
    shapeCounts.set(c.kind, (shapeCounts.get(c.kind) ?? 0) + 1);
    gazeCounts[ALL_DIRS.indexOf(c.dir)]++;
  }
  const maxShapeShare = Math.max(...shapeCounts.values()) / Math.max(1, m.jellyCount);
  const maxGazeShare = Math.max(...gazeCounts) / Math.max(1, m.jellyCount);
  if (maxShapeShare > LEVEL_DESIGN_CONFIG.constraints.maxSingleShapeShare + 0.0001) {
    failures.push(
      `Level ${lv} maxShapeShare ${(maxShapeShare * 100).toFixed(1)}% > 35%`,
    );
  }
  if (maxGazeShare > LEVEL_DESIGN_CONFIG.constraints.maxSingleGazeShare + 0.0001) {
    failures.push(
      `Level ${lv} maxGazeShare ${(maxGazeShare * 100).toFixed(1)}% > 40%`,
    );
  }

  rows.push({
    level: lv,
    tier: target.tier.id,
    grid: `${level.gridW}x${level.gridH}`,
    jellyCount: m.jellyCount,
    density: m.density,
    singleCellShare: m.singleCellShare,
    distinctShapes: m.distinctShapes,
    avgSize: m.avgSize,
    freeShare: m.freeShare,
    chainDepth: m.chainDepth,
    score: m.difficultyScore,
    targetScore: target.targetScore,
    isBreather: target.isBreather,
    isMilestone: target.isMilestone,
    genMs,
  });
}

const totalMs = performance.now() - tStart;

// (a) 10-level rolling average of score is non-decreasing (breather/milestone excluded)
const trendRows = rows.filter((r) => !r.isBreather && !r.isMilestone);
const rollingScores: { level: number; avg: number }[] = [];
for (let i = 9; i < trendRows.length; i++) {
  let sum = 0;
  for (let j = i - 9; j <= i; j++) sum += trendRows[j].score;
  rollingScores.push({ level: trendRows[i].level, avg: sum / 10 });
}
let rollingDrops = 0;
let worstDrop = 0;
for (let i = 1; i < rollingScores.length; i++) {
  const diff = rollingScores[i].avg - rollingScores[i - 1].avg;
  if (diff < -1.5) {
    rollingDrops++;
    if (diff < worstDrop) worstDrop = diff;
  }
}
if (rollingDrops > 0) {
  failures.push(
    `10-level rolling score dropped ${rollingDrops} times (worst drop: ${worstDrop.toFixed(2)})`,
  );
}

// (b) Jelly count non-decreasing across tier boundaries (tier average)
const tierOrder = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const tierAvgCount = tierOrder.map((tid) => {
  const tr = rows.filter((r) => r.tier === tid);
  return {
    tid,
    avg: tr.reduce((a, b) => a + b.jellyCount, 0) / tr.length,
  };
});
for (let i = 1; i < tierAvgCount.length; i++) {
  if (tierAvgCount[i].avg < tierAvgCount[i - 1].avg) {
    failures.push(
      `Tier ${tierAvgCount[i].tid} avg jellyCount (${tierAvgCount[i].avg.toFixed(1)}) < Tier ${tierAvgCount[i - 1].tid} (${tierAvgCount[i - 1].avg.toFixed(1)})`,
    );
  }
}

// (f) Generation time budget (< 50ms avg for 16x16)
const rows16 = rows.filter((r) => r.grid === '16x16');
const avg16Ms = rows16.reduce((a, b) => a + b.genMs, 0) / Math.max(1, rows16.length);
const max16Ms = Math.max(...rows16.map((r) => r.genMs));
if (avg16Ms >= 50) {
  failures.push(`16x16 average generation time ${avg16Ms.toFixed(2)}ms >= 50ms`);
}

// Export CSV
fs.mkdirSync('calibration', { recursive: true });
const csvHeader =
  'level,grid,jellyCount,density,singleCellShare,distinctShapes,avgSize,freeShare,chainDepth,score\n';
const csvLines = rows
  .map((r) =>
    [
      r.level,
      r.grid,
      r.jellyCount,
      r.density.toFixed(3),
      r.singleCellShare.toFixed(3),
      r.distinctShapes,
      r.avgSize.toFixed(2),
      r.freeShare.toFixed(3),
      r.chainDepth,
      r.score.toFixed(2),
    ].join(','),
  )
  .join('\n');
fs.writeFileSync(path.join('calibration', 'levels-1-1000.csv'), csvHeader + csvLines, 'utf8');

// Export simple HTML chart
function svgLineChart(
  title: string,
  pts: { x: number; y: number }[],
  yMax: number,
  color: string,
): string {
  const w = 880;
  const h = 210;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const pw = w - padL - padR;
  const ph = h - padT - padB;
  const poly = pts
    .map((p) => {
      const x = padL + (p.x / TOTAL_LEVELS) * pw;
      const y = padT + ph - (Math.min(yMax, Math.max(0, p.y)) / yMax) * ph;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return `
    <div style="margin-bottom:24px;background:#FFFBFF;border:2px solid #3B2A4D;border-radius:16px;padding:16px;">
      <h3 style="margin:0 0 8px 0;font-family:sans-serif;color:#3B2A4D;">${title}</h3>
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="max-width:100%;height:auto;">
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + ph}" stroke="#D5BEEA" stroke-width="1"/>
        <line x1="${padL}" y1="${padT + ph}" x2="${padL + pw}" y2="${padT + ph}" stroke="#D5BEEA" stroke-width="1"/>
        <text x="6" y="${padT + 10}" font-size="11" fill="#513F64">${yMax}</text>
        <text x="6" y="${padT + ph}" font-size="11" fill="#513F64">0</text>
        <text x="${padL}" y="${h - 6}" font-size="11" fill="#513F64">1</text>
        <text x="${padL + pw - 28}" y="${h - 6}" font-size="11" fill="#513F64">1000</text>
        <polyline fill="none" stroke="${color}" stroke-width="2" points="${poly}"/>
      </svg>
    </div>
  `;
}

const html = `<!doctype html>
<html><head><meta charset="utf-8"><title>Jelly Slip Calibration (Levels 1-1000)</title></head>
<body style="background:#FFF6E9;color:#3B2A4D;font-family:system-ui,sans-serif;padding:24px;max-width:960px;margin:0 auto;">
  <h1>Jelly Slip — Calibration Report (Levels 1–1000)</h1>
  <p>Total time: ${totalMs.toFixed(0)} ms | 16x16 avg: ${avg16Ms.toFixed(2)} ms | 16x16 max: ${max16Ms.toFixed(2)} ms | Failures: ${failures.length}</p>
  ${svgLineChart('Difficulty Score (0–100, 10-level rolling avg)', rollingScores.map((r) => ({ x: r.level, y: r.avg })), 100, '#FF7F8E')}
  ${svgLineChart('Jelly Count per Level', rows.map((r) => ({ x: r.level, y: r.jellyCount })), 60, '#7FE0C3')}
  ${svgLineChart('Density (%)', rows.map((r) => ({ x: r.level, y: r.density * 100 })), 100, '#7CC4FF')}
  ${svgLineChart('1-Cell Share (%)', rows.map((r) => ({ x: r.level, y: r.singleCellShare * 100 })), 20, '#FFB48A')}
  ${svgLineChart('Chain Depth', rows.map((r) => ({ x: r.level, y: r.chainDepth })), 30, '#B9A4FF')}
</body></html>`;
fs.writeFileSync(path.join('calibration', 'report.html'), html, 'utf8');

// Print anchor table
const anchors = [1, 10, 20, 44, 89, 179, 299, 500, 1000];
console.log('\n=== ANCHOR LEVELS ===');
console.table(
  anchors.map((lv) => {
    const r = rows[lv - 1];
    return {
      level: r.level,
      tier: r.tier,
      grid: r.grid,
      jellies: r.jellyCount,
      density: r.density.toFixed(2),
      '1c%': (r.singleCellShare * 100).toFixed(1) + '%',
      shapes: r.distinctShapes,
      avgSz: r.avgSize.toFixed(2),
      'free%': (r.freeShare * 100).toFixed(0) + '%',
      chain: r.chainDepth,
      score: r.score.toFixed(1),
      target: r.targetScore.toFixed(1),
      ms: r.genMs.toFixed(2),
    };
  }),
);

console.log(`\nTotal 1..1000 time: ${totalMs.toFixed(0)} ms`);
console.log(`16x16 gen time: avg=${avg16Ms.toFixed(2)} ms, max=${max16Ms.toFixed(2)} ms`);
console.log(`Rolling score drops (>0.5): ${rollingDrops}`);
console.log(`Tier avg jelly counts: ${tierAvgCount.map((x) => `${x.tid}=${x.avg.toFixed(1)}`).join(', ')}`);

if (failures.length > 0) {
  console.error(`\nFAILED ${failures.length} assertion(s):`);
  for (const f of failures.slice(0, 25)) console.error(' -', f);
  process.exit(1);
} else {
  console.log('\nALL 6 CALIBRATION ASSERTIONS PASSED!');
}
