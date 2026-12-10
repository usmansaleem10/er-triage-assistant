import { clsx } from 'clsx';
import { Tooltip as TooltipPrimitive } from 'radix-ui';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { forwardRef } from 'react';
import { useUI } from '../context';

export const cx = clsx;

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';

const VARIANTS: Record<Variant, string> = {
  primary: 'rtc:bg-primary rtc:text-primary-foreground rtc:hover:brightness-110 rtc:shadow-sm',
  secondary: 'rtc:bg-muted rtc:text-foreground rtc:hover:bg-accent',
  ghost: 'rtc:text-muted-foreground rtc:hover:bg-muted rtc:hover:text-foreground',
  danger: 'rtc:bg-danger rtc:text-danger-foreground rtc:hover:brightness-110 rtc:shadow-sm',
  outline: 'rtc:border rtc:border-border rtc:bg-background rtc:text-foreground rtc:hover:bg-muted',
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: Variant;
  readonly size?: 'sm' | 'md';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', className, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        'rtc:inline-flex rtc:items-center rtc:justify-center rtc:gap-1.5 rtc:rounded-md rtc:font-medium rtc:whitespace-nowrap rtc:transition-[background-color,filter,color] rtc:disabled:opacity-50',
        size === 'sm' ? 'rtc:h-8 rtc:px-2.5 rtc:text-xs' : 'rtc:h-9 rtc:px-3.5 rtc:text-sm',
        VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
});

export function Tooltip({
  label,
  children,
  side = 'top',
}: {
  label: string;
  children: ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
}) {
  const { portalContainer } = useUI();
  return (
    <TooltipPrimitive.Root delayDuration={300}>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal container={portalContainer}>
        <TooltipPrimitive.Content
          side={side}
          sideOffset={6}
          className="rtc:z-50 rtc:max-w-64 rtc:rounded-md rtc:bg-foreground rtc:px-2 rtc:py-1 rtc:text-xs rtc:text-background rtc:shadow-md rtc:motion-safe:animate-rtc-in"
        >
          {label}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

export interface IconButtonProps extends ButtonProps {
  /** Accessible name, also shown as tooltip. */
  readonly label: string;
  readonly tooltip?: string;
}

/** Icon-only button with an accessible name and a tooltip. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, tooltip, className, variant = 'ghost', size = 'md', ...props },
  ref,
) {
  return (
    <Tooltip label={tooltip ?? label}>
      <Button
        ref={ref}
        aria-label={label}
        variant={variant}
        size={size}
        className={cx(size === 'sm' ? 'rtc:w-8 rtc:px-0' : 'rtc:w-9 rtc:px-0', className)}
        {...props}
      />
    </Tooltip>
  );
});

export function Badge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: 'neutral' | 'danger' | 'warning' | 'success' | 'info';
  children: ReactNode;
  className?: string;
}) {
  const tones = {
    neutral: 'rtc:bg-muted rtc:text-muted-foreground',
    danger: 'rtc:bg-danger-soft rtc:text-danger-text',
    warning: 'rtc:bg-warning-soft rtc:text-warning-text',
    success: 'rtc:bg-success-soft rtc:text-success-text',
    info: 'rtc:bg-info-soft rtc:text-info-text',
  } as const;
  return (
    <span
      className={cx(
        'rtc:inline-flex rtc:items-center rtc:gap-1 rtc:rounded-sm rtc:px-1.5 rtc:py-0.5 rtc:text-[0.6875rem] rtc:leading-4 rtc:font-medium',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Section({
  title,
  children,
  aside,
  className,
}: {
  title: string;
  children: ReactNode;
  aside?: ReactNode;
  className?: string;
}) {
  const id = `rtc-section-${title.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <section aria-labelledby={id} className={cx('rtc:flex rtc:flex-col rtc:gap-2', className)}>
      <div className="rtc:flex rtc:items-center rtc:justify-between rtc:gap-2">
        <h3
          id={id}
          className="rtc:text-[0.6875rem] rtc:font-semibold rtc:tracking-wide rtc:text-muted-foreground rtc:uppercase"
        >
          {title}
        </h3>
        {aside}
      </div>
      {children}
    </section>
  );
}
