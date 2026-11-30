import { LAUNCH_STATE_NOTE } from "../lib/region";

export function LaunchStateNote({ className = "mt-2" }: { className?: string }) {
  return (
    <p className={`text-sm text-[var(--rw-ink-muted)] ${className}`}>
      {LAUNCH_STATE_NOTE}
    </p>
  );
}
