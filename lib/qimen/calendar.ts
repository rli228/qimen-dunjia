import { Solar, Lunar, SolarUtil } from 'lunar-javascript';
import {
  TIAN_GAN,
  DI_ZHI,
  JIE_QI,
  YANG_DUN_JU,
  YIN_DUN_JU,
  type TianGan,
  type DiZhi,
  type JieQi,
} from './constants';
import type { SiZhu, ChartInput } from './types';

// ─── 四柱计算 ────────────────────────────────────────────────────────────────

export function getSiZhu(input: ChartInput): SiZhu {
  const solar = input.isLunar
    ? Lunar.fromYmdHms(input.year, input.month, input.day, input.hour, input.minute, 0).getSolar()
    : Solar.fromYmdHms(input.year, input.month, input.day, input.hour, input.minute, 0);

  const lunar = solar.getLunar();
  const eightChar = lunar.getEightChar();

  return {
    year: {
      gan: eightChar.getYearGan() as TianGan,
      zhi: eightChar.getYearZhi() as DiZhi,
    },
    month: {
      gan: eightChar.getMonthGan() as TianGan,
      zhi: eightChar.getMonthZhi() as DiZhi,
    },
    day: {
      gan: eightChar.getDayGan() as TianGan,
      zhi: eightChar.getDayZhi() as DiZhi,
    },
    hour: {
      gan: eightChar.getTimeGan() as TianGan,
      zhi: eightChar.getTimeZhi() as DiZhi,
    },
  };
}

// ─── 时干支索引 ──────────────────────────────────────────────────────────────

export function getGanIndex(gan: TianGan): number {
  return TIAN_GAN.indexOf(gan);
}

export function getZhiIndex(zhi: DiZhi): number {
  return DI_ZHI.indexOf(zhi);
}

// 根据天干地支计算干支序号（1-60）
export function getGanZhiIndex(gan: TianGan, zhi: DiZhi): number {
  const ganIdx = getGanIndex(gan);
  const zhiIdx = getZhiIndex(zhi);
  // 天干地支组合的序号公式
  for (let i = 0; i < 60; i++) {
    if (i % 10 === ganIdx && i % 12 === zhiIdx) {
      return i + 1;
    }
  }
  return 1;
}

// ─── 节气与定局 ──────────────────────────────────────────────────────────────

// 阳遁节气（冬至到芒种）
const YANG_JIE_QI: JieQi[] = [
  '冬至', '小寒', '大寒', '立春', '雨水', '惊蛰',
  '春分', '清明', '谷雨', '立夏', '小满', '芒种',
];

// 阴遁节气（夏至到大雪）
const YIN_JIE_QI: JieQi[] = [
  '夏至', '小暑', '大暑', '立秋', '处暑', '白露',
  '秋分', '寒露', '霜降', '立冬', '小雪', '大雪',
];

export interface JieQiInfo {
  current: JieQi;         // 当前所处节气
  currentDate: Date;      // 当前节气的精确时间
  next: JieQi;            // 下一个节气
  nextDate: Date;         // 下一个节气的精确时间
}

/**
 * 获取指定日期所处的节气信息
 * 利用 lunar-javascript 的精确节气计算
 */
export function getJieQiInfo(input: ChartInput): JieQiInfo {
  const solar = input.isLunar
    ? Lunar.fromYmdHms(input.year, input.month, input.day, input.hour, input.minute, 0).getSolar()
    : Solar.fromYmdHms(input.year, input.month, input.day, input.hour, input.minute, 0);

  const lunar = solar.getLunar();

  // 获取当前节气和上一个节气
  const prevJieQi = lunar.getPrevJieQi(true);
  const nextJieQi = lunar.getNextJieQi(true);

  const prevSolar = prevJieQi.getSolar();
  const nextSolar = nextJieQi.getSolar();

  return {
    current: prevJieQi.getName() as JieQi,
    currentDate: new Date(
      prevSolar.getYear(), prevSolar.getMonth() - 1, prevSolar.getDay(),
      prevSolar.getHour(), prevSolar.getMinute(), prevSolar.getSecond()
    ),
    next: nextJieQi.getName() as JieQi,
    nextDate: new Date(
      nextSolar.getYear(), nextSolar.getMonth() - 1, nextSolar.getDay(),
      nextSolar.getHour(), nextSolar.getMinute(), nextSolar.getSecond()
    ),
  };
}

/**
 * 判断阳遁还是阴遁
 */
export function getDunType(jieQi: JieQi): '阳遁' | '阴遁' {
  if (YANG_JIE_QI.includes(jieQi)) return '阳遁';
  if (YIN_JIE_QI.includes(jieQi)) return '阴遁';
  throw new Error(`未知节气: ${jieQi}`);
}

// ─── 定局（拆补法 / 置闰法） ─────────────────────────────────────────────────

/**
 * 根据定局方法分发
 */
export function getYuanAndJu(input: ChartInput, jieQiInfo: JieQiInfo): {
  jieQi: JieQi;
  yuan: '上元' | '中元' | '下元';
  juNumber: number;
  dunType: '阳遁' | '阴遁';
} {
  const method = input.method || '拆补法';
  return method === '置闰法'
    ? getYuanAndJuZhiRun(input)
    : getYuanAndJuChaiBu(input, jieQiInfo);
}

/** 符头地支 → 三元。甲子/甲午/己卯/己酉=上元，甲寅/甲申/己巳/己亥=中元，甲辰/甲戌/己丑/己未=下元 */
function getYuanByFuTouZhi(fuTouZhi: string): '上元' | '中元' | '下元' {
  if (['子', '午', '卯', '酉'].includes(fuTouZhi)) return '上元';
  if (['寅', '申', '巳', '亥'].includes(fuTouZhi)) return '中元';
  return '下元';
}

/**
 * 拆补法定局
 *
 * 核心逻辑：
 * 1. 找到当天所属的符头 —— 最近的**甲日或己日**（5 天一轮），不是旬首
 * 2. 根据符头地支分类确定三元：
 *    - 甲子、甲午、己卯、己酉 → 上元
 *    - 甲寅、甲申、己巳、己亥 → 中元
 *    - 甲辰、甲戌、己丑、己未 → 下元
 * 3. "拆"：一进入节气交时辰就改用该节气的局，上元因此常是残局
 *    "补"：用完下元后剩余的两三天，回头补上元所缺的天数
 *
 * ⚠ 符头 ≠ 旬首。旬首只能是甲日（10 天一轮），符头甲己皆可（5 天一轮）。
 *   混为一谈会让每个元被拉长成 10 天，导致一半日期的元判定错误。
 *   依据：张志春《神奇之门》中编第二章第六节（书页 62、65）。
 */
function getYuanAndJuChaiBu(input: ChartInput, jieQiInfo: JieQiInfo): {
  jieQi: JieQi;
  yuan: '上元' | '中元' | '下元';
  juNumber: number;
  dunType: '阳遁' | '阴遁';
} {
  const solar = input.isLunar
    ? Lunar.fromYmdHms(input.year, input.month, input.day, input.hour, input.minute, 0).getSolar()
    : Solar.fromYmdHms(input.year, input.month, input.day, input.hour, input.minute, 0);

  const lunar = solar.getLunar();
  const dayGan = lunar.getDayGanExact() as TianGan;
  const dayZhi = lunar.getDayZhiExact() as DiZhi;
  const ganIndex = getGanIndex(dayGan);
  const zhiIndex = getZhiIndex(dayZhi);

  // 符头地支：回退到最近的甲日或己日。甲=0 己=5，故 ganIndex % 5 即为回退天数
  const fuTouZhi = DI_ZHI[((zhiIndex - (ganIndex % 5)) % 12 + 12) % 12];

  return lookupJu(jieQiInfo.current, getYuanByFuTouZhi(fuTouZhi));
}

/**
 * 置闰法（超神接气置闰）定局
 *
 * 1. 每 15 天一个"节"，起于上元符头（甲子/己卯/甲午/己酉日），每 5 天换一元
 * 2. 符头先于交节日到 = 超神，后到 = 接气；每节依次用下一个节气的局
 * 3. 芒种、大雪两节若超神满 9 天，下一个 15 天重复该节气（置闰），再进入夏至/冬至的接气
 *
 * 置闰取决于此前的累积，单看当天推不出来，所以从两年前起逐节推算。
 * 起点一律按超神对齐（只可能对或超前一节），超前时到第一个芒种/大雪必然触发置闰而自动对齐。
 */
const ZHI_RUN_LEAD_DAYS = 9;

/** 公历日期 → 儒略日数（整数，取当日正午） */
function toJdn(y: number, m: number, d: number): number {
  return Math.round(Solar.fromYmdHms(y, m, d, 12, 0, 0).getJulianDay());
}

/** 交节日在 jdn 当天或之后的第一个节气 */
function jieQiOnOrAfter(jdn: number): { name: JieQi; jdn: number } {
  const jq = Solar.fromJulianDay(jdn - 1).getLunar().getNextJieQi(true);
  const s = jq.getSolar();
  return { name: jq.getName() as JieQi, jdn: toJdn(s.getYear(), s.getMonth(), s.getDay()) };
}

/** 置闰法：给定日（儒略日数 + 日干支序号 0=甲子），求所用节气与三元 */
export function getZhiRunJieQi(dayJdn: number, dayGanZhiIdx: number): {
  jieQi: JieQi;
  yuan: '上元' | '中元' | '下元';
} {
  const blockStart = dayJdn - (dayGanZhiIdx % 15);
  let b = blockStart - 15 * 48;
  let term = jieQiOnOrAfter(b);
  let leaped = false;
  while (b < blockStart) {
    const lead = term.jdn - b;
    if (!leaped && (term.name === '芒种' || term.name === '大雪') && lead >= ZHI_RUN_LEAD_DAYS) {
      leaped = true;
    } else {
      leaped = false;
      term = jieQiOnOrAfter(term.jdn + 1);
    }
    b += 15;
  }
  const yuan = (['上元', '中元', '下元'] as const)[Math.floor((dayJdn - blockStart) / 5)];
  return { jieQi: term.name, yuan };
}

function getYuanAndJuZhiRun(input: ChartInput): {
  jieQi: JieQi;
  yuan: '上元' | '中元' | '下元';
  juNumber: number;
  dunType: '阳遁' | '阴遁';
} {
  const solar = input.isLunar
    ? Lunar.fromYmdHms(input.year, input.month, input.day, input.hour, input.minute, 0).getSolar()
    : Solar.fromYmdHms(input.year, input.month, input.day, input.hour, input.minute, 0);
  const lunar = solar.getLunar();
  const idx = getGanZhiIndex(lunar.getDayGanExact() as TianGan, lunar.getDayZhiExact() as DiZhi) - 1;
  // getDayGanExact 在 23 点换日，儒略日数跟着进一天
  const jdn = toJdn(solar.getYear(), solar.getMonth(), solar.getDay()) + (solar.getHour() >= 23 ? 1 : 0);
  const { jieQi, yuan } = getZhiRunJieQi(jdn, idx);
  return lookupJu(jieQi, yuan);
}

/**
 * 根据节气和三元查表取局数
 */
function lookupJu(jieQi: JieQi, yuan: '上元' | '中元' | '下元'): {
  jieQi: JieQi;
  yuan: '上元' | '中元' | '下元';
  juNumber: number;
  dunType: '阳遁' | '阴遁';
} {
  const dunType = getDunType(jieQi);
  const juTable = dunType === '阳遁' ? YANG_DUN_JU : YIN_DUN_JU;
  const juArray = juTable[jieQi];

  if (!juArray) {
    throw new Error(`节气 ${jieQi} 无对应局数`);
  }

  const yuanIndex = yuan === '上元' ? 0 : yuan === '中元' ? 1 : 2;
  const juNumber = juArray[yuanIndex];

  return { jieQi, yuan, juNumber, dunType };
}

/**
 * 获取上一个节气
 */
function getPrevJieQi(current: JieQi): JieQi {
  const idx = JIE_QI.indexOf(current);
  if (idx <= 0) return JIE_QI[JIE_QI.length - 1];
  return JIE_QI[idx - 1];
}

// ─── 旬首与空亡 ──────────────────────────────────────────────────────────────

import { XUN_SHOU } from './constants';

/**
 * 根据时干支找到所在旬首和空亡
 */
export function getXunShouInfo(hourGan: TianGan, hourZhi: DiZhi): {
  xunShou: string;
  kongWang: DiZhi[];
  xunShouYi: string;
} {
  const ganIdx = getGanIndex(hourGan);
  const zhiIdx = getZhiIndex(hourZhi);

  // 旬首的地支 = 当前地支 - 天干序号（回退到甲）
  const xunZhiIdx = ((zhiIdx - ganIdx) % 12 + 12) % 12;
  const xunZhi = DI_ZHI[xunZhiIdx];
  const xunShou = `甲${xunZhi}`;

  const found = XUN_SHOU.find(x => x.ganZhi === xunShou);
  if (!found) {
    throw new Error(`未找到旬首: ${xunShou}`);
  }

  return {
    xunShou: found.ganZhi,
    kongWang: [...found.kongWang],
    xunShouYi: found.yiName,
  };
}
