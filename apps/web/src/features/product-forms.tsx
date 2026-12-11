import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ImagePlus } from 'lucide-react';

import { hasVariantFinancials, subtractMoney, type ProductImageInput } from '@inventory/shared';

import {
  BigButton,
  ErrorText,
  FieldLabel,
  Loading,
  NumberGrid,
  Option,
  PageTitle,
  ProductThumb,
  Screen,
  TextInput,
} from '@/components/kit';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/components/ui/toast';
import {
  errorMessage,
  useCategoryOptions,
  useCompleteUpload,
  useCreateProduct,
  useInventoryFacets,
  usePresignUpload,
  useProduct,
  useUpdateProduct,
  useUpdateVariant,
} from '@/hooks/use-api';
import { money, plural } from '@/lib/format';
import { activeVariants, sortSizes, toGrid, variantLabel } from '@/lib/variants';

/* -------------------------------------------------------------------------- */
/* Shared pieces                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Photo upload. The API signs the upload, the browser sends the file straight
 * to storage, and the API then checks what arrived before it is used.
 */
function PhotoPicker({
  name,
  image,
  onChange,
  large,
}: {
  name: string;
  image: ProductImageInput | null;
  onChange: (image: ProductImageInput | null) => void;
  large?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const presign = usePresignUpload();
  const complete = useCompleteUpload();
  const [error, setError] = useState<string | null>(null);
  const busy = presign.isPending || complete.isPending;

  async function upload(file: File) {
    setError(null);
    try {
      const ticket = await presign.mutateAsync({
        fileName: file.name,
        contentType: file.type,
        sizeBytes: file.size,
      });
      const body = new FormData();
      for (const [key, value] of Object.entries(ticket.fields)) body.append(key, value);
      body.append('file', file);
      const sent = await fetch(ticket.uploadUrl, { method: 'POST', body });
      if (!sent.ok) throw new Error('The photo did not upload. Please try again.');
      const verified = await complete.mutateAsync({
        publicId: ticket.publicId,
        uploadToken: ticket.uploadToken,
      });
      onChange({ imageKey: verified.imageKey, imageUrl: verified.imageUrl });
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept="image/jpeg,image/png,image/webp"
      className="sr-only"
      onChange={(event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (file) void upload(file);
      }}
    />
  );

  if (large && !image) {
    return (
      <div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="flex h-32 w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed font-semibold text-muted-foreground"
        >
          {busy ? <Spinner className="size-6" /> : <ImagePlus className="size-7" />}
          {busy ? 'Uploading…' : 'Add photo'}
        </button>
        {input}
        <ErrorText>{error}</ErrorText>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center gap-3.5">
        <ProductThumb name={name || 'New'} imageUrl={image?.imageUrl} size={72} />
        <BigButton
          variant="outline"
          className="flex-1"
          busy={busy}
          onClick={() => inputRef.current?.click()}
        >
          {image ? 'Change photo' : 'Add photo'}
        </BigButton>
        {image ? (
          <button
            type="button"
            className="px-2 text-sm text-muted-foreground underline"
            onClick={() => onChange(null)}
          >
            Remove
          </button>
        ) : null}
      </div>
      {input}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

function CategorySelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const categories = useCategoryOptions();
  return (
    <select
      id="category"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="h-13 w-full appearance-none rounded-2xl border-[1.5px] border-border bg-background bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2220%22 height=%2220%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%23777%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[right_1rem_center] bg-no-repeat px-4 text-[17px] outline-none focus:border-primary"
    >
      <option value="" disabled>
        Choose a category
      </option>
      {categories.data?.map((category) => (
        <option key={category.id} value={category.id}>
          {category.name}
        </option>
      ))}
    </select>
  );
}

const cleanMoney = (value: string) => value.replace(/[^\d.]/g, '');
const isPrice = (value: string) => /^\d{1,8}(\.\d{1,2})?$/.test(value);

function StepBar({ step }: { step: number }) {
  return (
    <div className="mb-4 flex gap-1.5" aria-label={`Step ${step} of 3`}>
      {[1, 2, 3].map((index) => (
        <div
          key={index}
          className={`h-1.5 flex-1 rounded-full ${index <= step ? 'bg-primary' : 'bg-border'}`}
        />
      ))}
    </div>
  );
}

function ChipPicker({
  options,
  selected,
  onToggle,
  addLabel,
  onAdd,
}: {
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
  addLabel: string;
  onAdd: (value: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  return (
    <div className="flex flex-wrap gap-2.5">
      {options.map((option) => (
        <Option
          key={option}
          selected={selected.includes(option)}
          onClick={() => onToggle(option)}
          label={option}
        />
      ))}
      {adding ? (
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (draft.trim()) onAdd(draft.trim());
            setDraft('');
            setAdding(false);
          }}
        >
          <TextInput
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            className="h-14 w-32"
          />
          <BigButton type="submit" className="w-auto px-4">
            Add
          </BigButton>
        </form>
      ) : (
        <Option selected={false} onClick={() => setAdding(true)} label={addLabel} />
      )}
    </div>
  );
}

const STANDARD_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const titleCase = (value: string) =>
  value
    .toLowerCase()
    .replace(
      /(^|[\s/-])([a-z])/g,
      (_m, edge: string, letter: string) => edge + letter.toUpperCase(),
    );

/* -------------------------------------------------------------------------- */
/* New product: three short steps                                              */
/* -------------------------------------------------------------------------- */

export function NewProductPage() {
  const navigate = useNavigate();
  const create = useCreateProduct();
  const facets = useInventoryFacets();
  const [step, setStep] = useState(1);
  const [image, setImage] = useState<ProductImageInput | null>(null);
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [buying, setBuying] = useState('');
  const [selling, setSelling] = useState('');
  const [sizes, setSizes] = useState<string[]>([]);
  const [colors, setColors] = useState<string[]>([]);
  const [extraSizes, setExtraSizes] = useState<string[]>([]);
  const [extraColors, setExtraColors] = useState<string[]>([]);
  const [stock, setStock] = useState<Record<string, string>>({});

  const sizeOptions = sortSizes([...STANDARD_SIZES, ...(facets.data?.sizes ?? []), ...extraSizes]);
  const colorOptions = [
    ...new Set([...(facets.data?.colors ?? []).map(titleCase), ...extraColors]),
  ];
  const orderedSizes = sortSizes(sizes);
  const combos = colors.flatMap((color) =>
    orderedSizes.map((size) => ({ id: `${color}|${size}`, color, size, stockQuantity: 0 })),
  );
  const opening = combos.reduce((sum, combo) => sum + Number(stock[combo.id] || 0), 0);
  const pricesOk = isPrice(buying) && isPrice(selling);
  const toggle = (list: string[], value: string) =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

  const back = step === 1 ? { to: '/products', label: 'Products' } : { to: '#', label: 'Back' };

  function save() {
    create.mutate(
      {
        name: name.trim(),
        categoryId,
        isActive: true,
        ...(image ?? {}),
        variants: combos.map((combo) => ({
          size: combo.size,
          color: combo.color,
          buyingPrice: buying,
          sellingPrice: selling,
          initialStock: Number(stock[combo.id] || 0),
        })),
      },
      {
        onSuccess: (product) => {
          toast.add({
            title: `${product.name} saved as ${product.productCode}`,
            type: 'success',
            timeout: 3000,
          });
          navigate(`/products/${product.id}`, { replace: true });
        },
      },
    );
  }

  return (
    <Screen>
      <div
        onClickCapture={(event) => {
          // "Back" inside the steps goes to the previous step, not away from the form.
          if (step > 1 && (event.target as HTMLElement).closest('a[href="#"]')) {
            event.preventDefault();
            setStep(step - 1);
          }
        }}
      >
        <PageTitle
          title={step === 1 ? 'New product' : step === 2 ? 'Sizes and colours' : 'Opening stock'}
          back={back}
          sub={step === 3 ? 'How many of each do you have now?' : undefined}
        />
      </div>
      <StepBar step={step} />

      {step === 1 ? (
        <>
          <PhotoPicker name={name} image={image} onChange={setImage} large />
          <FieldLabel htmlFor="name">Name</FieldLabel>
          <TextInput
            id="name"
            value={name}
            maxLength={120}
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Classic Crew Tee"
          />
          <FieldLabel htmlFor="category">Category</FieldLabel>
          <CategorySelect value={categoryId} onChange={setCategoryId} />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="buy">You pay (each)</FieldLabel>
              <TextInput
                id="buy"
                inputMode="decimal"
                placeholder="₹"
                value={buying}
                onChange={(event) => setBuying(cleanMoney(event.target.value))}
              />
            </div>
            <div>
              <FieldLabel htmlFor="sell">You sell at</FieldLabel>
              <TextInput
                id="sell"
                inputMode="decimal"
                placeholder="₹"
                value={selling}
                onChange={(event) => setSelling(cleanMoney(event.target.value))}
              />
            </div>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            {pricesOk ? `Profit ${money(subtractMoney(selling, buying))} per item. ` : ''}A product
            code is made for you.
          </p>
          <BigButton
            className="mt-5"
            disabled={name.trim().length < 2 || !categoryId || !pricesOk}
            onClick={() => setStep(2)}
          >
            Next: sizes and colours
          </BigButton>
        </>
      ) : null}

      {step === 2 ? (
        <>
          <h3 className="mb-2 text-sm font-semibold text-muted-foreground">Sizes you stock</h3>
          <ChipPicker
            options={sizeOptions}
            selected={sizes}
            onToggle={(value) => setSizes(toggle(sizes, value))}
            addLabel="+ Other"
            onAdd={(value) => {
              const size = value.toUpperCase();
              setExtraSizes((current) => [...current, size]);
              setSizes((current) => (current.includes(size) ? current : [...current, size]));
            }}
          />
          <h3 className="mt-5 mb-2 text-sm font-semibold text-muted-foreground">Colours</h3>
          <ChipPicker
            options={colorOptions}
            selected={colors}
            onToggle={(value) => setColors(toggle(colors, value))}
            addLabel="+ New colour"
            onAdd={(value) => {
              const color = titleCase(value);
              setExtraColors((current) => [...current, color]);
              setColors((current) => (current.includes(color) ? current : [...current, color]));
            }}
          />
          {combos.length > 0 ? (
            <div className="mt-5 rounded-[22px] bg-card p-4 shadow-soft">
              <b>{plural(combos.length, 'combination')}</b>
              <div className="text-sm text-muted-foreground">
                {plural(sizes.length, 'size')} × {plural(colors.length, 'colour')}, all at{' '}
                {money(selling)}
              </div>
            </div>
          ) : null}
          <BigButton
            className="mt-5"
            disabled={combos.length === 0 || combos.length > 60}
            onClick={() => setStep(3)}
          >
            {combos.length > 60 ? 'At most 60 combinations' : 'Next: opening stock'}
          </BigButton>
        </>
      ) : null}

      {step === 3 ? (
        <>
          <NumberGrid
            variants={combos}
            values={stock}
            onChange={(id, value) => setStock((current) => ({ ...current, [id]: value }))}
            hint={() => ''}
          />
          <p className="mt-2 text-sm text-muted-foreground">
            Empty means 0. You can receive more later, and set a different price for some sizes in
            Edit prices.
          </p>
          <ErrorText>{create.isError ? errorMessage(create.error) : null}</ErrorText>
          <BigButton className="mt-5" busy={create.isPending} onClick={save}>
            Save product · {plural(opening, 'item')}
          </BigButton>
        </>
      ) : null}
    </Screen>
  );
}

/* -------------------------------------------------------------------------- */
/* Edit product details                                                        */
/* -------------------------------------------------------------------------- */

export function EditProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const product = useProduct(id);
  const update = useUpdateProduct();
  const [form, setForm] = useState<{
    name: string;
    categoryId: string;
    productCode: string;
    description: string;
    isActive: boolean;
    image: ProductImageInput | null;
  } | null>(null);

  useEffect(() => {
    if (product.data && form === null) {
      const data = product.data;
      setForm({
        name: data.name,
        categoryId: data.categoryId,
        productCode: data.productCode,
        description: data.description ?? '',
        isActive: data.isActive,
        image:
          data.imageKey && data.imageUrl
            ? { imageKey: data.imageKey, imageUrl: data.imageUrl }
            : null,
      });
    }
  }, [product.data, form]);

  if (!product.data || !form) return <Loading />;
  const data = product.data;
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch });

  return (
    <Screen>
      <PageTitle title="Edit product" back={{ to: `/products/${data.id}`, label: data.name }} />
      <PhotoPicker name={form.name} image={form.image} onChange={(image) => set({ image })} />
      <FieldLabel htmlFor="name">Name</FieldLabel>
      <TextInput
        id="name"
        value={form.name}
        maxLength={120}
        onChange={(event) => set({ name: event.target.value })}
      />
      <FieldLabel htmlFor="category">Category</FieldLabel>
      <CategorySelect value={form.categoryId} onChange={(categoryId) => set({ categoryId })} />
      <FieldLabel htmlFor="code">Code</FieldLabel>
      <TextInput
        id="code"
        value={form.productCode}
        maxLength={40}
        onChange={(event) => set({ productCode: event.target.value.toUpperCase() })}
      />
      <FieldLabel htmlFor="description">Description (optional)</FieldLabel>
      <TextInput
        id="description"
        value={form.description}
        maxLength={500}
        placeholder="e.g. 100% cotton, regular fit"
        onChange={(event) => set({ description: event.target.value })}
      />
      <label className="mt-5 flex items-center gap-4">
        <span className="flex-1">
          <b className="block">Show in shop lists</b>
          <span className="text-sm text-muted-foreground">
            Turn off to hide a product you stopped selling. Its history is kept.
          </span>
        </span>
        <Switch checked={form.isActive} onCheckedChange={(isActive) => set({ isActive })} />
      </label>
      <ErrorText>{update.isError ? errorMessage(update.error) : null}</ErrorText>
      <BigButton
        className="mt-6"
        busy={update.isPending}
        disabled={form.name.trim().length < 2 || form.productCode.trim().length < 2}
        onClick={() =>
          update.mutate(
            {
              id: data.id,
              name: form.name.trim(),
              categoryId: form.categoryId,
              productCode: form.productCode.trim(),
              description: form.description.trim() || null,
              isActive: form.isActive,
              imageKey: form.image?.imageKey ?? null,
              imageUrl: form.image?.imageUrl ?? null,
            },
            {
              onSuccess: () => {
                toast.add({ title: 'Changes saved', type: 'success', timeout: 2500 });
                navigate(`/products/${data.id}`);
              },
            },
          )
        }
      >
        Save changes
      </BigButton>
    </Screen>
  );
}

/* -------------------------------------------------------------------------- */
/* Edit prices (owner)                                                         */
/* -------------------------------------------------------------------------- */

export function PricesPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const product = useProduct(id);
  const updateVariant = useUpdateVariant();
  const [prices, setPrices] = useState<Record<string, { buy: string; sell: string }> | null>(null);
  const [same, setSame] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (product.data && prices === null) {
      const variants = activeVariants(product.data.variants);
      setPrices(
        Object.fromEntries(
          variants.map((variant) => [
            variant.id,
            {
              buy: hasVariantFinancials(variant) ? variant.buyingPrice : '',
              sell: variant.sellingPrice,
            },
          ]),
        ),
      );
      setSame(variants.every((variant) => variant.sellingPrice === variants[0]?.sellingPrice));
    }
  }, [product.data, prices]);

  if (!product.data || !prices) return <Loading />;
  const data = product.data;
  const variants = activeVariants(data.variants);
  const grid = toGrid(variants);
  const ordered = grid.colors.flatMap((color) =>
    grid.sizes.map((size) => grid.cell(color, size)).filter((v) => v !== undefined),
  );
  const first = ordered[0];

  function setPrice(variantId: string, field: 'buy' | 'sell', value: string) {
    const clean = cleanMoney(value);
    setPrices((current) => {
      if (!current) return current;
      if (same) {
        return Object.fromEntries(
          Object.entries(current).map(([key, entry]) => [key, { ...entry, [field]: clean }]),
        );
      }
      const entry = current[variantId] ?? { buy: '', sell: '' };
      return { ...current, [variantId]: { ...entry, [field]: clean } };
    });
  }

  const changed = variants.filter((variant) => {
    const entry = prices[variant.id];
    return (
      entry &&
      (entry.sell !== variant.sellingPrice ||
        (hasVariantFinancials(variant) && entry.buy !== variant.buyingPrice))
    );
  });
  const valid = Object.values(prices).every((entry) => isPrice(entry.buy) && isPrice(entry.sell));

  async function save() {
    setSaving(true);
    setError(null);
    try {
      for (const variant of changed) {
        const entry = prices?.[variant.id];
        if (!entry) continue;
        await updateVariant.mutateAsync({
          id: variant.id,
          buyingPrice: entry.buy,
          sellingPrice: entry.sell,
        });
      }
      toast.add({ title: 'Prices saved', type: 'success', timeout: 2500 });
      navigate(`/products/${data.id}`);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  const rows: ReactNode[] = (same && first ? [first] : ordered).map((variant) => {
    const entry = prices[variant.id] ?? { buy: '', sell: '' };
    const profit =
      isPrice(entry.buy) && isPrice(entry.sell) ? subtractMoney(entry.sell, entry.buy) : null;
    return (
      <div
        key={variant.id}
        className="grid grid-cols-[4.5rem_1fr_1fr_4rem] items-center gap-2 py-1.5"
      >
        <span className="text-sm font-semibold">{same ? 'All' : variantLabel(variant)}</span>
        <TextInput
          aria-label={`You pay, ${variantLabel(variant)}`}
          inputMode="decimal"
          className="h-12 px-3"
          value={entry.buy}
          onChange={(event) => setPrice(variant.id, 'buy', event.target.value)}
        />
        <TextInput
          aria-label={`You sell at, ${variantLabel(variant)}`}
          inputMode="decimal"
          className="h-12 px-3"
          value={entry.sell}
          onChange={(event) => setPrice(variant.id, 'sell', event.target.value)}
        />
        <span
          className={`tabular text-right font-bold ${profit && Number(profit) < 0 ? 'text-profit-negative' : 'text-profit-positive'}`}
        >
          {profit ? money(profit) : '–'}
        </span>
      </div>
    );
  });

  return (
    <Screen>
      <PageTitle
        title="Prices"
        back={{ to: `/products/${data.id}`, label: data.name }}
        sub="Owner only"
      />
      <div className="grid grid-cols-[4.5rem_1fr_1fr_4rem] gap-2 text-xs font-semibold text-muted-foreground">
        <span>Size</span>
        <span>You pay</span>
        <span>You sell at</span>
        <span className="text-right">Profit</span>
      </div>
      {rows}
      <label className="mt-4 flex items-center gap-4">
        <span className="flex-1 font-semibold">Same price for all sizes</span>
        <Switch
          checked={same}
          onCheckedChange={(checked) => {
            setSame(checked);
            if (checked && first) {
              const entry = prices[first.id];
              if (entry)
                setPrices(
                  Object.fromEntries(Object.keys(prices).map((key) => [key, { ...entry }])),
                );
            }
          }}
        />
      </label>
      <p className="mt-2 text-sm text-muted-foreground">
        Sales already made keep the price they were sold at.
      </p>
      <ErrorText>{error}</ErrorText>
      <BigButton
        className="mt-5"
        busy={saving}
        disabled={!valid || changed.length === 0}
        onClick={() => void save()}
      >
        {changed.length > 0
          ? `Save prices · ${plural(changed.length, 'size')} changed`
          : 'Save prices'}
      </BigButton>
    </Screen>
  );
}
