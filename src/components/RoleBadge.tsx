import type { ListRole } from '../types';
import { getRoleDisplayLabel } from '../utils/todoRules';

const ROLE_STYLES: Record<ListRole, string> = {
  owner: 'border-[#C7D7FE] bg-[#EEF2FC] text-[#1B44B0]',
  editor: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]',
  viewer: 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]',
};

export function RoleBadge({
  role,
  compact = false,
}: {
  role: ListRole;
  compact?: boolean;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-md border font-medium whitespace-nowrap ${
        compact ? 'px-1.5 py-0.5 text-[11px] leading-tight' : 'px-2 py-0.5 text-xs'
      } ${ROLE_STYLES[role]}`}
    >
      {getRoleDisplayLabel(role)}
    </span>
  );
}
