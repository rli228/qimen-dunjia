/**
 * 以《神奇之门》为 ground truth 评估 AI 解盘 —— 数据装载与比对
 *
 * 只用仓库里已有的书载数据：
 *  · bookCases.json —— 事类（章节）可作分类的标准答案
 *  · bookTiming.json —— 作者推出且已应验的应期
 * 书上的用神选取、断语步骤、吉凶结论尚未录入，所以这里不评「推理过程」本身。
 */

import type { EventTypeKey } from '../lib/qimen/interpretation/data/yongShen';
import timingFixture from './fixtures/bookTiming.json';
import caseFixture from './fixtures/bookCases.json';

export interface TimingEntry {
  id: string; caseId: string; chartMatches: boolean; page: string;
  method: string; alsoUses: string[]; quote: string;
  /** unit 只在宫数类出现：书上同一个「3」可以是 3 天也可以是 3 个月，取自原文 */
  predicted: { kind: string; value: string; date: string; unit?: string };
  outcome: string; hit: boolean; note?: string;
}

export interface CaseRow {
  id: string;
  chapter: string;
  label: string;
  page: string;
  datetime: { year: number; month: number; day: number; hour: number; minute: number };
}

export const TIMING = timingFixture.entries as TimingEntry[];
export const CASES = caseFixture.cases as unknown as CaseRow[];

export const CHAPTER_TO_EVENT: Record<string, EventTypeKey> = {
  '恋爱婚姻预测': '婚姻感情', '工作就业预测': '求职面试', '体育竞赛预测': '体育竞猜',
  '钱物丢失预测': '失物寻找', '人体疾病预测': '疾病健康', '官司诉讼预测': '官讼诉讼',
};

/** 「实例三：杜新会测男青年离婚」→「杜新会测男青年离婚」；续篇（同盘改看别的时辰）不是独立问题，返回 null */
export function questionFromLabel(label: string): string | null {
  if (/^实例.续/.test(label)) return null;
  return label.replace(/^实例[一二三四五六七八九十]+：/, '').replace(/（.*?）/g, '').trim();
}

/** 按顺序奇偶拆分：tune 集用来改提示词，holdout 集只用来验收，避免对着答案调 */
export function splitOf(index: number): 'tune' | 'holdout' {
  return index % 2 === 0 ? 'tune' : 'holdout';
}

const GAN = '[甲乙丙丁戊己庚辛壬癸]';
const ZHI = '[子丑寅卯辰巳午未申酉戌亥]';
const CN_NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

/**
 * 文本里是否给出了书上的应期。按应期类型构造匹配式，另外也接受书上的公历日期。
 * 只认「带单位」的说法：单个「癸」字在盘面描述里到处都是，不能算命中。
 */
export function matchTiming(text: string, p: TimingEntry['predicted']): string | null {
  const patterns: RegExp[] = [];
  const values = p.value.split('、').map(v => v.trim()).filter(Boolean);

  for (const v of values) {
    switch (p.kind) {
      case '干日': patterns.push(new RegExp(`${v}${ZHI}?日`)); break;
      case '支日': patterns.push(new RegExp(`${GAN}?${v}日`)); break;
      case '宫数': {
        const n = `(${v}|${CN_NUM[Number(v)] ?? v})`;
        if (p.unit === '月') patterns.push(new RegExp(`${n}\\s*个?月`), new RegExp(`${n}十天|${v}0\\s*天`)); // 书：快则三十天，慢则三个月
        else patterns.push(new RegExp(`${n}\\s*(天|日)`));
        break;
      }
      case '时辰': patterns.push(new RegExp(`${v}|${v.slice(-2)}`)); break;
      case '月': patterns.push(new RegExp(`${v}|${v.slice(1)}`)); break;
    }
  }

  const d = p.date.match(/^\d{4}-(\d{2})-(\d{2})/);
  if (d) patterns.push(new RegExp(`${Number(d[1])}\\s*月\\s*${Number(d[2])}\\s*日`));

  for (const re of patterns) {
    const m = text.match(re);
    if (m) return m[0];
  }
  return null;
}

/** 规则工具的候选里有没有书上的应期：直接比结构化的候选值，不走文本匹配 */
export function candidatesContain(values: string[], p: TimingEntry['predicted']): boolean {
  const wanted = p.value.split('、').map(v => v.trim()).filter(Boolean);
  return wanted.every(w => values.some(v => v.includes(w)));
}
