import clsx from 'clsx';
import { withBase } from '@/lib/base-path';

/** Demo app mark (gold clipboard). `lockup` adds the product name under the mark. */
export function Logo({ size = 40, lockup = false, className }: { size?: number; lockup?: boolean; className?: string }) {
  return (
    <span className={clsx('inline-flex flex-col items-center', className)} role="img" aria-label="المهام اليومية · Daily Tasks">
      <img src={withBase('/brand/logo-mark.svg')} width={size} height={size} alt="" aria-hidden className="select-none" draggable={false} />
      {lockup && (
        <span dir="ltr" className="mt-3 font-semibold uppercase text-brand-600" style={{ fontSize: Math.max(9, size / 10), letterSpacing: '0.3em', marginInlineStart: '0.3em' }} aria-hidden>
          Daily Tasks
        </span>
      )}
    </span>
  );
}
