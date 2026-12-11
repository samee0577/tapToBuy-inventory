import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { type StockBatchResultDto } from '@inventory/shared';

import {
  BigButton,
  Card,
  DoneScreen,
  ErrorText,
  FieldLabel,
  Loading,
  Option,
  PageTitle,
  Screen,
  TextInput,
  NumberGrid,
} from '@/components/kit';
import { errorMessage, useProduct, useStockBatch } from '@/hooks/use-api';
import { plural } from '@/lib/format';
import { activeVariants, variantLabel } from '@/lib/variants';

function ResultLines({
  result,
  before,
  labels,
}: {
  result: StockBatchResultDto;
  before: Record<string, number>;
  labels: Record<string, string>;
}) {
  return (
    <div className="rounded-[22px] bg-card p-4 shadow-soft">
      {result.variants.map((variant) => (
        <div key={variant.id} className="flex justify-between py-1.5 text-base">
          <span>{labels[variant.id]}</span>
          <b className="tabular">
            {before[variant.id]} → {variant.stockQuantity}
          </b>
        </div>
      ))}
    </div>
  );
}

/** A delivery: one box per size and colour, one Save for everything that arrived. */
export function ReceivePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const product = useProduct(id);
  const save = useStockBatch();
  const [values, setValues] = useState<Record<string, string>>({});
  const [supplier, setSupplier] = useState('');
  const [done, setDone] = useState<{
    result: StockBatchResultDto;
    before: Record<string, number>;
  } | null>(null);

  if (product.isPending) return <Loading />;
  if (!product.data) return null;
  const data = product.data;
  const variants = activeVariants(data.variants);
  const labels = Object.fromEntries(variants.map((variant) => [variant.id, variantLabel(variant)]));
  const items = variants
    .map((variant) => ({ variantId: variant.id, quantity: Number(values[variant.id] || 0) }))
    .filter((item) => item.quantity > 0);
  const total = items.reduce((sum, item) => sum + item.quantity, 0);

  if (done) {
    return (
      <DoneScreen
        title="Stock received"
        sub={`${plural(
          done.result.movements.reduce((sum, movement) => sum + movement.quantity, 0),
          'item',
        )} · ${data.name}`}
        actions={<BigButton onClick={() => navigate(`/products/${data.id}`)}>Done</BigButton>}
      >
        <ResultLines result={done.result} before={done.before} labels={labels} />
      </DoneScreen>
    );
  }

  return (
    <Screen>
      <PageTitle
        title="Receive stock"
        back={{ to: `/products/${data.id}`, label: data.name }}
        sub="Type how many arrived in each box. Leave the others empty."
      />
      <NumberGrid
        variants={variants}
        values={values}
        onChange={(variantId, value) =>
          setValues((current) => ({ ...current, [variantId]: value }))
        }
        hint={(variant) => `has ${variant.stockQuantity}`}
      />
      <FieldLabel htmlFor="supplier">Supplier or bill no. (optional)</FieldLabel>
      <TextInput
        id="supplier"
        value={supplier}
        maxLength={200}
        onChange={(event) => setSupplier(event.target.value)}
      />
      <ErrorText>{save.isError ? errorMessage(save.error) : null}</ErrorText>
      <BigButton
        className="mt-5"
        disabled={total === 0}
        busy={save.isPending}
        onClick={() => {
          const before = Object.fromEntries(
            variants.map((variant) => [variant.id, variant.stockQuantity]),
          );
          save.mutate(
            {
              type: 'STOCK_IN',
              items,
              ...(supplier.trim().length >= 2 ? { reason: supplier.trim() } : {}),
            },
            { onSuccess: (result) => setDone({ result, before }) },
          );
        }}
      >
        {total > 0 ? `Save · ${plural(total, 'item')} received` : 'Enter how many arrived'}
      </BigButton>
    </Screen>
  );
}

const COUNT_REASONS = ['Damaged', 'Missing', 'Miscounted before', 'Found extra'];

/** A stock count (owner only): pre-filled with what the app thinks; only differences are saved. */
export function CountPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const product = useProduct(id);
  const save = useStockBatch();
  const [values, setValues] = useState<Record<string, string>>({});
  const [reason, setReason] = useState(COUNT_REASONS[0] as string);
  const [done, setDone] = useState<{
    result: StockBatchResultDto;
    before: Record<string, number>;
  } | null>(null);

  const variants = activeVariants(product.data?.variants ?? []);

  useEffect(() => {
    if (product.data) {
      setValues(
        Object.fromEntries(
          activeVariants(product.data.variants).map((variant) => [
            variant.id,
            String(variant.stockQuantity),
          ]),
        ),
      );
    }
  }, [product.data]);

  if (product.isPending) return <Loading />;
  if (!product.data) return null;
  const data = product.data;
  const labels = Object.fromEntries(variants.map((variant) => [variant.id, variantLabel(variant)]));
  const differences = variants
    .filter(
      (variant) =>
        values[variant.id] !== undefined &&
        values[variant.id] !== '' &&
        Number(values[variant.id]) !== variant.stockQuantity,
    )
    .map((variant) => ({ variant, counted: Number(values[variant.id]) }));

  if (done) {
    return (
      <DoneScreen
        title="Count saved"
        sub={`${plural(done.result.variants.length, 'size')} corrected · ${data.name}`}
        actions={<BigButton onClick={() => navigate(`/products/${data.id}`)}>Done</BigButton>}
      >
        <ResultLines result={done.result} before={done.before} labels={labels} />
      </DoneScreen>
    );
  }

  return (
    <Screen>
      <PageTitle
        title="Count stock"
        back={{ to: `/products/${data.id}`, label: data.name }}
        sub="Enter what is really on the shelf."
      />
      <NumberGrid
        variants={variants}
        values={values}
        onChange={(variantId, value) =>
          setValues((current) => ({ ...current, [variantId]: value }))
        }
        hint={(variant) => `app says ${variant.stockQuantity}`}
      />
      {differences.length > 0 ? (
        <>
          <Card className="mt-4 border-stock-low-stock/40 bg-stock-low-stock/8">
            <b>{plural(differences.length, 'difference')}</b>
            {differences.map(({ variant, counted }) => (
              <div key={variant.id} className="mt-1 text-sm text-muted-foreground">
                {variantLabel(variant)}: app says {variant.stockQuantity}, shelf has {counted} (
                {counted - variant.stockQuantity > 0 ? '+' : ''}
                {counted - variant.stockQuantity})
              </div>
            ))}
          </Card>
          <h3 className="mt-4 mb-2 text-sm font-semibold text-muted-foreground">
            Why is it different?
          </h3>
          <div className="flex flex-wrap gap-2">
            {COUNT_REASONS.map((value) => (
              <Option
                key={value}
                className="min-h-11 text-[15px]"
                selected={reason === value}
                onClick={() => setReason(value)}
                label={value}
              />
            ))}
          </div>
        </>
      ) : (
        <p className="mt-4 text-center text-muted-foreground">
          Everything matches. Change a box if the shelf is different.
        </p>
      )}
      <ErrorText>{save.isError ? errorMessage(save.error) : null}</ErrorText>
      <BigButton
        className="mt-5"
        disabled={differences.length === 0}
        busy={save.isPending}
        onClick={() => {
          const before = Object.fromEntries(
            variants.map((variant) => [variant.id, variant.stockQuantity]),
          );
          save.mutate(
            {
              type: 'ADJUSTMENT',
              reason,
              items: differences.map(({ variant, counted }) => ({
                variantId: variant.id,
                newStock: counted,
              })),
            },
            { onSuccess: (result) => setDone({ result, before }) },
          );
        }}
      >
        Save count
      </BigButton>
    </Screen>
  );
}
