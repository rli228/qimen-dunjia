/**
 * 地利 —— 看日干落宫状态
 *
 * 日干为求测之人。地利只看日干在天盘所落之宫：十天干寄十二宫的长生状态（阳顺阴逆）。
 * 两支之宫（艮丑寅、巽辰巳、坤未申、乾戌亥）两支都列，取较强者定档。
 * 入墓与击刑作为依据另列，不改变档位；十干入墓表与十二长生之墓不一致时明示。
 */

import type { QimenChart } from '../types';
import type { PalaceIndex, TianGan, DiZhi, ChangShengStage } from '../constants';
import { PALACE_NAMES, DI_ZHI, ZHI_PALACE, changSheng, SHI_GAN_RU_MU, LIU_YI_JI_XING } from '../constants';
import { findTianPanGan, ganToSanQi } from './yongShenAnalysis';

export type DiLiBand = '得地利' | '平' | '失地利';

const BAND: Record<ChangShengStage, DiLiBand> = {
  '长生': '得地利', '冠带': '得地利', '临官': '得地利', '帝旺': '得地利',
  '沐浴': '平', '衰': '平', '胎': '平', '养': '平',
  '病': '失地利', '死': '失地利', '墓': '失地利', '绝': '失地利',
};
const RANK: Record<DiLiBand, number> = { '得地利': 2, '平': 1, '失地利': 0 };

export interface DiLi {
  ganZhi: string;           // 日柱干支
  gan: TianGan;             // 上盘之干（甲已换成所遁之仪）
  palace: PalaceIndex;
  stages: { zhi: DiZhi; stage: ChangShengStage; band: DiLiBand }[];
  band: DiLiBand;
  ruMu: { byTable: boolean; byStage: boolean };
  jiXing: boolean;
}

export function judgeDiLi(chart: QimenChart): DiLi | null {
  const { gan, zhi } = chart.siZhu.day;
  const onPan = ganToSanQi(gan, zhi) as TianGan;
  const palace = findTianPanGan(chart, onPan);
  if (!palace) return null;

  const stages = DI_ZHI.filter(z => ZHI_PALACE[z] === palace).map(z => {
    const stage = changSheng(onPan, z);
    return { zhi: z, stage, band: BAND[stage] };
  });
  // 中五宫无支；findTianPanGan 已把中五宫干移到天禽寄宫，此处只是兜底
  if (!stages.length) return null;

  return {
    ganZhi: gan + zhi,
    gan: onPan,
    palace,
    stages,
    band: stages.reduce((a, s) => (RANK[s.band] > RANK[a] ? s.band : a), stages[0].band),
    ruMu: { byTable: SHI_GAN_RU_MU[onPan] === palace, byStage: stages.some(s => s.stage === '墓') },
    jiXing: LIU_YI_JI_XING[onPan] === palace,
  };
}

/** 给 LLM 的文本形式 */
export function renderDiLi(d: DiLi | null): string {
  if (!d) return '【地利·日干落宫】日干未定位';
  const jia = d.ganZhi[0] === '甲' ? `（甲遁${d.gan}）` : '';
  const lines = [
    '【地利·日干落宫】',
    `日干 ${d.ganZhi}${jia} → ${PALACE_NAMES[d.palace - 1]}${d.palace}宫：` +
      `${d.stages.map(s => `${s.zhi}${s.stage}`).join('、')} → ${d.band}`,
  ];
  const yn = (b: boolean) => (b ? '是' : '否');
  lines.push(`入墓：十干入墓表 ${yn(d.ruMu.byTable)}；十二长生 ${yn(d.ruMu.byStage)}` +
    (d.ruMu.byTable !== d.ruMu.byStage ? '（⚠ 两法不一致，需结合流派取舍）' : ''));
  lines.push(`六仪击刑：${yn(d.jiXing)}`);
  return lines.join('\n');
}
