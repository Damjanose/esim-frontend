"use client";

/**
 * "Use €X credit": a switch for the customer's spendable referral credit. The
 * parent decides whether to show it (only when there is a balance) and what
 * the default is. Tokens only, same switch look as the account toggles.
 */
export function CreditToggle({
  availableLabel,
  checked,
  onChange,
  disabled = false
}: {
  /** The balance already formatted, e.g. "€2.00". */
  availableLabel: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4 rounded-[12px] border border-outline/70 bg-surface pl-4 pr-3">
      <span className="min-w-0 text-sm font-bold text-brandInk">Use {availableLabel} credit</span>
      <button
        aria-checked={checked}
        aria-label={`Use ${availableLabel} credit`}
        className={`relative h-7 w-12 shrink-0 rounded-full p-1 transition disabled:cursor-not-allowed disabled:opacity-60 ${checked ? "bg-brandBlue" : "bg-outline"}`}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        role="switch"
        type="button"
      >
        <span
          className={`block h-5 w-5 rounded-full bg-white shadow transition ${checked ? "translate-x-5" : "translate-x-0"}`}
        />
      </button>
    </div>
  );
}
