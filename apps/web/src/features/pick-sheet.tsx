import { useEffect, useMemo, useState } from 'react';

import { multiplyMoney, type ProductBaseDto, type VariantDto } from '@inventory/shared';

import { BigButton, BottomSheet, Option, ProductThumb, QtyStepper } from '@/components/kit';
import { useBasket } from '@/hooks/use-basket';
import { money } from '@/lib/format';
import { activeVariants, sortSizes, stockTone } from '@/lib/variants';

type PickProduct = Pick<ProductBaseDto, 'id' | 'name' | 'productCode' | 'imageUrl'> & {
  variants: VariantDto[];
};

/**
 * Choosing what the customer is buying: colour, size and how many, with the
 * stock left on every option so staff never pick something that is not there.
 */
export function PickSheet({
  product,
  onClose,
  onAdded,
}: {
  product: PickProduct | null;
  onClose: () => void;
  onAdded: (label: string) => void;
}) {
  const basket = useBasket();
  const variants = useMemo(() => activeVariants(product?.variants ?? []), [product]);
  const colors = useMemo(() => [...new Set(variants.map((variant) => variant.color))], [variants]);

  const [color, setColor] = useState<string | null>(null);
  const [variantId, setVariantId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);

  // A fresh start for every product; a single colour or size is chosen for you.
  useEffect(() => {
    const firstColor = colors.length === 1 ? (colors[0] ?? null) : null;
    setColor(firstColor);
    const inColor = variants.filter(
      (variant) => variant.color === firstColor && variant.stockQuantity > 0,
    );
    setVariantId(inColor.length === 1 ? (inColor[0]?.id ?? null) : null);
    setQuantity(1);
  }, [product, colors, variants]);

  const sizes = sortSizes(
    variants.filter((variant) => variant.color === color).map((variant) => variant.size),
  );
  const chosen = variants.find((variant) => variant.id === variantId) ?? null;
  const inBasket = basket.items.find((item) => item.variantId === variantId)?.quantity ?? 0;
  const available = chosen ? chosen.stockQuantity - inBasket : 0;

  function add() {
    if (!product || !chosen) return;
    basket.add({
      variantId: chosen.id,
      productId: product.id,
      productName: product.name,
      imageUrl: product.imageUrl,
      size: chosen.size,
      color: chosen.color,
      price: chosen.sellingPrice,
      quantity,
      available: chosen.stockQuantity,
    });
    onAdded(`${product.name}, ${chosen.size} ${chosen.color}`);
  }

  return (
    <BottomSheet
      open={product !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={
        <span className="flex items-center gap-3.5">
          {product ? (
            <ProductThumb name={product.name} imageUrl={product.imageUrl} size={60} />
          ) : null}
          <span className="min-w-0">
            <span className="block truncate">{product?.name}</span>
            <span className="block text-sm font-normal text-muted-foreground">
              {product?.productCode}
              {chosen ? ` · ${money(chosen.sellingPrice)} each` : ''}
            </span>
          </span>
        </span>
      }
    >
      {colors.length === 0 ? (
        <p className="mt-6 text-muted-foreground">This product has no sizes to sell yet.</p>
      ) : (
        <>
          <h3 className="mt-5 mb-2 text-sm font-semibold text-muted-foreground">Colour</h3>
          <div className="flex flex-wrap gap-2.5">
            {colors.map((value) => {
              const left = variants
                .filter((variant) => variant.color === value)
                .reduce((sum, variant) => sum + Math.max(variant.stockQuantity, 0), 0);
              return (
                <Option
                  key={value}
                  selected={color === value}
                  disabled={left === 0}
                  onClick={() => {
                    setColor(value);
                    const inColor = variants.filter(
                      (variant) => variant.color === value && variant.stockQuantity > 0,
                    );
                    setVariantId(inColor.length === 1 ? (inColor[0]?.id ?? null) : null);
                    setQuantity(1);
                  }}
                  label={value}
                  hint={left === 0 ? 'Sold out' : `${left} left`}
                  hintTone={left === 0 ? 'out' : undefined}
                />
              );
            })}
          </div>

          {color ? (
            <>
              <h3 className="mt-5 mb-2 text-sm font-semibold text-muted-foreground">Size</h3>
              <div className="flex flex-wrap gap-2.5">
                {sizes.map((size) => {
                  const variant = variants.find(
                    (entry) => entry.color === color && entry.size === size,
                  );
                  if (!variant) return null;
                  const tone = stockTone(variant.stockQuantity);
                  return (
                    <Option
                      key={size}
                      selected={variantId === variant.id}
                      disabled={variant.stockQuantity <= 0}
                      onClick={() => {
                        setVariantId(variant.id);
                        setQuantity(1);
                      }}
                      label={size}
                      hint={variant.stockQuantity <= 0 ? 'Sold out' : variant.stockQuantity}
                      hintTone={tone === 'ok' ? undefined : tone}
                    />
                  );
                })}
              </div>
            </>
          ) : null}

          <h3 className="mt-5 mb-2 text-sm font-semibold text-muted-foreground">How many</h3>
          <QtyStepper value={quantity} onChange={setQuantity} max={Math.max(available, 1)} />
          {chosen && available <= 0 ? (
            <p className="mt-2 text-sm text-stock-out-of-stock">
              All of these are already in the sale.
            </p>
          ) : null}

          <BigButton className="mt-6" disabled={!chosen || available < quantity} onClick={add}>
            {chosen
              ? `Add to sale · ${money(multiplyMoney(chosen.sellingPrice, quantity))}`
              : 'Pick a size'}
          </BigButton>
        </>
      )}
    </BottomSheet>
  );
}
