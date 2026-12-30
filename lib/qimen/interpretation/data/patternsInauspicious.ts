/**
 * 凶格定义 — 奇门遁甲凶险格局
 *
 * 可编辑：修改 description 或 detect 条件即可
 */

import type { QimenChart } from '../../types';
import type { PalaceIndex } from '../../constants';
import { PALACE_WUXING, STAR_ORIGINAL_PALACE, SHI_GAN_RU_MU, LIU_YI_JI_XING } from '../../constants';
import type { TianGan } from '../../constants';
import type { DetectablePattern } from './patternsAuspicious';

// 五行相克关系：A克B
const WU_XING_KE: Record<string, string> = {
  '金': '木', '木': '土', '土': '水', '水': '火', '火': '金',
};

// 天干五行
const GAN_WUXING: Record<string, string> = {
  '戊': '土', '己': '土', '庚': '金', '辛': '金',
  '壬': '水', '癸': '水', '丁': '火', '丙': '火', '乙': '木',
};

export const INAUSPICIOUS_PATTERNS: DetectablePattern[] = [
  {
    name: '伏吟',
    type: '凶格',
    description: '星/门归原位不动，主停滞、拖延、有始无终。百事不宜妄动',
    tags: ['伏吟', '格局'],
    detect(chart) {
      const results: PalaceIndex[] = [];
      // 星伏吟：九星回到原始宫位
      for (const [idx, p] of Object.entries(chart.palaces)) {
        const palaceIdx = Number(idx) as PalaceIndex;
        if (STAR_ORIGINAL_PALACE[p.star] === palaceIdx) {
          results.push(palaceIdx);
        }
      }
      return results;
    },
  },
  {
    name: '反吟',
    type: '凶格',
    description: '星/门到对冲宫位，主反复不定、事与愿违。谋事多变',
    tags: ['反吟', '格局'],
    detect(chart) {
      // 对冲宫位：1↔9, 2↔8, 3↔7, 4↔6
      const CHONG: Record<number, number> = { 1: 9, 9: 1, 2: 8, 8: 2, 3: 7, 7: 3, 4: 6, 6: 4 };
      const results: PalaceIndex[] = [];
      for (const [idx, p] of Object.entries(chart.palaces)) {
        const palaceIdx = Number(idx) as PalaceIndex;
        const originalPalace = STAR_ORIGINAL_PALACE[p.star];
        if (originalPalace && CHONG[originalPalace] === palaceIdx) {
          results.push(palaceIdx);
        }
      }
      return results;
    },
  },
  {
    name: '入墓',
    type: '凶格',
    description: '天盘干入墓于所在宫位，主昏暗不明、被困难出',
    tags: ['入墓', '格局'],
    detect(chart) {
      // 十干入墓：乙癸临坤、丙戊临乾、丁己庚临艮、辛壬临巽
      const results: PalaceIndex[] = [];
      for (const [idx, p] of Object.entries(chart.palaces)) {
        const palaceIdx = Number(idx) as PalaceIndex;
        if (SHI_GAN_RU_MU[p.tianPanGan as TianGan] === palaceIdx) results.push(palaceIdx);
      }
      return results;
    },
  },
  {
    name: '击刑',
    type: '凶格',
    description: '六仪临刑宫（天盘六仪所带旬首之支与宫支相刑），主刑伤是非',
    tags: ['击刑', '格局'],
    detect(chart) {
      // 六仪击刑：戊临震、己临坤、庚临艮、辛临离、壬癸临巽
      const results: PalaceIndex[] = [];
      for (const [idx, p] of Object.entries(chart.palaces)) {
        const palaceIdx = Number(idx) as PalaceIndex;
        if (LIU_YI_JI_XING[p.tianPanGan as TianGan] === palaceIdx) results.push(palaceIdx);
      }
      return results;
    },
  },
  {
    name: '门迫',
    type: '凶格',
    description: '门的五行被所在宫位的五行所克，主事受迫不利',
    tags: ['门迫', '格局'],
    detect(chart) {
      const GATE_WX: Record<string, string> = {
        '休': '水', '死': '土', '伤': '木', '杜': '木',
        '开': '金', '惊': '金', '生': '土', '景': '火',
      };
      const results: PalaceIndex[] = [];
      for (const [idx, p] of Object.entries(chart.palaces)) {
        const palaceIdx = Number(idx) as PalaceIndex;
        if (palaceIdx === 5) continue;
        const gateWx = GATE_WX[p.gate];
        const palaceWx = PALACE_WUXING[palaceIdx];
        // 宫克门 = 门迫
        if (gateWx && palaceWx && WU_XING_KE[palaceWx] === gateWx) {
          results.push(palaceIdx);
        }
      }
      return results;
    },
  },
  {
    name: '太白入荧',
    type: '凶格',
    description: '庚加丙，白虎犯火，主贼来犯，兵战不利',
    tags: ['庚', '丙', '太白入荧'],
    detect(chart) {
      const results: PalaceIndex[] = [];
      for (const [idx, p] of Object.entries(chart.palaces)) {
        if (p.tianPanGan === '庚' && p.diPanGan === '丙') {
          results.push(Number(idx) as PalaceIndex);
        }
      }
      return results;
    },
  },
  {
    name: '荧入太白',
    type: '凶格',
    description: '丙加庚，贼人得利，门户有破，防盗防失',
    tags: ['丙', '庚', '荧入太白'],
    detect(chart) {
      const results: PalaceIndex[] = [];
      for (const [idx, p] of Object.entries(chart.palaces)) {
        if (p.tianPanGan === '丙' && p.diPanGan === '庚') {
          results.push(Number(idx) as PalaceIndex);
        }
      }
      return results;
    },
  },
  {
    name: '战格',
    type: '凶格',
    description: '庚加庚，太白同宫，主两败俱伤，大凶',
    tags: ['庚', '战格'],
    detect(chart) {
      const results: PalaceIndex[] = [];
      for (const [idx, p] of Object.entries(chart.palaces)) {
        if (p.tianPanGan === '庚' && p.diPanGan === '庚') {
          results.push(Number(idx) as PalaceIndex);
        }
      }
      return results;
    },
  },
  {
    name: '悖格',
    type: '凶格',
    description: '癸加丁，天网张向朱雀，文书口舌，讼事不利',
    tags: ['癸', '丁', '悖格'],
    detect(chart) {
      const results: PalaceIndex[] = [];
      for (const [idx, p] of Object.entries(chart.palaces)) {
        if (p.tianPanGan === '癸' && p.diPanGan === '丁') {
          results.push(Number(idx) as PalaceIndex);
        }
      }
      return results;
    },
  },
  {
    name: '大格',
    type: '凶格',
    description: '庚加癸，行事阻碍重重，大凶之兆',
    tags: ['庚', '癸', '大格'],
    detect(chart) {
      const results: PalaceIndex[] = [];
      for (const [idx, p] of Object.entries(chart.palaces)) {
        if (p.tianPanGan === '庚' && p.diPanGan === '癸') {
          results.push(Number(idx) as PalaceIndex);
        }
      }
      return results;
    },
  },
  {
    name: '小格',
    type: '凶格',
    description: '壬加庚，小凶之格，病讼不吉',
    tags: ['壬', '庚', '小格'],
    detect(chart) {
      const results: PalaceIndex[] = [];
      for (const [idx, p] of Object.entries(chart.palaces)) {
        if (p.tianPanGan === '壬' && p.diPanGan === '庚') {
          results.push(Number(idx) as PalaceIndex);
        }
      }
      return results;
    },
  },
  {
    name: '刑格',
    type: '凶格',
    description: '己加庚，主官讼刑伤，百事不利',
    tags: ['己', '庚', '刑格'],
    detect(chart) {
      const results: PalaceIndex[] = [];
      for (const [idx, p] of Object.entries(chart.palaces)) {
        if (p.tianPanGan === '己' && p.diPanGan === '庚') {
          results.push(Number(idx) as PalaceIndex);
        }
      }
      return results;
    },
  },
  {
    name: '上格',
    type: '凶格',
    description: '庚加己，主官讼纠缠，百事阻隔',
    tags: ['庚', '己', '上格'],
    detect(chart) {
      const results: PalaceIndex[] = [];
      for (const [idx, p] of Object.entries(chart.palaces)) {
        if (p.tianPanGan === '庚' && p.diPanGan === '己') {
          results.push(Number(idx) as PalaceIndex);
        }
      }
      return results;
    },
  },
  {
    name: '五不遇时',
    type: '凶格',
    description: '时干克日干，主此时辰诸事不宜',
    tags: ['五不遇时', '格局'],
    isChartWide: true,
    detect(chart) {
      const dayGanWx = GAN_WUXING[chart.siZhu.day.gan as string];
      const hourGanWx = GAN_WUXING[chart.siZhu.hour.gan as string];
      if (dayGanWx && hourGanWx && WU_XING_KE[hourGanWx] === dayGanWx) {
        return [1 as PalaceIndex]; // chart-wide: value ignored by interpreter
      }
      return [];
    },
  },
  {
    name: '时干入墓',
    type: '凶格',
    description: '时干落入自身墓库宫位，主此时诸事迟缓不利',
    tags: ['时干入墓', '格局'],
    detect(chart) {
      const hourGan = chart.siZhu.hour.gan;
      const muGong = SHI_GAN_RU_MU[hourGan];
      if (!muGong) return [];
      // 检查时干在地盘的位置是否就是墓库
      for (const [idx, p] of Object.entries(chart.palaces)) {
        if (p.diPanGan === hourGan && Number(idx) === muGong) {
          return [muGong];
        }
      }
      return [];
    },
  },
];
