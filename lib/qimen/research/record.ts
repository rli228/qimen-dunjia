/**
 * 研究记录构建
 *
 * agent 流水线和规则解盘两条路径都要产出**同构**的记录，否则将来按 source 分组
 * 统计时会发现两边字段对不齐。此处是唯一的构建入口。
 */

import type { QimenChart } from '../types';
import type { PalaceIndex } from '../constants';
import type { EventTypeKey } from '../interpretation/data/yongShen';
import { analyzeYongShen } from '../interpretation/yongShenAnalysis';
import { analyzeTiming } from '../interpretation/timing';
import { buildEvent } from './eventStore';
import type { EventRecord } from './schema';

export interface AgentPredictionInput {
  tier: string;
  headline: string;
  confidence: string;
  verdict: string;
  degraded: boolean;
}

/**
 * 构建带应期预测的记录。
 *
 * 应期是整条记录里唯一天然可证伪的字段，两条路径都必须带上 ——
 * 否则规则解盘产生的记录将来无法参与命中率统计。
 */
export function buildResearchRecord(
  chart: QimenChart,
  eventType: EventTypeKey,
  question: string,
  options: {
    source: EventRecord['source'];
    agent?: AgentPredictionInput;
    questionMeta?: Record<string, string>;
  },
): EventRecord {
  const palaces = analyzeYongShen(chart, eventType).locations
    .map(l => l.palace)
    .filter((p): p is PalaceIndex => p !== null);
  const timing = analyzeTiming(chart, palaces);

  return buildEvent(chart, eventType, question, {
    source: options.source,
    questionMeta: options.questionMeta,
    prediction: {
      ...(options.agent ? { agent: options.agent } : {}),
      timing: {
        distance: timing.distance,
        suggestedUnit: timing.suggestedUnit,
        candidates: timing.candidates.map(c => ({
          method: c.method,
          value: c.value,
          unit: c.unit,
        })),
      },
    },
  });
}
