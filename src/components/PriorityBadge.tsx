import { ChevronDown } from 'lucide-react';
import type { Priority } from '../types';
import { PRIORITY_LABELS, PRIORITY_ORDER } from '../utils/todoRules';

export const PRIORITY_BADGE_STYLES: Record<Priority, string> = {
  urgent: 'border-[#F3C6C6] bg-[#FDF2F2] text-[#9B1C1C]',
  high: 'border-[#FED7AA] bg-[#FFF7ED] text-[#9A3412]',
  medium: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E40AF]',
  low: 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]',
};

export const PRIORITY_HEADING_STYLES: Record<Priority, string> = {
  urgent: 'text-[#9B1C1C]',
  high: 'text-[#9A3412]',
  medium: 'text-[#1E40AF]',
  low: 'text-[#475569]',
};

export function PriorityBadge({
  priority,
  muted = false,
}: {
  priority: Priority;
  muted?: boolean;
}) {
  const styles = muted
    ? 'border-[#E4E7EC] bg-[#F6F7F9] text-[#8A93A1]'
    : PRIORITY_BADGE_STYLES[priority];

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${styles}`}
    >
      {PRIORITY_LABELS[priority]}
    </span>
  );
}

interface PrioritySelectProps {
  id?: string;
  value: Priority;
  ariaLabel?: string;
  disabled?: boolean;
  compact?: boolean;
  onChange: (next: Priority) => void;
}

export function PrioritySelect({
  id,
  value,
  ariaLabel,
  disabled = false,
  compact = false,
  onChange,
}: PrioritySelectProps) {
  const visualStyle = compact
    ? `rounded-md border py-1 pl-2.5 pr-6 text-xs font-medium leading-4 ${PRIORITY_BADGE_STYLES[value]}`
    : 'min-h-[44px] rounded-lg border border-[#D4D9E1] bg-white py-2 pl-3 pr-8 text-sm font-medium text-[#14181F] hover:border-[#B5BECB]';

  const iconClass = compact
    ? 'right-1.5 h-3.5 w-3.5 opacity-70'
    : 'right-2.5 h-4 w-4 text-[#64748B]';

  return (
    <span className="relative inline-flex shrink-0 items-center">
      <select
        id={id}
        value={value}
        aria-label={ariaLabel}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as Priority)}
        className={`cursor-pointer appearance-none transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${visualStyle}`}
      >
        {PRIORITY_ORDER.map((option) => (
          <option key={option} value={option}>
            {PRIORITY_LABELS[option]}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className={`pointer-events-none absolute ${iconClass}`}
      />
    </span>
  );
}
