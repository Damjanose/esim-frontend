"use client";

export type SegmentedOption<T extends string> = { value: T; label: string; help?: string };

type Props<T extends string> = {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  disabled?: boolean;
};

export function Segmented<T extends string>({ options, value, onChange, ariaLabel, disabled = false }: Props<T>) {
  const help = options.find((option) => option.value === value)?.help;
  return (
    <div className="space-y-2">
      <div role="radiogroup" aria-label={ariaLabel} className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              onClick={() => onChange(option.value)}
              className={`h-9 rounded-full border px-4 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                selected
                  ? "border-midnight bg-midnight text-aqua"
                  : "border-line bg-white text-midnight hover:border-cyan"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      {help ? <p className="text-xs text-muted">{help}</p> : null}
    </div>
  );
}
