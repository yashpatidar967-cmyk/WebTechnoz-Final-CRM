import React from 'react';
import { TaskDeadlineBucket, TaskDeadlineFilter, TaskSummaryCounts } from '../types';

interface TaskSummaryCardsProps {
  counts: TaskSummaryCounts;
  selectedDeadline: TaskDeadlineFilter;
  onSelectDeadline: (bucket: TaskDeadlineBucket) => void;
}

interface CardMeta {
  key: TaskDeadlineBucket;
  label: string;
  dotClass: string;
  baseBg: string;
  activeRing: string;
  countClass: string;
  labelClass: string;
}

const CARD_CONFIG: CardMeta[] = [
  {
    key: 'overdue',
    label: 'Overdue',
    dotClass: 'bg-red-500',
    baseBg:
      'bg-red-50/70 dark:bg-red-950/25 border-red-200/80 dark:border-red-900/50 hover:bg-red-50 dark:hover:bg-red-950/40',
    activeRing:
      'ring-2 ring-red-500 border-red-400 dark:border-red-500 bg-red-50 dark:bg-red-950/45 shadow-sm',
    countClass: 'text-red-700 dark:text-red-400',
    labelClass: 'text-red-800/80 dark:text-red-300/90',
  },
  {
    key: 'today',
    label: 'Due Today',
    dotClass: 'bg-orange-500',
    baseBg:
      'bg-orange-50/70 dark:bg-orange-950/25 border-orange-200/80 dark:border-orange-900/50 hover:bg-orange-50 dark:hover:bg-orange-950/40',
    activeRing:
      'ring-2 ring-orange-500 border-orange-400 dark:border-orange-500 bg-orange-50 dark:bg-orange-950/45 shadow-sm',
    countClass: 'text-orange-700 dark:text-orange-400',
    labelClass: 'text-orange-800/80 dark:text-orange-300/90',
  },
  {
    key: 'tomorrow',
    label: 'Tomorrow',
    dotClass: 'bg-amber-500',
    baseBg:
      'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200/80 dark:border-amber-900/50 hover:bg-amber-50 dark:hover:bg-amber-950/40',
    activeRing:
      'ring-2 ring-amber-500 border-amber-400 dark:border-amber-500 bg-amber-50 dark:bg-amber-950/45 shadow-sm',
    countClass: 'text-amber-700 dark:text-amber-400',
    labelClass: 'text-amber-800/80 dark:text-amber-300/90',
  },
  {
    key: 'next_2_3',
    label: 'Next 2–3 Days',
    dotClass: 'bg-blue-500',
    baseBg:
      'bg-blue-50/70 dark:bg-blue-950/25 border-blue-200/80 dark:border-blue-900/50 hover:bg-blue-50 dark:hover:bg-blue-950/40',
    activeRing:
      'ring-2 ring-blue-500 border-blue-400 dark:border-blue-500 bg-blue-50 dark:bg-blue-950/45 shadow-sm',
    countClass: 'text-blue-700 dark:text-blue-400',
    labelClass: 'text-blue-800/80 dark:text-blue-300/90',
  },
  {
    key: 'next_4_7',
    label: 'Next 4–7 Days',
    dotClass: 'bg-purple-500',
    baseBg:
      'bg-purple-50/70 dark:bg-purple-950/25 border-purple-200/80 dark:border-purple-900/50 hover:bg-purple-50 dark:hover:bg-purple-950/40',
    activeRing:
      'ring-2 ring-purple-500 border-purple-400 dark:border-purple-500 bg-purple-50 dark:bg-purple-950/45 shadow-sm',
    countClass: 'text-purple-700 dark:text-purple-400',
    labelClass: 'text-purple-800/80 dark:text-purple-300/90',
  },
  {
    key: 'later',
    label: 'Later',
    dotClass: 'bg-slate-400 dark:bg-slate-500',
    baseBg:
      'bg-slate-50/90 dark:bg-slate-800/60 border-slate-200/90 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800',
    activeRing:
      'ring-2 ring-slate-500 border-slate-400 dark:border-slate-400 bg-slate-100 dark:bg-slate-800 shadow-sm',
    countClass: 'text-slate-700 dark:text-slate-200',
    labelClass: 'text-slate-600 dark:text-slate-300',
  },
];

export const TaskSummaryCards: React.FC<TaskSummaryCardsProps> = ({
  counts,
  selectedDeadline,
  onSelectDeadline,
}) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
      {CARD_CONFIG.map((card) => {
        const isSelected = selectedDeadline === card.key;
        const count = counts[card.key];

        return (
          <button
            key={card.key}
            type="button"
            onClick={() => onSelectDeadline(card.key)}
            aria-pressed={isSelected}
            className={`group text-left rounded-xl border px-3.5 py-3 transition-all cursor-pointer select-none focus:outline-none focus:ring-2 focus:ring-[#2563EB] ${
              isSelected ? card.activeRing : card.baseBg
            }`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className={`text-xs font-semibold truncate ${card.labelClass}`}>
                {card.label}
              </span>
              <span
                className={`w-2 h-2 rounded-full shrink-0 transition-transform ${card.dotClass} ${
                  isSelected ? 'scale-125' : 'opacity-75 group-hover:opacity-100'
                }`}
              />
            </div>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className={`text-2xl font-bold tracking-tight tabular-nums leading-none ${card.countClass}`}>
                {count}
              </span>
              {isSelected && (
                <span className="text-[10px] font-semibold uppercase tracking-wide opacity-80 text-current">
                  Active
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
};
