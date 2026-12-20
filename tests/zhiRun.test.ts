import { describe, it, expect } from 'vitest';
import { Solar } from 'lunar-javascript';
import { generateChart } from '../lib/qimen/algorithm';
import { getZhiRunJieQi, getJieQiInfo } from '../lib/qimen/calendar';
import { JIE_QI } from '../lib/qimen/constants';

const zr = (month: number, day: number) =>
  generateChart({ year: 1996, month, day, hour: 8, minute: 0, method: '置闰法' });

describe('置闰法（超神满 9 天置闰）', () => {
  // 1996 芒种 6/5 交节，上元符头甲子 5/27，超神 9 天 → 6/11 起闰芒种
  it.each([
    [5, 26, 8, '下元'],  // 小满下元
    [5, 27, 6, '上元'],  // 芒种上元（超神）
    [6, 3, 3, '中元'],   // 芒种中元
    [6, 6, 9, '下元'],   // 芒种下元
    [6, 11, 6, '上元'],  // 闰芒种上元
  ])('1996-%i-%i → 阳遁%i局 %s', (m, d, ju, yuan) => {
    const c = zr(m, d);
    expect([c.dunType, c.juNumber, c.yuan]).toEqual(['阳遁', ju, yuan]);
  });

  it('juJieQi 记定局节气，jieQi 保持实际节气（定月令）', () => {
    const c = zr(6, 3);
    expect([c.jieQi, c.juJieQi]).toEqual(['小满', '芒种']);
    const cb = generateChart({ year: 1996, month: 6, day: 3, hour: 8, minute: 0 });
    expect([cb.jieQi, cb.juJieQi]).toEqual(['小满', '小满']);
  });

  it('闰后夏至接气：1996-06-26 → 阴遁9局 上元', () => {
    const c = zr(6, 26);
    expect([c.dunType, c.juNumber, c.yuan]).toEqual(['阴遁', 9, '上元']);
  });

  it('1990–2030 每个上元符头所用节气只能是当日节气（接气）或下一节气（超神）', () => {
    const ref = Math.round(Solar.fromYmdHms(1996, 5, 27, 12, 0, 0).getJulianDay()); // 甲子日
    const start = Math.round(Solar.fromYmdHms(1990, 1, 1, 12, 0, 0).getJulianDay());
    const end = Math.round(Solar.fromYmdHms(2030, 1, 1, 12, 0, 0).getJulianDay());
    let leaps = 0;
    let prev = '';
    for (let j = start + ((((ref - start) % 15) + 15) % 15); j < end; j += 15) {
      const idx = (((j - ref) % 60) + 60) % 60;
      const { jieQi } = getZhiRunJieQi(j, idx);
      const s = Solar.fromJulianDay(j);
      const actual = getJieQiInfo({ year: s.getYear(), month: s.getMonth(), day: s.getDay(), hour: 23, minute: 59 }).current;
      const next = JIE_QI[(JIE_QI.indexOf(actual) + 1) % 24];
      expect([actual, next]).toContain(jieQi);
      if (jieQi === prev) leaps++;
      prev = jieQi;
    }
    // 40 年约 13–14 次闰（平均约 3 年一闰）
    expect(leaps).toBeGreaterThanOrEqual(11);
    expect(leaps).toBeLessThanOrEqual(16);
  }, 30000);
});
