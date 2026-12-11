import { ArrowLeft, Check, Minus, Plus, Search, X } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { cn } from 'cn';

import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Spinner } from '@/components/ui/spinner';
import { stockTone, toGrid } from '@/lib/variants';

/*
 * The small set of building blocks every screen in the redesign uses. They are
 * plain elements with large touch targets (44px and up), because the app is used
 * one-handed on a phone at the counter.
 */

export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mx-auto w-full max-w-2xl px-4 pt-4 pb-8', className)}>{children}</div>;
}

export function PageTitle({
  title,
  sub,
  back,
  action,
}: {
  title: string;
  sub?: ReactNode;
  back?: { to: string; label: string };
  action?: ReactNode;
}) {
  return (
    <header className="mb-4">
      {back ? (
        <Link
          to={back.to}
          className="-ml-1 mb-1 inline-flex min-h-11 items-center gap-1 px-1 text-sm text-muted-foreground"
        >
          <ArrowLeft className="size-4" />
          {back.label}
        </Link>
      ) : null}
      {title || action ? (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">{title}</h1>
            {sub ? <p className="mt-0.5 text-[15px] text-muted-foreground">{sub}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
    </header>
  );
}

type BigButtonProps = ComponentProps<'button'> & {
  variant?: 'primary' | 'outline' | 'danger';
  busy?: boolean;
};

export function BigButton({
  variant = 'primary',
  busy,
  className,
  children,
  disabled,
  ...props
}: BigButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || busy}
      className={cn(
        'flex h-14 w-full items-center justify-center gap-2 rounded-2xl px-4 text-[17px] font-bold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50',
        variant === 'primary' &&
          'bg-primary text-primary-foreground shadow-glow active:bg-primary/85',
        variant === 'outline' && 'bg-card shadow-soft active:bg-muted',
        variant === 'danger' && 'bg-card text-destructive shadow-soft active:bg-muted',
        className,
      )}
      {...props}
    >
      {busy ? <Spinner className="size-5" /> : null}
      {children}
    </button>
  );
}

export function BigLink({
  to,
  children,
  variant = 'primary',
  className,
}: {
  to: string;
  children: ReactNode;
  variant?: 'primary' | 'outline';
  className?: string;
}) {
  return (
    <Link
      to={to}
      className={cn(
        'flex h-14 w-full items-center justify-center gap-2 rounded-2xl px-4 text-[17px] font-bold',
        variant === 'primary'
          ? 'bg-primary text-primary-foreground shadow-glow'
          : 'bg-card shadow-soft',
        className,
      )}
    >
      {children}
    </Link>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoFocus?: boolean;
}) {
  return (
    <label className="mb-3 flex h-13 items-center gap-2.5 rounded-2xl bg-card px-4 shadow-soft-sm focus-within:ring-2 focus-within:ring-ring/60">
      <Search className="size-5 shrink-0 text-muted-foreground" />
      <input
        type="search"
        value={value}
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-full min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="-mr-2 p-2"
        >
          <X className="size-5 text-muted-foreground" />
        </button>
      ) : null}
    </label>
  );
}

export function ChipRow({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
      {children}
    </div>
  );
}

export function Chip({
  active,
  onClick,
  children,
  count,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  count?: number;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[15px] font-medium',
        active
          ? 'border-[1.5px] border-primary bg-tint text-tint-foreground'
          : 'border-transparent bg-card shadow-soft-sm',
      )}
    >
      {children}
      {count !== undefined ? <span className="text-[13px] opacity-70">{count}</span> : null}
    </button>
  );
}

/** A tappable option: a size, a colour, a reason. */
export function Option({
  selected,
  disabled,
  onClick,
  label,
  hint,
  hintTone,
  className,
}: {
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
  label: ReactNode;
  hint?: ReactNode;
  hintTone?: 'low' | 'out';
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'flex min-h-14 min-w-16 flex-col items-center justify-center rounded-2xl border-[1.5px] px-3 py-1.5 text-[17px] font-semibold',
        selected
          ? 'border-[2.5px] border-primary bg-tint text-tint-foreground'
          : 'border-transparent bg-card shadow-soft-sm',
        disabled &&
          'border-dashed border-border bg-transparent text-muted-foreground/60 shadow-none',
        className,
      )}
    >
      {label}
      {hint !== undefined ? (
        <small
          className={cn(
            'text-xs font-medium text-muted-foreground',
            hintTone === 'low' && 'text-stock-low-text',
            hintTone === 'out' && 'text-stock-out-of-stock',
          )}
        >
          {hint}
        </small>
      ) : null}
    </button>
  );
}

export function FieldLabel({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label
      htmlFor={htmlFor}
      className="mt-4 mb-1.5 block text-sm font-semibold text-muted-foreground"
    >
      {children}
    </label>
  );
}

export function TextInput({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'h-13 w-full rounded-2xl border-[1.5px] border-border bg-background px-4 text-[17px] outline-none focus:border-primary aria-invalid:border-destructive',
        className,
      )}
      {...props}
    />
  );
}

export function QtyStepper({
  value,
  onChange,
  min = 1,
  max,
  size = 'lg',
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  size?: 'lg' | 'sm';
}) {
  const box = size === 'lg' ? 'size-14 rounded-2xl' : 'size-9 rounded-xl';
  return (
    <div className="flex items-center">
      <button
        type="button"
        aria-label="One less"
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
        className={cn(
          box,
          'flex items-center justify-center border-[1.5px] border-primary bg-tint text-tint-foreground disabled:opacity-40',
        )}
      >
        <Minus className={size === 'lg' ? 'size-6' : 'size-4'} />
      </button>
      <span
        className={cn(
          'tabular text-center font-bold',
          size === 'lg' ? 'w-18 text-[26px]' : 'w-9 text-base',
        )}
      >
        {value}
      </span>
      <button
        type="button"
        aria-label="One more"
        disabled={max !== undefined && value >= max}
        onClick={() => onChange(value + 1)}
        className={cn(
          box,
          'flex items-center justify-center border-[1.5px] border-primary bg-tint text-tint-foreground disabled:opacity-40',
        )}
      >
        <Plus className={size === 'lg' ? 'size-6' : 'size-4'} />
      </button>
    </div>
  );
}

const PALETTE = [
  '#3B3B3B',
  '#2E4A7D',
  '#1F3A5F',
  '#6B7045',
  '#7A4B2A',
  '#5D4A7A',
  '#8C5A3C',
  '#2F6B5A',
];

/** The product photo, or a coloured tile with its initials when there is none. */
export function ProductThumb({
  name,
  imageUrl,
  size = 56,
  className,
}: {
  name: string;
  imageUrl?: string | null;
  size?: number;
  className?: string;
}) {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt=""
        style={{ width: size, height: size }}
        className={cn('shrink-0 rounded-xl border object-cover', className)}
      />
    );
  }
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
  const color =
    PALETTE[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % PALETTE.length];
  return (
    <div
      aria-hidden
      style={{ width: size, height: size, background: color }}
      className={cn(
        'flex shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white',
        className,
      )}
    >
      {initials}
    </div>
  );
}

const TONE_CLASS = {
  ok: 'bg-card shadow-soft-sm',
  low: 'bg-stock-low-stock/15 text-stock-low-text',
  out: 'bg-stock-out-of-stock/12 text-stock-out-of-stock',
} as const;

/** Stock per colour (rows) and size (columns). Cells a product does not come in show a dash. */
export function StockGrid({
  variants,
  large,
  onCell,
}: {
  variants: ReadonlyArray<{ id: string; size: string; color: string; stockQuantity: number }>;
  large?: boolean;
  onCell?: (variantId: string) => void;
}) {
  const grid = toGrid(variants);
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-1.5 text-center">
        <thead>
          <tr>
            <th className="w-16" />
            {grid.sizes.map((size) => (
              <th key={size} scope="col" className="text-xs font-semibold text-muted-foreground">
                {size}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.colors.map((color) => (
            <tr key={color}>
              <th
                scope="row"
                className="pr-1 text-left text-xs font-semibold text-muted-foreground"
              >
                {color}
              </th>
              {grid.sizes.map((size) => {
                const variant = grid.cell(color, size);
                if (!variant) {
                  return (
                    <td
                      key={size}
                      className={cn(
                        'rounded-xl bg-muted/50 text-muted-foreground',
                        large ? 'h-13' : 'h-10',
                      )}
                    >
                      –
                    </td>
                  );
                }
                const content = (
                  <span className={cn('tabular font-semibold', large ? 'text-lg' : 'text-[15px]')}>
                    {variant.stockQuantity}
                  </span>
                );
                return (
                  <td
                    key={size}
                    className={cn(
                      'rounded-xl',
                      TONE_CLASS[stockTone(variant.stockQuantity)],
                      large ? 'h-13' : 'h-10',
                    )}
                  >
                    {onCell ? (
                      <button
                        type="button"
                        className="h-full w-full"
                        onClick={() => onCell(variant.id)}
                      >
                        {content}
                      </button>
                    ) : (
                      content
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A size-by-colour grid of number boxes, for receiving and counting stock. */
export function NumberGrid({
  variants,
  values,
  onChange,
  hint,
}: {
  variants: ReadonlyArray<{ id: string; size: string; color: string; stockQuantity: number }>;
  values: Record<string, string>;
  onChange: (variantId: string, value: string) => void;
  hint: (variant: { stockQuantity: number }) => string;
}) {
  const grid = toGrid(variants);
  return (
    <div className="-mx-1 overflow-x-auto">
      <table className="w-full border-separate border-spacing-1.5 text-center">
        <thead>
          <tr>
            <th className="w-16" />
            {grid.sizes.map((size) => (
              <th key={size} scope="col" className="text-xs font-semibold text-muted-foreground">
                {size}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.colors.map((color) => (
            <tr key={color}>
              <th
                scope="row"
                className="pr-1 text-left text-xs font-semibold text-muted-foreground"
              >
                {color}
              </th>
              {grid.sizes.map((size) => {
                const variant = grid.cell(color, size);
                if (!variant) {
                  return (
                    <td key={size} className="align-top">
                      <div className="flex h-13 items-center justify-center rounded-xl border-[1.5px] border-dashed text-muted-foreground/60">
                        –
                      </div>
                    </td>
                  );
                }
                return (
                  <td key={size} className="align-top">
                    <input
                      inputMode="numeric"
                      pattern="[0-9]*"
                      aria-label={`${color} ${size}`}
                      value={values[variant.id] ?? ''}
                      onChange={(event) =>
                        onChange(variant.id, event.target.value.replace(/\D/g, '').slice(0, 6))
                      }
                      className="tabular h-13 w-full min-w-14 rounded-xl border-[1.5px] border-border bg-background text-center text-lg font-bold outline-none focus:border-2 focus:border-primary"
                    />
                    <div className="mt-0.5 text-[11px] text-muted-foreground">{hint(variant)}</div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('rounded-[22px] bg-card p-4 shadow-soft', className)}>{children}</div>;
}

export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: 'good' }) {
  return (
    <div>
      <div className="text-[13px] text-muted-foreground">{label}</div>
      <div
        className={cn('tabular text-xl font-extrabold', tone === 'good' && 'text-profit-positive')}
      >
        {value}
      </div>
    </div>
  );
}

/** The confirmation screen that ends every flow, with one clear way out. */
export function DoneScreen({
  title,
  sub,
  tone = 'good',
  icon,
  children,
  actions,
}: {
  title: string;
  sub?: ReactNode;
  tone?: 'good' | 'neutral';
  icon?: ReactNode;
  children?: ReactNode;
  actions: ReactNode;
}) {
  return (
    <Screen className="pt-14 text-center">
      <div
        className={cn(
          'mx-auto mb-5 flex size-22 items-center justify-center rounded-full',
          tone === 'good'
            ? 'bg-success text-success-foreground'
            : 'bg-primary text-primary-foreground',
        )}
      >
        {icon ?? <Check className="size-11" strokeWidth={3} />}
      </div>
      <h1 className="text-[28px] font-extrabold tracking-tight">{title}</h1>
      {sub ? <p className="mt-1 text-[17px] text-muted-foreground">{sub}</p> : null}
      {children ? <div className="mt-6 text-left">{children}</div> : null}
      <div className="mt-6 space-y-2.5">{actions}</div>
    </Screen>
  );
}

export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[92dvh] max-w-2xl gap-0 overflow-y-auto rounded-t-3xl px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-border" aria-hidden />
        <SheetTitle className="pr-8 text-xl font-bold">{title}</SheetTitle>
        {description ? <SheetDescription>{description}</SheetDescription> : null}
        {children}
      </SheetContent>
    </Sheet>
  );
}

export function Loading() {
  return (
    <div className="flex justify-center py-16">
      <Spinner className="size-6 text-muted-foreground" />
    </div>
  );
}

export function Empty({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="py-14 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {sub ? <p className="mt-1 text-muted-foreground">{sub}</p> : null}
      {action ? <div className="mx-auto mt-5 max-w-xs">{action}</div> : null}
    </div>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className="mt-3 rounded-xl bg-destructive/10 px-4 py-3 text-[15px] text-destructive"
    >
      {children}
    </p>
  );
}

/** A tappable list row with an optional thumbnail and a value on the right. */
export function ListRow({
  to,
  onClick,
  leading,
  title,
  sub,
  trailing,
}: {
  to?: string;
  onClick?: () => void;
  leading?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  trailing?: ReactNode;
}) {
  const body = (
    <>
      {leading}
      <div className="min-w-0 flex-1 text-left">
        <div className="truncate text-[17px] font-semibold">{title}</div>
        {sub ? <div className="truncate text-sm text-muted-foreground">{sub}</div> : null}
      </div>
      {trailing ? <div className="shrink-0 text-right">{trailing}</div> : null}
    </>
  );
  const className = 'flex min-h-16 w-full items-center gap-3.5 border-b py-3';
  if (to) {
    return (
      <Link to={to} className={className}>
        {body}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={className}>
        {body}
      </button>
    );
  }
  return <div className={className}>{body}</div>;
}
