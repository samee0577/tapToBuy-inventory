import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2 } from 'lucide-react';

import { multiplyMoney, type ProductDetailDto, type StockBatchResultDto } from '@inventory/shared';

import {
  BigButton,
  BottomSheet,
  Card,
  DoneScreen,
  Empty,
  ErrorText,
  ListRow,
  Loading,
  PageTitle,
  ProductThumb,
  QtyStepper,
  Screen,
  SearchBox,
  TextInput,
} from '@/components/kit';
import { errorMessage, useListState, useProducts, useStockBatch } from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { useBasket, type BasketItem } from '@/hooks/use-basket';
import { useDebounced } from '@/hooks/use-debounced';
import { money, plural, timeOnly } from '@/lib/format';
import { activeVariants, stockTone } from '@/lib/variants';
import { PickSheet } from './pick-sheet';

function priceRange(product: ProductDetailDto): string {
  const prices = activeVariants(product.variants).map((variant) => Number(variant.sellingPrice));
  if (prices.length === 0) return '';
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  return low === high ? money(low.toFixed(2)) : `from ${money(low.toFixed(2))}`;
}

export function BasketBar() {
  const basket = useBasket();
  if (basket.count === 0) return null;
  return (
    <div className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-2xl lg:bottom-6 lg:left-63">
      <Link
        to="/sell/review"
        className="flex h-16 items-center rounded-2xl bg-primary px-5 text-[17px] font-semibold text-primary-foreground shadow-lg"
      >
        {plural(basket.count, 'item')} · {money(basket.total)}
        <span className="ml-auto rounded-xl bg-primary-foreground px-3.5 py-2 text-base text-primary">
          Review sale
        </span>
      </Link>
    </div>
  );
}

export function SellPage() {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search.trim(), 250);
  const list = useListState();
  const products = useProducts(
    {
      search: debounced || undefined,
      status: 'active',
      sortBy: 'updatedAt',
      sortOrder: 'desc',
      pageSize: 40,
    },
    list,
  );
  const [picking, setPicking] = useState<ProductDetailDto | null>(null);

  return (
    <Screen className="pb-28">
      <PageTitle title="Sell" sub={user?.name} />
      <SearchBox value={search} onChange={setSearch} placeholder="Search name or code" />

      {products.isPending ? (
        <Loading />
      ) : products.data && products.data.items.length > 0 ? (
        <>
          {!debounced ? (
            <h2 className="mt-1 text-sm font-semibold text-muted-foreground">Recently updated</h2>
          ) : null}
          {products.data.items.map((product) => {
            const sizes = activeVariants(product.variants);
            const left = sizes.reduce(
              (sum, variant) => sum + Math.max(variant.stockQuantity, 0),
              0,
            );
            return (
              <ListRow
                key={product.id}
                onClick={() => setPicking(product)}
                leading={<ProductThumb name={product.name} imageUrl={product.imageUrl} />}
                title={product.name}
                sub={`${product.productCode} · ${left > 0 ? `${left} in stock` : 'Sold out'}`}
                trailing={
                  <span className="tabular text-base font-semibold">{priceRange(product)}</span>
                }
              />
            );
          })}
        </>
      ) : (
        <Empty
          title={debounced ? `Nothing matches "${debounced}"` : 'No products yet'}
          sub={
            debounced
              ? 'Try the product code, or fewer letters.'
              : 'The owner adds products from the Products tab.'
          }
        />
      )}

      <PickSheet
        product={picking}
        onClose={() => setPicking(null)}
        onAdded={() => {
          // The basket bar at the bottom updates, which is confirmation enough.
          setPicking(null);
          setSearch('');
        }}
      />
      <BasketBar />
    </Screen>
  );
}

export function SaleReviewPage() {
  const basket = useBasket();
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const save = useStockBatch();
  const [note, setNote] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [done, setDone] = useState<{
    items: BasketItem[];
    total: string;
    result: StockBatchResultDto;
  } | null>(null);

  if (done) {
    const low = done.items.filter((item) => {
      const after =
        done.result.variants.find((variant) => variant.id === item.variantId)?.stockQuantity ?? 99;
      return stockTone(after) !== 'ok';
    });
    return (
      <DoneScreen
        title="Sale saved"
        sub={`${plural(
          done.items.reduce((sum, item) => sum + item.quantity, 0),
          'item',
        )} · ${money(done.total)} · ${timeOnly(new Date().toISOString())}`}
        actions={
          <>
            <BigButton onClick={() => navigate(isAdmin ? '/' : '/sell')}>Done</BigButton>
            <BigButton variant="outline" onClick={() => navigate('/sell')}>
              Start another sale
            </BigButton>
          </>
        }
      >
        <Card>
          {done.items.map((item) => (
            <div key={item.variantId} className="flex justify-between gap-3 py-1.5 text-base">
              <span className="min-w-0 truncate">
                {item.productName} · {item.size} {item.color}
                {item.quantity > 1 ? ` × ${item.quantity}` : ''}
              </span>
              <b className="tabular">{money(multiplyMoney(item.price, item.quantity))}</b>
            </div>
          ))}
        </Card>
        {low.length > 0 ? (
          <p className="mt-3 text-center text-[15px] text-muted-foreground">
            Running low:{' '}
            {low
              .map((item) => {
                const after =
                  done.result.variants.find((variant) => variant.id === item.variantId)
                    ?.stockQuantity ?? 0;
                return `${item.productName} ${item.size} ${item.color} (${after === 0 ? 'sold out' : `${after} left`})`;
              })
              .join(', ')}
          </p>
        ) : null}
      </DoneScreen>
    );
  }

  function confirm() {
    const items = basket.items;
    const total = basket.total;
    save.mutate(
      {
        type: 'SALE',
        items: items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
        ...(note.trim() ? { note: note.trim() } : {}),
      },
      {
        onSuccess: (result) => {
          setDone({ items, total, result });
          basket.clear();
          setNote('');
        },
      },
    );
  }

  return (
    <Screen>
      <PageTitle title="Review sale" back={{ to: '/sell', label: 'Back' }} />
      {basket.items.length === 0 ? (
        <Empty
          title="No items in this sale"
          action={<BigButton onClick={() => navigate('/sell')}>Add an item</BigButton>}
        />
      ) : (
        <>
          {basket.items.map((item) => (
            <div key={item.variantId} className="flex items-center gap-3 border-b py-3">
              <ProductThumb name={item.productName} imageUrl={item.imageUrl} size={44} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{item.productName}</div>
                <div className="text-sm text-muted-foreground">
                  {item.size} / {item.color} · {money(item.price)}
                </div>
              </div>
              <QtyStepper
                size="sm"
                value={item.quantity}
                max={item.available}
                onChange={(value) => basket.setQuantity(item.variantId, value)}
              />
              <button
                type="button"
                aria-label={`Remove ${item.productName}`}
                onClick={() => basket.remove(item.variantId)}
                className="-mr-2 p-2 text-muted-foreground"
              >
                <Trash2 className="size-5" />
              </button>
            </div>
          ))}
          <div className="flex justify-between py-5 text-xl font-extrabold">
            <span>Total</span>
            <span className="tabular">{money(basket.total)}</span>
          </div>
          <TextInput
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={280}
            placeholder="Note (optional), e.g. paid by UPI"
            aria-label="Note"
          />
          <ErrorText>{save.isError ? errorMessage(save.error) : null}</ErrorText>
          <div className="mt-5 space-y-2.5">
            <BigButton busy={save.isPending} onClick={confirm}>
              Confirm sale · {money(basket.total)}
            </BigButton>
            <BigButton variant="outline" onClick={() => navigate('/sell')}>
              Add another item
            </BigButton>
            <BigButton
              variant="danger"
              disabled={save.isPending}
              onClick={() => setCancelling(true)}
            >
              Cancel sale
            </BigButton>
          </div>
          <BottomSheet
            open={cancelling}
            onOpenChange={setCancelling}
            title="Cancel this sale?"
            description={`${basket.count === 1 ? 'The item' : `All ${plural(basket.count, 'item')}`} will be removed. Nothing is saved and stock does not change.`}
          >
            <div className="mt-5 space-y-2.5">
              <BigButton
                variant="danger"
                onClick={() => {
                  basket.clear();
                  setNote('');
                  setCancelling(false);
                  navigate('/sell');
                }}
              >
                Yes, cancel sale
              </BigButton>
              <BigButton variant="outline" onClick={() => setCancelling(false)}>
                Keep this sale
              </BigButton>
            </div>
          </BottomSheet>
        </>
      )}
    </Screen>
  );
}
