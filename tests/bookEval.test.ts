import { describe, it, expect } from 'vitest';
import { matchTiming, candidatesContain, questionFromLabel, CASES, TIMING, CHAPTER_TO_EVENT } from './bookEval';

describe('书载应期比对', () => {
  it('干日要带「日」才算，不认盘面里的单字', () => {
    const p = { kind: '干日', value: '癸', date: '1996-05-26' };
    expect(matchTiming('休门临癸，应在癸亥日', p)).toBe('癸亥日');
    expect(matchTiming('应在癸日前后', p)).toBe('癸日');
    expect(matchTiming('天盘癸加地盘丁', p)).toBeNull();
  });
  it('支日支持多个候选，宫数支持汉字数', () => {
    expect(matchTiming('填实之日丙辰日可出院', { kind: '支日', value: '辰、巳', date: '1996-05-20' })).toBe('丙辰日');
    expect(matchTiming('约六天内可找到', { kind: '宫数', value: '6', date: '1996-03-30', unit: '天' })).toBe('六天');
    expect(matchTiming('落3宫', { kind: '宫数', value: '3', date: '1997-01 至 1997-03', unit: '月' })).toBeNull();
  });
  it('宫数要单位对：书说三个月，AI 说 3 日不算', () => {
    const p = { kind: '宫数', value: '3', date: '1997-01 至 1997-03', unit: '月' };
    expect(matchTiming('约3日后', p)).toBeNull();
    expect(matchTiming('慢则三个月左右', p)).toBe('三个月');
    expect(matchTiming('快则三十天', p)).toBe('三十天');
  });
  it('也接受书上的公历日期', () => {
    expect(matchTiming('大约5月26日', { kind: '干日', value: '癸', date: '1996-05-26' })).toBe('5月26日');
  });
});

describe('规则工具候选比对', () => {
  it('宫数候选是裸数字，也要认', () => {
    expect(candidatesContain(['癸日', '6'], { kind: '宫数', value: '6', date: '' })).toBe(true);
    expect(candidatesContain(['辰日', '巳日'], { kind: '支日', value: '辰、巳', date: '' })).toBe(true);
    expect(candidatesContain(['辰日'], { kind: '支日', value: '辰、巳', date: '' })).toBe(false);
  });
});

describe('评测数据完整性', () => {
  it('每个案例都能映射到事类，续篇不出题', () => {
    for (const c of CASES) expect(CHAPTER_TO_EVENT[c.chapter], c.id).toBeDefined();
    expect(questionFromLabel('实例二续：改看乙亥时')).toBeNull();
    expect(questionFromLabel('实例二：女测父病（天禽值符 + 伏吟 + 甲申时）')).toBe('女测父病');
  });
  it('应期条目都关联到存在的案例', () => {
    for (const t of TIMING) expect(CASES.some(c => c.id === t.caseId), t.id).toBe(true);
  });
});
