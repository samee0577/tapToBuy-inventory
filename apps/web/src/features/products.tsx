import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ChevronRight,
  History,
  PackagePlus,
  Pencil,
  Plus,
  RotateCcw,
  Scale,
  Tag,
} from 'lucide-react';

import {
  hasVariantFinancials,
  multiplyMoney,
  addMoney,
  type ProductDetailDto,
} from '@inventory/shared';

import {
  BigButton,
  BigLink,
  BottomSheet,
  Card,
  Chip,
  ChipRow,
  Empty,
  ErrorText,
  FieldLabel,
  ListRow,
  Loading,
  Option,
  PageTitle,
  ProductThumb,
  QtyStepper,
  Screen,
  SearchBox,
  Stat,
  StockGrid,
  TextInput,
} from '@/components/kit';
import { toast } from '@/components/ui/toast';
import {
  errorMessage,
  useAddVariant,
  useCategoryOptions,
  useDashboard,
  useInventory,
  useListState,
  useProduct,
  useProducts,
  useStockOperations,
} from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { useDebounced } from '@/hooks/use-debounced';
import { money, plural } from '@/lib/format';
import { activeVariants, sortSizes } from '@/lib/variants';
import { BasketBar } from './sell';
import { PickSheet } from './pick-sheet';

type Filter = 'all' | 'low' | 'out' | 'hidden' | `cat:${string}`;

function Pager({
  page,
  totalPages,
  onPage,
}: {
  page: number;
  totalPages: number;
  onPage: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-3">
      <BigButton
        variant="outline"
        className="h-12 w-auto px-5"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        Previous
      </BigButton>
      <span className="text-sm text-muted-foreground">
        Page {page} of {totalPages}
      </span>
      <BigButton
        variant="outline"
        className="h-12 w-auto px-5"
        disabled={page >= totalPages}
        onClick={() => onPage(page + 1)}
      >
        Next
      </BigButton>
    </div>
  );
}

export function ProductsPage() {
  const { isAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  const filter = (params.get('show') ?? 'all') as Filter;
  const [search, setSearch] = useState('');
  const debounced = useDebounced(search.trim(), 250);
  const list = useListState();
  const categories = useCategoryOptions();
  const counts = useDashboard('7d');

  const variantMode = filter === 'low' || filter === 'out';
  const categoryId = filter.startsWith('cat:') ? filter.slice(4) : undefined;

  const products = useProducts(
    {
      search: debounced || undefined,
      categoryId,
      status: filter === 'hidden' ? 'inactive' : 'active',
      sortBy: 'name',
      sortOrder: 'asc',
    },
    list,
  );
  const rows = useInventory(
    {
      search: debounced || undefined,
      stockStatus: filter === 'out' ? 'OUT_OF_STOCK' : 'LOW_STOCK',
      sortBy: 'stockQuantity',
      sortOrder: 'asc',
      pageSize: 100,
    },
    list,
  );

  function show(next: Filter) {
    list.setPage(1);
    setParams(next === 'all' ? {} : { show: next }, { replace: true });
  }

  const lowCount = counts.data?.counts.lowStockVariants;
  const outCount = counts.data?.counts.outOfStockVariants;

  return (
    <Screen>
      <PageTitle
        title="Products"
        action={
          isAdmin ? (
            <Link
              to="/products/new"
              className="flex h-11 items-center gap-1.5 rounded-xl bg-primary px-4 font-semibold text-primary-foreground"
            >
              <Plus className="size-5" /> New
            </Link>
          ) : undefined
        }
      />
      <SearchBox
        value={search}
        onChange={(value) => {
          setSearch(value);
          list.setPage(1);
        }}
        placeholder="Search name, code, size or colour"
      />
      <ChipRow>
        <Chip active={filter === 'all'} onClick={() => show('all')}>
          All
        </Chip>
        <Chip active={filter === 'low'} onClick={() => show('low')} count={lowCount}>
          Low stock
        </Chip>
        <Chip active={filter === 'out'} onClick={() => show('out')} count={outCount}>
          Sold out
        </Chip>
        {categories.data?.map((category) => (
          <Chip
            key={category.id}
            active={filter === `cat:${category.id}`}
            onClick={() => show(`cat:${category.id}`)}
          >
            {category.name}
          </Chip>
        ))}
        {isAdmin ? (
          <Chip active={filter === 'hidden'} onClick={() => show('hidden')}>
            Hidden
          </Chip>
        ) : null}
      </ChipRow>

      {variantMode ? (
        rows.isPending ? (
          <Loading />
        ) : rows.data && rows.data.items.length > 0 ? (
          <>
            <p className="text-sm font-semibold text-muted-foreground">
              {filter === 'low' ? 'Only the sizes that need restocking' : 'Sizes with none left'}
            </p>
            {rows.data.items.map((row) => (
              <ListRow
                key={row.variantId}
                to={`/products/${row.productId}`}
                leading={<ProductThumb name={row.productName} imageUrl={row.imageUrl} size={44} />}
                title={row.productName}
                sub={`${row.size} / ${row.color}`}
                trailing={
                  <span
                    className={
                      row.stockQuantity <= 0
                        ? 'font-bold text-stock-out-of-stock'
                        : 'font-bold text-stock-low-text'
                    }
                  >
                    {row.stockQuantity <= 0 ? 'Sold out' : `${row.stockQuantity} left`}
                  </span>
                }
              />
            ))}
          </>
        ) : (
          <Empty title={filter === 'low' ? 'Nothing is running low' : 'Nothing is sold out'} />
        )
      ) : products.isPending ? (
        <Loading />
      ) : products.data && products.data.items.length > 0 ? (
        <>
          <div className="space-y-3">
            {products.data.items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
          <Pager page={list.page} totalPages={products.data.totalPages} onPage={list.setPage} />
        </>
      ) : (
        <Empty
          title={
            debounced
              ? `Nothing matches "${debounced}"`
              : filter === 'hidden'
                ? 'No hidden products'
                : 'No products yet'
          }
          action={
            isAdmin && !debounced && filter === 'all' ? (
              <BigLink to="/products/new">Add your first product</BigLink>
            ) : undefined
          }
        />
      )}
      <BasketBar />
    </Screen>
  );
}

function ProductCard({ product }: { product: ProductDetailDto }) {
  const variants = activeVariants(product.variants);
  const prices = variants.map((variant) => Number(variant.sellingPrice));
  const price = prices.length ? money(Math.min(...prices).toFixed(2)) : '';
  return (
    <Link to={`/products/${product.id}`} className="block rounded-[22px] bg-card p-3.5 shadow-soft">
      <div className="flex items-center gap-3">
        <ProductThumb name={product.name} imageUrl={product.imageUrl} size={44} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{product.name}</div>
          <div className="text-sm text-muted-foreground">
            {product.productCode} · {price}
          </div>
        </div>
        <ChevronRight className="size-5 text-muted-foreground" />
      </div>
      {variants.length > 0 ? (
        <div className="mt-2">
          <StockGrid variants={variants} />
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">No sizes yet</p>
      )}
    </Link>
  );
}

export function ProductPage() {
  const { id } = useParams();
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const product = useProduct(id);
  const [searchParams] = useSearchParams();
  // Activity links here with ?return=<variantId> for "customer returned something".
  const returnVariant = searchParams.get('return');
  const [selling, setSelling] = useState(false);
  const [more, setMore] = useState(false);
  const [returning, setReturning] = useState(returnVariant !== null);
  const [adding, setAdding] = useState(false);

  if (product.isPending) return <Loading />;
  if (!product.data) {
    return (
      <Screen>
        <Empty
          title="Product not found"
          action={<BigButton onClick={() => navigate('/products')}>Back to products</BigButton>}
        />
      </Screen>
    );
  }

  const data = product.data;
  const variants = activeVariants(data.variants);
  const first = variants[0];
  const owner = first && hasVariantFinancials(first) ? first : null;
  const stockValue = variants.reduce(
    (sum, variant) =>
      hasVariantFinancials(variant)
        ? addMoney(sum, multiplyMoney(variant.buyingPrice, Math.max(variant.stockQuantity, 0)))
        : sum,
    '0.00',
  );
  const samePrice = variants.every((variant) => variant.sellingPrice === first?.sellingPrice);

  return (
    <Screen className="pb-40">
      <PageTitle title="" back={{ to: '/products', label: 'Products' }} />
      {data.imageUrl ? (
        <img
          src={data.imageUrl}
          alt=""
          className="mb-4 h-52 w-full rounded-2xl border object-cover"
        />
      ) : null}
      <h1 className="text-[26px] leading-tight font-extrabold tracking-tight">{data.name}</h1>
      <p className="text-[15px] text-muted-foreground">
        {data.productCode} · {data.categoryName}
        {first && samePrice ? ` · ${money(first.sellingPrice)}` : ''} · {data.totalStock} in stock
      </p>
      {!data.isActive ? (
        <p className="mt-2 rounded-xl bg-muted px-3 py-2 text-sm">
          Hidden from shop lists. Turn it back on in Edit product.
        </p>
      ) : null}

      {isAdmin && owner ? (
        <Card className="mt-4 grid grid-cols-2 gap-3">
          <Stat label="You sell at" value={samePrice ? money(owner.sellingPrice) : 'Varies'} />
          <Stat
            label="Profit each"
            value={samePrice ? money(owner.unitProfit) : 'Varies'}
            tone="good"
          />
          <Stat label="Stock value at cost" value={money(stockValue)} />
          <Stat label="Sizes and colours" value={variants.length} />
        </Card>
      ) : null}

      <div className="mt-4">
        {variants.length > 0 ? (
          <>
            <div className="mb-1 flex gap-3.5 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <i className="size-3 rounded bg-stock-low-stock/25" /> Low
              </span>
              <span className="flex items-center gap-1.5">
                <i className="size-3 rounded bg-stock-out-of-stock/20" /> Sold out
              </span>
              <span className="flex items-center gap-1.5">
                <i className="size-3 rounded bg-muted" /> – not made
              </span>
            </div>
            <StockGrid variants={variants} large />
          </>
        ) : (
          <Empty
            title="No sizes or colours yet"
            sub={isAdmin ? 'Add one from More.' : 'Ask the owner to add them.'}
          />
        )}
      </div>
      {data.description ? (
        <p className="mt-4 text-[15px] text-muted-foreground">{data.description}</p>
      ) : null}

      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-t bg-background px-4 py-3 lg:bottom-0 lg:left-60">
        <div className="mx-auto flex max-w-2xl gap-2.5">
          <BigButton
            className="flex-[1.4]"
            disabled={!data.isActive || data.totalStock <= 0}
            onClick={() => setSelling(true)}
          >
            Sell
          </BigButton>
          <BigButton
            variant="outline"
            className="flex-1"
            onClick={() => navigate(`/products/${data.id}/receive`)}
          >
            Receive
          </BigButton>
          <BigButton variant="outline" className="flex-1" onClick={() => setMore(true)}>
            More
          </BigButton>
        </div>
      </div>

      <PickSheet
        product={selling ? data : null}
        onClose={() => setSelling(false)}
        onAdded={(label) => {
          setSelling(false);
          toast.add({ title: `Added ${label}`, type: 'success', timeout: 2500 });
          navigate('/sell');
        }}
      />

      <BottomSheet open={more} onOpenChange={setMore} title="More for this product">
        <div className="mt-2">
          <MoreItem
            icon={RotateCcw}
            title="Customer return"
            sub="Put items back in stock and refund"
            onClick={() => {
              setMore(false);
              setReturning(true);
            }}
          />
          {isAdmin ? (
            <MoreItem
              icon={Scale}
              title="Count stock"
              sub="Enter what is really on the shelf"
              onClick={() => navigate(`/products/${data.id}/count`)}
            />
          ) : null}
          <MoreItem
            icon={History}
            title="History"
            sub="Every sale and delivery of this item"
            onClick={() => navigate(`/activity?product=${data.id}`)}
          />
          {isAdmin ? (
            <>
              <MoreItem
                icon={Tag}
                title="Edit prices"
                sub="What you pay and what you sell at"
                onClick={() => navigate(`/products/${data.id}/prices`)}
              />
              <MoreItem
                icon={PackagePlus}
                title="Add a size or colour"
                sub="For example XL, or a new colour"
                onClick={() => {
                  setMore(false);
                  setAdding(true);
                }}
              />
              <MoreItem
                icon={Pencil}
                title="Edit product details"
                sub="Name, photo, category, show or hide"
                onClick={() => navigate(`/products/${data.id}/edit`)}
              />
            </>
          ) : null}
        </div>
      </BottomSheet>

      <ReturnSheet
        product={returning ? data : null}
        preset={returnVariant}
        onClose={() => setReturning(false)}
      />
      {isAdmin ? (
        <AddVariantSheet product={adding ? data : null} onClose={() => setAdding(false)} />
      ) : null}
      <BasketBar />
    </Screen>
  );
}

function MoreItem({
  icon: Icon,
  title,
  sub,
  onClick,
}: {
  icon: typeof History;
  title: string;
  sub: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-16 w-full items-center gap-3.5 border-b py-2.5 text-left"
    >
      <span className="flex size-10 items-center justify-center rounded-xl bg-muted">
        <Icon className="size-5" />
      </span>
      <span>
        <span className="block text-[17px] font-semibold">{title}</span>
        <span className="block text-sm text-muted-foreground">{sub}</span>
      </span>
    </button>
  );
}

const RETURN_REASONS = ['Wrong size', "Didn't like it", 'Faulty', 'Other'];

function ReturnSheet({
  product,
  preset,
  onClose,
}: {
  product: ProductDetailDto | null;
  preset?: string | null;
  onClose: () => void;
}) {
  const operations = useStockOperations();
  const variants = activeVariants(product?.variants ?? []);
  const colors = [...new Set(variants.map((variant) => variant.color))];
  const presetVariant = variants.find((variant) => variant.id === preset);
  const [color, setColor] = useState<string | null>(presetVariant?.color ?? null);
  const [size, setSize] = useState<string | null>(presetVariant?.size ?? null);
  const [quantity, setQuantity] = useState(1);
  const [reason, setReason] = useState(RETURN_REASONS[0] as string);
  const [done, setDone] = useState<{ label: string; refund: string; left: number } | null>(null);

  const activeColor = color ?? (colors.length === 1 ? colors[0] : null) ?? null;
  const sizes = sortSizes(
    variants.filter((variant) => variant.color === activeColor).map((variant) => variant.size),
  );
  const chosen =
    variants.find((variant) => variant.color === activeColor && variant.size === size) ?? null;

  function close() {
    setColor(null);
    setSize(null);
    setQuantity(1);
    setDone(null);
    operations.returned.reset();
    onClose();
  }

  function save() {
    if (!chosen) return;
    operations.returned.mutate(
      { variantId: chosen.id, quantity, reason },
      {
        onSuccess: (result) =>
          setDone({
            label: `${chosen.size} / ${chosen.color}`,
            refund: multiplyMoney(chosen.sellingPrice, quantity),
            left: result.variant.stockQuantity,
          }),
      },
    );
  }

  return (
    <BottomSheet
      open={product !== null}
      onOpenChange={(open) => !open && close()}
      title={done ? 'Return saved' : 'Customer return'}
    >
      {done ? (
        <div className="pt-2">
          <p className="text-[17px]">
            Refund {money(done.refund)}. {done.label} now has {done.left}.
          </p>
          <BigButton className="mt-5" onClick={close}>
            Done
          </BigButton>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">Puts the item back in stock</p>
          <h3 className="mt-4 mb-2 text-sm font-semibold text-muted-foreground">Colour</h3>
          <div className="flex flex-wrap gap-2.5">
            {colors.map((value) => (
              <Option
                key={value}
                selected={activeColor === value}
                onClick={() => {
                  setColor(value);
                  setSize(null);
                }}
                label={value}
              />
            ))}
          </div>
          <h3 className="mt-4 mb-2 text-sm font-semibold text-muted-foreground">Size</h3>
          <div className="flex flex-wrap gap-2.5">
            {sizes.map((value) => (
              <Option
                key={value}
                selected={size === value}
                onClick={() => setSize(value)}
                label={value}
              />
            ))}
          </div>
          <h3 className="mt-4 mb-2 text-sm font-semibold text-muted-foreground">How many</h3>
          <QtyStepper value={quantity} onChange={setQuantity} />
          <h3 className="mt-4 mb-2 text-sm font-semibold text-muted-foreground">Reason</h3>
          <div className="flex flex-wrap gap-2">
            {RETURN_REASONS.map((value) => (
              <Option
                key={value}
                className="min-h-11 text-[15px]"
                selected={reason === value}
                onClick={() => setReason(value)}
                label={value}
              />
            ))}
          </div>
          <ErrorText>
            {operations.returned.isError ? errorMessage(operations.returned.error) : null}
          </ErrorText>
          <BigButton
            className="mt-5"
            disabled={!chosen}
            busy={operations.returned.isPending}
            onClick={save}
          >
            {chosen
              ? `Return ${plural(quantity, 'item')} · refund ${money(multiplyMoney(chosen.sellingPrice, quantity))}`
              : 'Pick a size'}
          </BigButton>
        </>
      )}
    </BottomSheet>
  );
}

function AddVariantSheet({
  product,
  onClose,
}: {
  product: ProductDetailDto | null;
  onClose: () => void;
}) {
  const add = useAddVariant();
  const first = product ? activeVariants(product.variants)[0] : undefined;
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [buying, setBuying] = useState('');
  const [selling, setSelling] = useState('');
  const [stock, setStock] = useState('');

  const pay = buying || (first && hasVariantFinancials(first) ? first.buyingPrice : '');
  const sell = selling || first?.sellingPrice || '';

  function close() {
    setSize('');
    setColor('');
    setBuying('');
    setSelling('');
    setStock('');
    add.reset();
    onClose();
  }

  return (
    <BottomSheet
      open={product !== null}
      onOpenChange={(open) => !open && close()}
      title="Add a size or colour"
    >
      <div className="grid grid-cols-2 gap-3">
        <div>
          <FieldLabel htmlFor="nv-size">Size</FieldLabel>
          <TextInput
            id="nv-size"
            value={size}
            onChange={(event) => setSize(event.target.value)}
            placeholder="XL"
          />
        </div>
        <div>
          <FieldLabel htmlFor="nv-color">Colour</FieldLabel>
          <TextInput
            id="nv-color"
            value={color}
            onChange={(event) => setColor(event.target.value)}
            placeholder="Navy"
          />
        </div>
        <div>
          <FieldLabel htmlFor="nv-buy">You pay (each)</FieldLabel>
          <TextInput
            id="nv-buy"
            inputMode="decimal"
            value={pay}
            onChange={(event) => setBuying(event.target.value)}
          />
        </div>
        <div>
          <FieldLabel htmlFor="nv-sell">You sell at</FieldLabel>
          <TextInput
            id="nv-sell"
            inputMode="decimal"
            value={sell}
            onChange={(event) => setSelling(event.target.value)}
          />
        </div>
      </div>
      <FieldLabel htmlFor="nv-stock">How many do you have now?</FieldLabel>
      <TextInput
        id="nv-stock"
        inputMode="numeric"
        value={stock}
        placeholder="0"
        onChange={(event) => setStock(event.target.value.replace(/\D/g, ''))}
      />
      <ErrorText>{add.isError ? errorMessage(add.error) : null}</ErrorText>
      <BigButton
        className="mt-5"
        busy={add.isPending}
        disabled={!size.trim() || !color.trim() || !pay || !sell}
        onClick={() =>
          product &&
          add.mutate(
            {
              productId: product.id,
              size: size.trim(),
              color: color.trim(),
              buyingPrice: pay,
              sellingPrice: sell,
              initialStock: Number(stock || 0),
            },
            {
              onSuccess: () => {
                toast.add({
                  title: `Added ${size.trim().toUpperCase()} / ${color.trim()}`,
                  type: 'success',
                  timeout: 2500,
                });
                close();
              },
            },
          )
        }
      >
        Add
      </BigButton>
    </BottomSheet>
  );
}
