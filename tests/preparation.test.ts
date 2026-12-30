import { describe, it, expect } from 'vitest';
import { generateChart } from '../lib/qimen/algorithm';
import { prepareChart, renderPreparation } from '../lib/qimen/interpretation/preparation';

describe('断盘准备：四干与用神', () => {
  // 丙子年辛卯月庚申日壬午时（书页 258，钱物丢失·实例三）
  const chart = generateChart({ year: 1996, month: 3, day: 24, hour: 11, minute: 45, method: '拆补法' });
  const palaces = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

  it('四干都落在天盘该干所在之宫', () => {
    const { siGan } = prepareChart(chart);
    expect(siGan.map(m => m.ganZhi)).toEqual(['丙子', '辛卯', '庚申', '壬午']);
    for (const m of siGan) {
      expect(m.palace).not.toBeNull();
      const p = chart.palaces[m.palace!];
      // 中五宫干寄于天禽宫，其余直接是天盘干
      expect(p.tianPanGan === m.gan || p.lodgedStar === '天禽').toBe(true);
    }
  });

  it('甲干换成所遁之仪', () => {
    const jia = generateChart({ year: 2024, month: 2, day: 10, hour: 0, minute: 30 }); // 甲辰年
    const year = prepareChart(jia).siGan[0];
    expect(year.ganZhi[0]).toBe('甲');
    expect(year.gan).not.toBe('甲');
    expect(palaces.some(i => jia.palaces[i].tianPanGan === year.gan)).toBe(true);
  });

  it('四干标出本事角色，特殊用神只含非四干的符号', () => {
    const prep = prepareChart(chart, '失物寻找');
    expect(prep.siGan.find(m => m.pillar === 'day')!.roles).toEqual(['失主']);
    expect(prep.siGan.find(m => m.pillar === 'hour')!.roles).toEqual(['失物']);
    expect(prep.special.map(s => s.label)).toEqual(['盗贼', '盗贼(星)']);
  });

  it('体育竞猜的主队取地盘时干，归入特殊用神而非天盘时干', () => {
    const prep = prepareChart(chart, '体育竞猜');
    expect(prep.siGan.find(m => m.pillar === 'hour')!.roles).toEqual(['客队']);
    expect(prep.special.map(s => s.label)).toContain('主队');
  });

  it('文本形式列出四干与用神', () => {
    const text = renderPreparation(prepareChart(chart, '失物寻找'));
    expect(text).toContain('日干 庚申');
    expect(text).toContain('＝ 失主');
    expect(text).toContain('【本事用神】');
  });
});

describe('断盘准备：时干空亡', () => {
  const at = (hour: number, day = 24) =>
    generateChart({ year: 1996, month: 3, day, hour, minute: 45, method: '拆补法' });
  const palaces = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
  const emptyOf = (c: ReturnType<typeof at>) => palaces.filter(i => c.palaces[i].isEmpty);

  it('甲子旬空戌亥只空乾六宫 —— 戌属乾，不属兑', () => {
    // 五日六十时辰轮遍六旬，必有甲子旬的时辰
    const c = Array.from({ length: 60 }, (_, i) => at((i % 12) * 2, 20 + Math.floor(i / 12)))
      .find(c => c.xunShou === '甲子')!;
    expect(emptyOf(c)).toEqual([6]);
    expect(prepareChart(c).kongWang.palaces).toEqual([{ palace: 6, branches: ['戌', '亥'] }]);
  });

  it('空亡标记与盘面一致，四干与用神带空亡标志', () => {
    const c = at(11);
    const prep = prepareChart(c, '失物寻找');
    expect(prep.kongWang.xunShou).toBe(c.xunShou);
    expect(prep.kongWang.palaces.map(p => p.palace).sort()).toEqual(emptyOf(c));
    for (const m of [...prep.siGan, ...prep.special]) {
      expect(m.isEmpty).toBe(m.palace !== null && c.palaces[m.palace].isEmpty);
    }
    expect(renderPreparation(prep)).toContain(`时干在${c.xunShou}旬`);
  });
});

describe('断盘准备：时辰驿马', () => {
  const chart = generateChart({ year: 1996, month: 3, day: 24, hour: 11, minute: 45, method: '拆补法' }); // 午时

  it('四个三合局的马各落其宫', () => {
    // 申子辰→寅(艮8)，寅午戌→申(坤2)，巳酉丑→亥(乾6)，亥卯未→巳(巽4)
    const cases: [number, number][] = [[23, 8], [11, 2], [9, 6], [5, 4]]; // 子、午、巳、卯时
    for (const [hour, palace] of cases) {
      const c = generateChart({ year: 1996, month: 3, day: 24, hour, minute: 45, method: '拆补法' });
      expect(c.maStar, `${c.siZhu.hour.zhi}时`).toBe(palace);
      expect(prepareChart(c).yiMa.palace).toBe(palace);
    }
  });

  it('四干与用神带马星标志，文本列出驿马', () => {
    const prep = prepareChart(chart, '失物寻找');
    expect(prep.yiMa).toEqual({ hourZhi: '午', sanHe: '寅午戌', zhi: '申', palace: 2 });
    for (const m of [...prep.siGan, ...prep.special]) expect(m.isMa).toBe(m.palace === 2);
    expect(renderPreparation(prep)).toContain('时支午（寅午戌）马在申 → 坤2宫');
  });
});
