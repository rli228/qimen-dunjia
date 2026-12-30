import { describe, it, expect } from 'vitest';
import { changSheng, SHI_GAN_RU_MU, LIU_YI_JI_XING, TIAN_GAN, ZHI_PALACE } from '../lib/qimen/constants';
import { generateChart } from '../lib/qimen/algorithm';
import { judgeDiLi, renderDiLi } from '../lib/qimen/interpretation/diLi';
import { INAUSPICIOUS_PATTERNS } from '../lib/qimen/interpretation/data/patternsInauspicious';

describe('十二长生（阳顺阴逆）', () => {
  it('阳干顺行', () => {
    expect(changSheng('甲', '亥')).toBe('长生');
    expect(changSheng('甲', '卯')).toBe('帝旺');
    expect(changSheng('甲', '未')).toBe('墓');
    expect(changSheng('庚', '未')).toBe('冠带');
    expect(changSheng('庚', '申')).toBe('临官');
  });

  it('阴干逆行', () => {
    expect(changSheng('乙', '午')).toBe('长生');
    expect(changSheng('乙', '寅')).toBe('帝旺');
    expect(changSheng('乙', '戌')).toBe('墓');
    expect(changSheng('辛', '辰')).toBe('墓');
    expect(changSheng('癸', '未')).toBe('墓');
  });

  it('十干入墓表只有乙与十二长生之墓不一致', () => {
    const disagree = TIAN_GAN.filter(g => {
      const table = SHI_GAN_RU_MU[g];
      return table !== undefined && changSheng(g, (['丑', '辰', '未', '戌'] as const)
        .find(z => ZHI_PALACE[z] === table)!) !== '墓';
    });
    expect(disagree).toEqual(['乙']);
  });
});

describe('地利：日干落宫', () => {
  const at = (day: number, hour: number) =>
    generateChart({ year: 1996, month: 3, day, hour, minute: 45, method: '拆补法' });
  const charts = Array.from({ length: 60 }, (_, i) => at(20 + Math.floor(i / 12), (i % 12) * 2));

  it('档位取各支中较强者，各支状态与十二长生一致', () => {
    for (const c of charts) {
      const d = judgeDiLi(c)!;
      expect(d).not.toBeNull();
      const rank = { '得地利': 2, '平': 1, '失地利': 0 } as const;
      expect(rank[d.band]).toBe(Math.max(...d.stages.map(s => rank[s.band])));
      for (const s of d.stages) {
        expect(ZHI_PALACE[s.zhi]).toBe(d.palace);
        expect(s.stage).toBe(changSheng(d.gan, s.zhi));
      }
      expect(d.ruMu.byTable).toBe(SHI_GAN_RU_MU[d.gan] === d.palace);
      expect(d.jiXing).toBe(LIU_YI_JI_XING[d.gan] === d.palace);
    }
  });

  it('文本：两法不一致时明示', () => {
    const d = judgeDiLi(at(24, 11))!;
    const text = renderDiLi({ ...d, ruMu: { byTable: true, byStage: false } });
    expect(text).toContain('日干 庚申');
    expect(text).toContain('两法不一致');
  });
});

describe('凶格按标准表检测', () => {
  const find = (name: string) => INAUSPICIOUS_PATTERNS.find(p => p.name === name)!;
  const chart = generateChart({ year: 1996, month: 3, day: 24, hour: 11, minute: 45, method: '拆补法' });
  const palaces = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

  it('入墓、击刑只在天盘干临表定之宫时成立', () => {
    expect(find('入墓').detect(chart)).toEqual(
      palaces.filter(i => SHI_GAN_RU_MU[chart.palaces[i].tianPanGan as never] === i));
    expect(find('击刑').detect(chart)).toEqual(
      palaces.filter(i => LIU_YI_JI_XING[chart.palaces[i].tianPanGan as never] === i));
  });
});
