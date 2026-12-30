/**
 * 《神奇之门》评测 —— 默认跳过，需要真实模型
 *
 * 跑法：
 *   ollama serve
 *   QIMEN_BOOK_EVAL=1 OLLAMA_TEMPERATURE=0 OLLAMA_SEED=42 npx vitest run tests/bookEval.integration.test.ts
 *   （不固定采样就别拿两次结果比较：同一案例两次跑结论可以完全不同）
 *   （QIMEN_BOOK_EVAL_PROVIDER=anthropic ANTHROPIC_API_KEY=... 改用 Claude）
 *
 * 两项指标，都按 tune/holdout 分开报：
 *  1. 分类：书上每个案例的章节就是事类的标准答案
 *  2. 应期：AI 的结论里有没有书上推出的那个应期。同时记规则工具的候选里有没有 ——
 *     工具有而 AI 没说 = 提示词问题（可调）；工具本身就没有 = 规则引擎缺口。
 *
 * 报告写入 .book-eval/，每轮调优前后各跑一次对比。
 * ⚠ 调提示词只看 tune 集；holdout 只在定稿时看，否则就是对着答案调。
 */

import { describe, it, afterAll } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createBackend, OLLAMA_MODEL, OLLAMA_SAMPLING } from '../lib/agents/llm';
import { classify } from '../lib/agents/classifier';
import { runPipeline } from '../lib/agents/pipeline';
import { generateChart } from '../lib/qimen/algorithm';
import { analyzeTiming } from '../lib/qimen/interpretation/timing';
import { analyzeYongShen } from '../lib/qimen/interpretation/yongShenAnalysis';
import type { PalaceIndex } from '../lib/qimen/constants';
import type { PipelineEvent } from '../lib/agents/types';
import { CASES, TIMING, CHAPTER_TO_EVENT, questionFromLabel, splitOf, matchTiming, candidatesContain } from './bookEval';

const ENABLED = process.env.QIMEN_BOOK_EVAL === '1';
const PROVIDER = process.env.QIMEN_BOOK_EVAL_PROVIDER === 'anthropic' ? 'anthropic' : 'local';
const d = ENABLED ? describe : describe.skip;

const report = {
  startedAt: new Date().toISOString(),
  provider: PROVIDER,
  model: PROVIDER === 'local' ? OLLAMA_MODEL : 'claude',
  sampling: PROVIDER === 'local' ? OLLAMA_SAMPLING : 'anthropic default',
  classification: [] as Array<Record<string, unknown>>,
  timing: [] as Array<Record<string, unknown>>,
};

function rate(rows: Array<Record<string, unknown>>, key: string, split: string) {
  const s = rows.filter(r => r.split === split);
  return `${s.filter(r => r[key]).length}/${s.length}`;
}

d(`《神奇之门》评测（${report.model}）`, () => {
  const backend = createBackend(PROVIDER, process.env.ANTHROPIC_API_KEY);

  it('分类与书载章节一致', async () => {
    const qs = CASES.map(c => ({ c, q: questionFromLabel(c.label) })).filter(x => x.q);
    for (const [i, { c, q }] of qs.entries()) {
      const expected = CHAPTER_TO_EVENT[c.chapter];
      const r = await classify(backend, q!, new Date(c.datetime.year, c.datetime.month - 1, c.datetime.day, c.datetime.hour, c.datetime.minute));
      report.classification.push({
        id: c.id, split: splitOf(i), question: q, expected, got: r.eventType,
        alternative: r.alternative, confidence: r.confidence, correct: r.eventType === expected,
      });
    }
  }, 1_800_000);

  it('应期与书载断语一致', async () => {
    const entries = TIMING.filter(t => t.chartMatches);
    for (const [i, t] of entries.entries()) {
      const c = CASES.find(x => x.id === t.caseId)!;
      const eventType = CHAPTER_TO_EVENT[c.chapter];
      const chartInput = { ...c.datetime, method: '拆补法' as const };

      // 规则基线：工具的候选里有没有书上的应期
      const chart = generateChart(chartInput);
      const palaces = analyzeYongShen(chart, eventType).locations
        .map(l => l.palace).filter((p): p is PalaceIndex => p !== null);
      const candidateValues = analyzeTiming(chart, palaces).candidates.map(x => x.value);

      const tools: string[] = [];
      // 每轮评估的判定、打回与降级原因：只看最终命中与否，分不清是分析师没说还是被评估器否掉了
      const rounds: Array<Record<string, unknown>> = [];
      let degradeReason: string | null = null;
      const emit = (e: PipelineEvent) => {
        if (e.type === 'tool_call') tools.push(e.name);
        if (e.type === 'analysis') rounds.push({ round: e.round, tier: e.data.tier, aiMatch: matchTiming([e.data.headline, e.data.reasoning, e.data.advice].join('\n'), t.predicted) });
        if (e.type === 'evaluation') Object.assign(rounds.at(-1) ?? {}, { verdict: e.data.verdict, scores: e.data.scores, note: e.data.note });
        if (e.type === 'revise') Object.assign(rounds.at(-1) ?? {}, { revisedBecause: e.reason });
        if (e.type === 'degrade') degradeReason = e.reason;
      };
      const started = Date.now();
      let row: Record<string, unknown> = { id: t.id, split: splitOf(i), bookMethod: t.method, bookValue: t.predicted };
      try {
        const res = await runPipeline(backend, {
          question: `${questionFromLabel(c.label)}，什么时候应验？`,
          chartInput, forcedEventType: eventType,
        }, emit);
        const a = res.analysis;
        const aiText = [a.headline, a.reasoning, a.advice].join('\n');
        const aiMatch = matchTiming(aiText, t.predicted);
        row = {
          ...row,
          ruleHasIt: candidatesContain(candidateValues, t.predicted),
          aiMatch, aiHit: aiMatch !== null,
          calledTiming: tools.includes('analyze_timing'),
          degraded: res.degraded !== null, degradeReason, rounds,
          tier: a.tier, headline: a.headline,
          seconds: Math.round((Date.now() - started) / 1000),
        };
      } catch (err) {
        row = { ...row, error: String(err) };
      }
      report.timing.push(row);
    }
  }, 4 * 3_600_000);

  afterAll(() => {
    mkdirSync('.book-eval', { recursive: true });
    const file = `.book-eval/${report.startedAt.replace(/[:.]/g, '-')}-${PROVIDER}.json`;
    writeFileSync(file, JSON.stringify(report, null, 2));
    const C = report.classification, T = report.timing;
    process.stdout.write([
      `\n《神奇之门》评测 — ${report.model} ${JSON.stringify(report.sampling)}　报告：${file}`,
      `分类正确　tune ${rate(C, 'correct', 'tune')}　holdout ${rate(C, 'correct', 'holdout')}`,
      `应期命中　tune ${rate(T, 'aiHit', 'tune')}　holdout ${rate(T, 'aiHit', 'holdout')}`,
      `　工具候选含书载应期　${T.filter(r => r.ruleHasIt).length}/${T.length}`,
      `　调用了 analyze_timing　${T.filter(r => r.calledTiming).length}/${T.length}`,
      ...C.filter(r => !r.correct).map(r => `　✗ 分类 ${r.id}「${r.question}」应为 ${r.expected}，得 ${r.got}`),
      ...T.filter(r => !r.aiHit).map(r => `　✗ 应期 ${r.id} 书：${JSON.stringify(r.bookValue)}　工具${r.ruleHasIt ? '有' : '无'}　${r.error ?? r.headline}${r.degradeReason ? `　【降级：${r.degradeReason}】` : ''}`),
    ].join("\n") + "\n");
  });
});
