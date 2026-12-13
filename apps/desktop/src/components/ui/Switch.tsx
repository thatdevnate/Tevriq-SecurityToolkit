import * as RadixSwitch from "@radix-ui/react-switch";
import { useId } from "react";

interface SwitchRowProps {
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
}

/** A labelled setting row with an accessible toggle. */
export function SwitchRow({
  label,
  description,
  checked,
  disabled,
  onCheckedChange,
}: SwitchRowProps) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-6 py-3.5">
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-medium text-fg">
          {label}
        </label>
        <p id={`${id}-desc`} className="mt-0.5 text-[13px] text-fg-muted">
          {description}
        </p>
      </div>
      <RadixSwitch.Root
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
        aria-describedby={`${id}-desc`}
        className="relative h-5 w-9 shrink-0 rounded-full bg-border-strong transition-colors duration-150 data-[state=checked]:bg-accent disabled:opacity-50"
      >
        <RadixSwitch.Thumb className="block size-4 translate-x-0.5 rounded-full bg-white shadow-(--shadow-pop) transition-transform duration-150 data-[state=checked]:translate-x-[18px]" />
      </RadixSwitch.Root>
    </div>
  );
}

interface InlineSwitchProps {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

/** A compact label + toggle for toolbars. */
export function InlineSwitch({ label, checked, onCheckedChange }: InlineSwitchProps) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-[12.5px] text-fg-muted">
        {label}
      </label>
      <RadixSwitch.Root
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="relative h-4.5 w-8 shrink-0 rounded-full bg-border-strong transition-colors duration-150 data-[state=checked]:bg-accent"
      >
        <RadixSwitch.Thumb className="block size-3.5 translate-x-0.5 rounded-full bg-white shadow-(--shadow-pop) transition-transform duration-150 data-[state=checked]:translate-x-4" />
      </RadixSwitch.Root>
    </div>
  );
}
