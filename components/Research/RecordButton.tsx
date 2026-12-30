'use client';

import { useState } from 'react';
import type { QimenChart } from '@/lib/qimen/types';
import type { EventTypeKey } from '@/lib/qimen/interpretation/data/yongShen';
import { buildResearchRecord } from '@/lib/qimen/research/record';
import { saveEvent } from '@/lib/qimen/research/eventStore';
import { OUTCOME_DEFINITIONS } from '@/lib/qimen/research/schema';

/**
 * 把这次解盘登记进研究记录。
 *
 * 为什么是显式按钮而不是自动登记：用神面板是用来「翻」的 —— 用户会挨个点九个事类
 * 看各说什么。自动登记会把这些试探性点击全灌进数据集，而每一条都是没人打算回访的
 * 噪声。agent 流水线可以自动登记，是因为跑一次有明确代价、必然对应一个真实问题。
 */
export function RecordButton({
  chart, eventType, question,
}: {
  chart: QimenChart;
  eventType: EventTypeKey;
  question?: string;
}) {
  const [saved, setSaved] = useState(false);
  const [draft, setDraft] = useState(question ?? '');
  const [error, setError] = useState<string | null>(null);

  const def = OUTCOME_DEFINITIONS[eventType];

  const save = () => {
    const q = draft.trim();
    if (!q) {
      setError('请先写下所测何事 —— 没有问题的记录事后无从判断结果');
      return;
    }
    try {
      const record = buildResearchRecord(chart, eventType, q, { source: 'rule' });
      if (!saveEvent(record)) {
        setError('该记录已存在，未重复登记');
        return;
      }
      setSaved(true);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : '登记失败');
    }
  };

  if (saved) {
    return (
      <div className="rounded-lg border border-qimen-green/30 bg-qimen-green/5 px-3 py-2 text-xs text-qimen-green">
        ✓ 已登记。{def.timeHorizon}后到「记录」页回访，填上实际结果与日期。
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-qimen-border bg-qimen-bg p-3">
      <p className="text-xs text-qimen-text-secondary">
        登记留档，日后回访填写结果 —— 系统的真实准确率只能这样得出
      </p>
      <div className="mt-2 flex gap-2">
        <input
          value={draft}
          onChange={e => { setDraft(e.target.value); setError(null); }}
          placeholder="所测何事（如：下周二面试能否拿到 offer）"
          className="min-w-0 flex-1 rounded border border-qimen-border bg-qimen-surface px-2 py-1.5 text-xs"
        />
        <button
          onClick={save}
          className="shrink-0 rounded bg-qimen-gold px-3 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
        >
          登记
        </button>
      </div>
      <p className="mt-1.5 text-[10px] text-qimen-text-secondary/60">
        判定标准：正例＝{def.positiveLabel}；负例＝{def.negativeLabel}；窗口＝{def.timeHorizon}
      </p>
      {error && <p className="mt-1.5 text-xs text-qimen-red">{error}</p>}
    </div>
  );
}
