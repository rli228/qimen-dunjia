/**
 * 断盘前的准备工作
 *
 * 第一步：标出四干与本事用神。分析判断之前先把「人」放上盘：年、月、日、时四干在天盘的落宫，
 * 再加上本事类特有的用神（类象符号、星、门、神）。之后的一切生克旺衰都在这些点之间论。
 *
 * 第二步：按时干所在六甲旬首标出空亡之宫。只论时干旬空，不论年、月、日旬空。
 *
 * 第三步：按时支三合局标出驿马（马星）所在之宫。
 *
 * 纯确定性计算，不调用 LLM。规则解盘、AI 面板、agent 与将来的 skill / 微调数据都从这里取同一份标注。
 */

import type { QimenChart } from '../types';
import type { PalaceIndex } from '../constants';
import { PALACE_NAMES, XUN_SHOU, ZHI_PALACE, YI_MA } from '../constants';
import type { EventTypeKey, YongShenRole } from './data/yongShen';
import { analyzeYongShen, findTianPanGan, ganToSanQi } from './yongShenAnalysis';

type Pillar = 'year' | 'month' | 'day' | 'hour';

const PILLAR_LABEL: Record<Pillar, string> = { year: '年干', month: '月干', day: '日干', hour: '时干' };
const PILLAR_SOURCE: Record<Pillar, YongShenRole['targetSource']> = {
  year: 'yearGan', month: 'monthGan', day: 'dayGan', hour: 'hourGan',
};

export interface SiGanMark {
  pillar: Pillar;
  label: string;            // 年干 / 月干 / 日干 / 时干
  ganZhi: string;           // 原柱干支，如「甲子」
  gan: string;              // 上盘之干（甲已换成所遁之仪）
  palace: PalaceIndex | null;
  /** 本事类中此干所充当的角色，如日干＝求测之人 */
  roles: string[];
  isEmpty: boolean;
  isMa: boolean;
}

export interface SpecialMark {
  label: string;
  type: YongShenRole['type'];
  target: string;
  palace: PalaceIndex | null;
  weight: YongShenRole['weight'];
  isEmpty: boolean;
  isMa: boolean;
}

export interface KongWangMark {
  xunShou: string;          // 时干所在旬首，如「甲子」
  yi: string;               // 旬首所遁之仪
  branches: string[];       // 空亡二支
  /** 空亡之宫及其中落空的支（两支宫可能只空一支，仍整宫论空） */
  palaces: { palace: PalaceIndex; branches: string[] }[];
}

export interface YiMaMark {
  hourZhi: string;          // 时支
  sanHe: string;            // 时支所属三合局，如「寅午戌」
  zhi: string;              // 马所在之支
  palace: PalaceIndex;
}

export interface Preparation {
  siGan: SiGanMark[];
  /** 未给事类时为空 */
  special: SpecialMark[];
  kongWang: KongWangMark;
  yiMa: YiMaMark;
}

function markKongWang(chart: QimenChart): KongWangMark {
  const palaces: KongWangMark['palaces'] = [];
  for (const zhi of chart.kongWang) {
    const palace = ZHI_PALACE[zhi];
    const hit = palaces.find(p => p.palace === palace);
    if (hit) hit.branches.push(zhi);
    else palaces.push({ palace, branches: [zhi] });
  }
  return {
    xunShou: chart.xunShou,
    yi: XUN_SHOU.find(x => x.ganZhi === chart.xunShou)!.yiName,
    branches: [...chart.kongWang],
    palaces,
  };
}

const SAN_HE = ['申子辰', '寅午戌', '巳酉丑', '亥卯未'];

function markYiMa(chart: QimenChart): YiMaMark {
  const hourZhi = chart.siZhu.hour.zhi;
  const zhi = YI_MA[hourZhi];
  return { hourZhi, sanHe: SAN_HE.find(g => g.includes(hourZhi))!, zhi, palace: ZHI_PALACE[zhi] };
}

export function prepareChart(chart: QimenChart, eventType?: EventTypeKey): Preparation {
  const isEmpty = (p: PalaceIndex | null) => p !== null && chart.palaces[p].isEmpty;
  const yiMa = markYiMa(chart);
  const isMa = (p: PalaceIndex | null) => p === yiMa.palace;
  const locations = eventType ? analyzeYongShen(chart, eventType).locations : [];

  const siGan = (Object.keys(PILLAR_LABEL) as Pillar[]).map(pillar => {
    const { gan, zhi } = chart.siZhu[pillar];
    const onPan = ganToSanQi(gan, zhi);
    const palace = findTianPanGan(chart, onPan);
    return {
      pillar,
      label: PILLAR_LABEL[pillar],
      ganZhi: gan + zhi,
      gan: onPan,
      palace,
      // 主队取地盘时干，不是天盘时干的角色
      roles: locations
        .filter(l => l.role.targetSource === PILLAR_SOURCE[pillar] && l.role.searchScope !== 'diPan')
        .map(l => l.role.label),
      isEmpty: isEmpty(palace),
      isMa: isMa(palace),
    };
  });

  const pillarSources = Object.values(PILLAR_SOURCE);
  const special = locations
    .filter(l => !pillarSources.includes(l.role.targetSource) || l.role.searchScope === 'diPan')
    .map(l => ({
      label: l.role.label,
      type: l.role.type,
      target: l.role.target,
      palace: l.palace,
      weight: l.role.weight,
      isEmpty: isEmpty(l.palace),
      isMa: isMa(l.palace),
    }));

  return { siGan, special, kongWang: markKongWang(chart), yiMa };
}

const palaceText = (p: PalaceIndex | null) => (p ? `${PALACE_NAMES[p - 1]}${p}宫` : '未定位');
const flags = (m: { isEmpty: boolean; isMa: boolean }) => (m.isEmpty ? ' ⚠空亡' : '') + (m.isMa ? ' 🐎马星' : '');
const TYPE_TEXT: Record<YongShenRole['type'], string> = { gan: '', gate: '门', star: '', deity: '' };

/** 给 LLM 的文本形式 */
export function renderPreparation(prep: Preparation): string {
  const lines = ['【四干落宫（天盘）】'];
  for (const m of prep.siGan) {
    const jia = m.ganZhi[0] === '甲' ? `（甲遁${m.gan}）` : '';
    const roles = m.roles.length ? ` ＝ ${m.roles.join('、')}` : '';
    lines.push(`${m.label} ${m.ganZhi}${jia} → ${palaceText(m.palace)}${flags(m)}${roles}`);
  }
  if (prep.special.length) {
    lines.push('', '【本事用神】');
    for (const s of prep.special) {
      const main = s.weight === 3 ? '（主）' : '';
      lines.push(`${s.label}${main}：${s.target}${TYPE_TEXT[s.type]} → ${palaceText(s.palace)}${flags(s)}`);
    }
  }
  const k = prep.kongWang;
  lines.push('', '【时干空亡】',
    `时干在${k.xunShou}旬（遁${k.yi}），空${k.branches.join('')} → ` +
    k.palaces.map(p => `${palaceText(p.palace)}（${p.branches.join('')}空）`).join('、'));
  const m = prep.yiMa;
  lines.push('', '【时辰驿马】', `时支${m.hourZhi}（${m.sanHe}）马在${m.zhi} → ${palaceText(m.palace)}`);
  return lines.join('\n');
}
