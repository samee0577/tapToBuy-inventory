import { deriveStockStatus, type VariantDto } from '@inventory/shared';

const LETTER_SIZES = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', '4XL', 'FREE'];

/** Sizes in the order a shop reads them: S M L XL, then 28 30 32, then anything else. */
export function sortSizes(sizes: Iterable<string>): string[] {
  const rank = (size: string): [number, number, string] => {
    const letter = LETTER_SIZES.indexOf(size.toUpperCase());
    if (letter >= 0) return [0, letter, size];
    const number = Number.parseFloat(size);
    if (Number.isFinite(number)) return [1, number, size];
    return [2, 0, size];
  };

  return [...new Set(sizes)].sort((a, b) => {
    const [ga, na, sa] = rank(a);
    const [gb, nb, sb] = rank(b);
    return ga - gb || na - nb || sa.localeCompare(sb);
  });
}

export interface VariantGrid<V extends { size: string; color: string }> {
  sizes: string[];
  colors: string[];
  cell: (color: string, size: string) => V | undefined;
}

/** Arranges a product's sizes and colours as rows (colours) and columns (sizes). */
export function toGrid<V extends { size: string; color: string }>(
  variants: readonly V[],
): VariantGrid<V> {
  const byKey = new Map(variants.map((variant) => [`${variant.color}|${variant.size}`, variant]));
  const colors = [...new Set(variants.map((variant) => variant.color))];

  return {
    sizes: sortSizes(variants.map((variant) => variant.size)),
    colors,
    cell: (color, size) => byKey.get(`${color}|${size}`),
  };
}

export function activeVariants(variants: readonly VariantDto[]): VariantDto[] {
  return variants.filter((variant) => variant.isActive);
}

export function variantLabel(variant: { size: string; color: string }): string {
  return `${variant.size} / ${variant.color}`;
}

export type StockTone = 'ok' | 'low' | 'out';

export function stockTone(quantity: number): StockTone {
  const status = deriveStockStatus(quantity);
  if (status === 'OUT_OF_STOCK') return 'out';
  if (status === 'LOW_STOCK') return 'low';
  return 'ok';
}
