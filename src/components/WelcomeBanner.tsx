import { useEffect } from 'react';
import { Check, Plus, X } from 'lucide-react';

interface WelcomeBannerProps {
  open: boolean;
  escapeEnabled?: boolean;
  isReplay?: boolean;
  onCreateFirstList: () => void;
  onDismiss: () => void;
}

const TUTORIAL_STEPS = [
  'Create a list',
  'Add tasks and tick them done',
  'See how many items are still open',
  'Your lists are private to your account and available on phone and desktop',
] as const;

export function WelcomeBanner({
  open,
  escapeEnabled = true,
  isReplay = false,
  onCreateFirstList,
  onDismiss,
}: WelcomeBannerProps) {
  useEffect(() => {
    if (!open || !escapeEnabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, escapeEnabled, onDismiss]);

  if (!open) return null;

  return (
    <section
      role="region"
      aria-labelledby="welcome-tutorial-title"
      data-welcome-banner="true"
      className="mb-6 rounded-xl border border-[#C7D7FE] bg-[#F5F8FF] p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#2255D6] text-white"
            aria-hidden="true"
          >
            <Check className="h-4 w-4" strokeWidth={2.5} />
          </span>
          <h2
            id="welcome-tutorial-title"
            className="text-base font-semibold tracking-tight text-[#14181F] sm:text-lg"
          >
            Welcome to NEXORA Marklist
          </h2>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss welcome guide"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#5A6472] transition-colors hover:bg-[#E6ECFB] hover:text-[#14181F]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <ol className="mt-3.5 grid gap-2 sm:grid-cols-2 sm:gap-x-5 sm:gap-y-2.5">
        {TUTORIAL_STEPS.map((step, idx) => (
          <li key={step} className="flex items-start gap-2.5 text-sm leading-snug text-[#273142]">
            <span
              className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-semibold text-[#2255D6] ring-1 ring-[#C7D7FE]"
              aria-hidden="true"
            >
              {idx + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={onCreateFirstList}
          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#2255D6] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#1B44B0] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {isReplay ? 'Create a list' : 'Create your first list'}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-[#C7D7FE] bg-white px-4 py-2 text-sm font-medium text-[#1B44B0] transition-colors hover:bg-[#EEF2FC] whitespace-nowrap"
        >
          Got it
        </button>
      </div>
    </section>
  );
}
