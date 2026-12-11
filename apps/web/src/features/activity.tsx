import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PackagePlus, RotateCcw, Scale, ShoppingBag } from 'lucide-react';

import {
  addMoney,
  hasMovementFinancials,
  multiplyMoney,
  type InventoryMovementType,
  type MovementDto,
} from '@inventory/shared';

import {
  BigButton,
  BottomSheet,
  Chip,
  ChipRow,
  Empty,
  ErrorText,
  Loading,
  PageTitle,
  ProductThumb,
  Screen,
} from '@/components/kit';
import { errorMessage, useListState, useMovements, useProduct } from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { dayLabel, daysAgoIso, money, plural, startOfToday, timeOnly } from '@/lib/format';
import { cn } from 'cn';

/*
 * Activity: everything that changed stock, newest first. Items saved together (one
 * multi-item sale, one delivery, one count) share a batch id and show as one row,
 * because that is how the person at the counter thinks of them.
 */

type When = 'today' | 'week' | 'all';
type Kind = 'all' | InventoryMovementType;

const KINDS: Array<{ value: Kind; label: string }> = [
  { value: 'all', label: 'Everything' },
  { value: 'SALE', label: 'Sales' },
  { value: 'STOCK_IN', label: 'Deliveries' },
  { value: 'RETURN', label: 'Returns' },
  { value: 'ADJUSTMENT', label: 'Counts' },
];

const KIND_TEXT: Record<InventoryMovementType, { one: string; icon: typeof ShoppingBag }> = {
  SALE: { one: 'Sale', icon: ShoppingBag },
  STOCK_IN: { one: 'Delivery', icon: PackagePlus },
  RETURN: { one: 'Customer return', icon: RotateCcw },
  ADJUSTMENT: { one: 'Stock count', icon: Scale },
};

interface Group {
  key: string;
  type: InventoryMovementType;
  items: MovementDto[];
  createdAt: string;
  by: string;
}

function groupMovements(movements: readonly MovementDto[]): Group[] {
  const groups: Group[] = [];
  const byBatch = new Map<string, Group>();
  for (const movement of movements) {
    const existing = movement.batchId ? byBatch.get(movement.batchId) : undefined;
    if (existing) {
      existing.items.push(movement);
      continue;
    }
    const group: Group = {
      key: movement.batchId ?? movement.id,
      type: movement.type,
      items: [movement],
      createdAt: movement.createdAt,
      by: movement.performedBy.name,
    };
    if (movement.batchId) byBatch.set(movement.batchId, group);
    groups.push(group);
  }
  return groups;
}

/** Money taken (sale) or refunded (return). Only the owner's view carries prices. */
function groupTotal(group: Group): string | null {
  let total = '0.00';
  for (const item of group.items) {
    if (!hasMovementFinancials(item) || item.sellingPriceSnapshot === null) return null;
    total = addMoney(total, multiplyMoney(item.sellingPriceSnapshot, item.quantity));
  }
  return total;
}

function groupProfit(group: Group): string | null {
  let total = '0.00';
  for (const item of group.items) {
    if (!hasMovementFinancials(item) || item.profit === null) return null;
    total = addMoney(total, item.profit);
  }
  return total;
}

function units(group: Group): number {
  return group.items.reduce((sum, item) => sum + item.quantity, 0);
}

function deltaText(item: MovementDto): string {
  if (item.type === 'ADJUSTMENT') return `${item.previousStock} → ${item.newStock}`;
  return `${item.stockDelta > 0 ? '+' : ''}${item.stockDelta}`;
}

export function ActivityPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const productId = params.get('product') ?? undefined;
  const [when, setWhen] = useState<When>(productId ? 'all' : 'today');
  const [mine, setMine] = useState(false);
  const [kind, setKind] = useState<Kind>('all');
  const [open, setOpen] = useState<Group | null>(null);
  const list = useListState();
  const product = useProduct(productId);

  const movements = useMovements(
    {
      pageSize: 100,
      productId,
      type: kind === 'all' ? undefined : kind,
      performedById: mine ? user?.id : undefined,
      from: when === 'today' ? startOfToday() : when === 'week' ? daysAgoIso(6) : undefined,
    },
    list,
  );

  const groups = useMemo(() => groupMovements(movements.data?.items ?? []), [movements.data]);

  // Day headings, in order.
  const days: Array<{ label: string; groups: Group[] }> = [];
  for (const group of groups) {
    const label = dayLabel(group.createdAt);
    const last = days[days.length - 1];
    if (last && last.label === label) last.groups.push(group);
    else days.push({ label, groups: [group] });
  }

  function choose(next: () => void) {
    next();
    list.setPage(1);
  }

  return (
    <Screen>
      <PageTitle
        title={productId ? 'History' : 'Activity'}
        sub={productId ? product.data?.name : undefined}
        back={productId ? { to: `/products/${productId}`, label: 'Product' } : undefined}
      />

      <ChipRow>
        <Chip active={when === 'today'} onClick={() => choose(() => setWhen('today'))}>
          Today
        </Chip>
        <Chip active={when === 'week'} onClick={() => choose(() => setWhen('week'))}>
          This week
        </Chip>
        <Chip active={when === 'all'} onClick={() => choose(() => setWhen('all'))}>
          All time
        </Chip>
        <Chip active={mine} onClick={() => choose(() => setMine(!mine))}>
          Only mine
        </Chip>
      </ChipRow>
      <ChipRow>
        {KINDS.map((option) => (
          <Chip
            key={option.value}
            active={kind === option.value}
            onClick={() => choose(() => setKind(option.value))}
          >
            {option.label}
          </Chip>
        ))}
      </ChipRow>
      {productId ? (
        <button
          type="button"
          className="mb-2 min-h-11 text-sm font-medium text-primary underline"
          onClick={() => setParams({}, { replace: true })}
        >
          Show all products
        </button>
      ) : null}

      {movements.isPending ? <Loading /> : null}
      <ErrorText>{movements.isError ? errorMessage(movements.error) : null}</ErrorText>
      {movements.data && groups.length === 0 ? (
        <Empty
          title="Nothing here yet"
          sub={
            when === 'today'
              ? 'Sales and deliveries from today will show here.'
              : 'Try a wider time range.'
          }
        />
      ) : null}

      {days.map((day) => (
        <section key={day.label} className="mb-2">
          <h2 className="mt-3 mb-1 text-sm font-semibold text-muted-foreground">{day.label}</h2>
          {day.groups.map((group) => (
            <GroupRow key={group.key} group={group} onOpen={() => setOpen(group)} />
          ))}
        </section>
      ))}

      {movements.data && movements.data.totalPages > 1 ? (
        <div className="mt-4 flex items-center justify-between gap-3">
          <BigButton
            variant="outline"
            className="w-auto flex-1"
            disabled={list.page <= 1}
            onClick={() => list.setPage(list.page - 1)}
          >
            Newer
          </BigButton>
          <span className="text-sm text-muted-foreground">
            {list.page} of {movements.data.totalPages}
          </span>
          <BigButton
            variant="outline"
            className="w-auto flex-1"
            disabled={list.page >= movements.data.totalPages}
            onClick={() => list.setPage(list.page + 1)}
          >
            Older
          </BigButton>
        </div>
      ) : null}

      <GroupSheet group={open} onClose={() => setOpen(null)} />
    </Screen>
  );
}

function GroupRow({ group, onOpen }: { group: Group; onOpen: () => void }) {
  const first = group.items[0] as MovementDto;
  const total = groupTotal(group);
  const kind = KIND_TEXT[group.type];
  const title =
    group.items.length === 1
      ? first.productName
      : `${kind.one} · ${plural(group.items.length, 'item')}`;
  const sub =
    group.items.length === 1
      ? `${kind.one} · ${first.size} / ${first.color} · ${group.by}`
      : group.by;

  let trailing: string;
  if (group.type === 'SALE') trailing = total ? money(total) : plural(units(group), 'item');
  else if (group.type === 'RETURN') trailing = total ? `−${money(total)}` : `+${units(group)}`;
  else if (group.type === 'STOCK_IN') trailing = `+${units(group)}`;
  else trailing = group.items.length === 1 ? deltaText(first) : 'Counted';

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex min-h-16 w-full items-center gap-3.5 border-b py-3 text-left"
    >
      {group.items.length === 1 ? (
        <ProductThumb name={first.productName} imageUrl={first.productImageUrl} />
      ) : (
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-muted">
          <kind.icon className="size-5" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[17px] font-semibold">{title}</span>
        <span className="block truncate text-sm text-muted-foreground">{sub}</span>
      </span>
      <span className="shrink-0 text-right">
        <span
          className={cn(
            'tabular block text-[17px] font-bold',
            group.type === 'RETURN' && total !== null && 'text-stock-out-of-stock',
          )}
        >
          {trailing}
        </span>
        <span className="block text-sm text-muted-foreground">{timeOnly(group.createdAt)}</span>
      </span>
    </button>
  );
}

function GroupSheet({ group, onClose }: { group: Group | null; onClose: () => void }) {
  const navigate = useNavigate();
  const [returning, setReturning] = useState(false);
  if (!group)
    return <BottomSheet open={false} onOpenChange={() => onClose()} title="" children={null} />;

  const total = groupTotal(group);
  const profit = group.type === 'SALE' ? groupProfit(group) : null;
  const kind = KIND_TEXT[group.type];
  const note = group.items.find((item) => item.note)?.note;
  const reason = group.items.find((item) => item.reason)?.reason;

  function close() {
    setReturning(false);
    onClose();
  }

  return (
    <BottomSheet
      open
      onOpenChange={(open) => !open && close()}
      title={kind.one}
      description={`${dayLabel(group.createdAt)}, ${timeOnly(group.createdAt)} · ${group.by}`}
    >
      <div className="mt-3">
        {group.items.map((item) => (
          <div key={item.id} className="flex items-center gap-3 border-b py-2.5">
            <ProductThumb name={item.productName} imageUrl={item.productImageUrl} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{item.productName}</div>
              <div className="text-sm text-muted-foreground">
                {item.size} / {item.color} ·{' '}
                {item.type === 'ADJUSTMENT'
                  ? `${item.previousStock} → ${item.newStock}`
                  : `× ${item.quantity}`}
              </div>
            </div>
            {hasMovementFinancials(item) &&
            item.sellingPriceSnapshot &&
            item.type !== 'ADJUSTMENT' &&
            item.type !== 'STOCK_IN' ? (
              <span className="tabular font-semibold">
                {money(multiplyMoney(item.sellingPriceSnapshot, item.quantity))}
              </span>
            ) : null}
            {returning && group.type === 'SALE' ? (
              <BigButton
                variant="outline"
                className="h-11 w-auto px-3 text-[15px]"
                onClick={() => navigate(`/products/${item.productId}?return=${item.variantId}`)}
              >
                Return
              </BigButton>
            ) : null}
          </div>
        ))}
      </div>

      {total && (group.type === 'SALE' || group.type === 'RETURN') ? (
        <div className="mt-3 flex justify-between text-[17px] font-bold">
          <span>{group.type === 'SALE' ? 'Total' : 'Refunded'}</span>
          <span className="tabular">{money(total)}</span>
        </div>
      ) : null}
      {profit && group.type === 'SALE' ? (
        <div className="mt-1 flex justify-between text-[15px] text-muted-foreground">
          <span>Your profit</span>
          <span className="tabular text-profit-positive">{money(profit)}</span>
        </div>
      ) : null}
      {reason ? <p className="mt-3 text-[15px] text-muted-foreground">Reason: {reason}</p> : null}
      {note ? <p className="mt-1 text-[15px] text-muted-foreground">Note: {note}</p> : null}

      {group.type === 'SALE' && !returning ? (
        <BigButton variant="outline" className="mt-5" onClick={() => setReturning(true)}>
          Customer returned something from this sale
        </BigButton>
      ) : null}
      {returning ? (
        <p className="mt-3 text-sm text-muted-foreground">
          Tap Return next to the item that came back.
        </p>
      ) : null}
      <BigButton className="mt-2.5" onClick={close}>
        Close
      </BigButton>
    </BottomSheet>
  );
}
