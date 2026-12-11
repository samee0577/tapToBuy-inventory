import { UserRole } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { prisma } from '../../src/lib/prisma.js';
import { api, authCookie, createTestUser, type TestUser } from './helpers.js';

/**
 * Saving several stock changes together (POST /api/inventory/batch), the
 * product code made automatically when none is typed, and the "today" figures
 * on the owner's home screen. Fixtures follow inventory.test.ts: built with
 * Prisma, opening stock through the real stock-in endpoint.
 */

function unique(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8).toUpperCase()}`;
}

let admin: TestUser;
let staff: TestUser;

beforeAll(async () => {
  admin = await createTestUser({ role: UserRole.ADMIN });
  staff = await createTestUser({ role: UserRole.STAFF });
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function makeProduct(sizes: Array<{ size: string; stock: number }>) {
  const category = await prisma.category.create({
    data: { name: unique('BCat') },
    select: { id: true },
  });
  const product = await prisma.product.create({
    data: { name: unique('Batch Product'), productCode: unique('BP'), categoryId: category.id },
    select: { id: true },
  });

  const variantIds: string[] = [];
  for (const { size, stock } of sizes) {
    const variant = await prisma.productVariant.create({
      data: {
        productId: product.id,
        size,
        color: 'Black',
        buyingPrice: '100.00',
        sellingPrice: '250.00',
        stockQuantity: 0,
      },
      select: { id: true },
    });
    if (stock > 0) {
      await api()
        .post(`/api/inventory/variants/${variant.id}/stock-in`)
        .set(await authCookie(admin))
        .send({ quantity: stock })
        .expect(201);
    }
    variantIds.push(variant.id);
  }

  return { productId: product.id, categoryId: category.id, variantIds };
}

async function stockOf(variantId: string): Promise<number> {
  const variant = await prisma.productVariant.findUniqueOrThrow({
    where: { id: variantId },
    select: { stockQuantity: true },
  });
  return variant.stockQuantity;
}

describe('POST /api/inventory/batch', () => {
  it('saves a multi-item sale as one batch that staff can record', async () => {
    const { variantIds } = await makeProduct([
      { size: 'S', stock: 5 },
      { size: 'M', stock: 5 },
    ]);
    const [small, medium] = variantIds as [string, string];

    const response = await api()
      .post('/api/inventory/batch')
      .set(await authCookie(staff))
      .send({
        type: 'SALE',
        items: [
          { variantId: small, quantity: 2 },
          { variantId: medium, quantity: 1 },
        ],
        note: 'Paid by UPI',
      })
      .expect(201);

    const { batchId, movements, variants } = response.body.data;
    expect(batchId).toEqual(expect.any(String));
    expect(movements).toHaveLength(2);
    for (const movement of movements) {
      expect(movement).toMatchObject({ type: 'SALE', batchId, note: 'Paid by UPI' });
      // Staff never receive money fields on movements.
      expect(movement).not.toHaveProperty('profit');
    }
    expect(variants).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: small, stockQuantity: 3 }),
        expect.objectContaining({ id: medium, stockQuantity: 4 }),
      ]),
    );
    expect(await stockOf(small)).toBe(3);
    expect(await stockOf(medium)).toBe(4);
  });

  it('saves nothing when one item does not have enough stock', async () => {
    const { variantIds } = await makeProduct([
      { size: 'S', stock: 5 },
      { size: 'M', stock: 1 },
    ]);
    const [small, medium] = variantIds as [string, string];

    await api()
      .post('/api/inventory/batch')
      .set(await authCookie(staff))
      .send({
        type: 'SALE',
        items: [
          { variantId: small, quantity: 2 },
          { variantId: medium, quantity: 3 },
        ],
      })
      .expect(409);

    expect(await stockOf(small)).toBe(5);
    expect(await stockOf(medium)).toBe(1);
    expect(await prisma.inventoryMovement.count({ where: { variantId: small, type: 'SALE' } })).toBe(0);
  });

  it('receives a delivery of several sizes in one save', async () => {
    const { variantIds } = await makeProduct([
      { size: 'S', stock: 0 },
      { size: 'M', stock: 2 },
    ]);
    const [small, medium] = variantIds as [string, string];

    await api()
      .post('/api/inventory/batch')
      .set(await authCookie(staff))
      .send({
        type: 'STOCK_IN',
        items: [
          { variantId: small, quantity: 6 },
          { variantId: medium, quantity: 4 },
        ],
        reason: 'Meena Traders #4471',
      })
      .expect(201);

    expect(await stockOf(small)).toBe(6);
    expect(await stockOf(medium)).toBe(6);
  });

  it('lets the owner record a stock count, but not staff', async () => {
    const { variantIds } = await makeProduct([{ size: 'M', stock: 3 }]);
    const [medium] = variantIds as [string];
    const body = { type: 'ADJUSTMENT', items: [{ variantId: medium, newStock: 2 }], reason: 'Damaged' };

    await api().post('/api/inventory/batch').set(await authCookie(staff)).send(body).expect(403);
    expect(await stockOf(medium)).toBe(3);

    await api().post('/api/inventory/batch').set(await authCookie(admin)).send(body).expect(201);
    expect(await stockOf(medium)).toBe(2);
  });

  it('rejects the same item twice and a count without a reason', async () => {
    const { variantIds } = await makeProduct([{ size: 'M', stock: 3 }]);
    const [medium] = variantIds as [string];

    await api()
      .post('/api/inventory/batch')
      .set(await authCookie(staff))
      .send({
        type: 'SALE',
        items: [
          { variantId: medium, quantity: 1 },
          { variantId: medium, quantity: 1 },
        ],
      })
      .expect(400);

    await api()
      .post('/api/inventory/batch')
      .set(await authCookie(admin))
      .send({ type: 'ADJUSTMENT', items: [{ variantId: medium, newStock: 1 }] })
      .expect(400);

    expect(await stockOf(medium)).toBe(3);
  });
});

describe('POST /api/products without a product code', () => {
  it('makes a code from the category and the next free number', async () => {
    const category = await prisma.category.create({
      data: { name: unique('Qz Category') },
      select: { id: true },
    });
    const create = async () =>
      api()
        .post('/api/products')
        .set(await authCookie(admin))
        .send({
          name: unique('Coded Product'),
          categoryId: category.id,
          variants: [{ size: 'M', color: 'Black', buyingPrice: '100', sellingPrice: '200' }],
        })
        .expect(201);

    const first = (await create()).body.data.productCode as string;
    const second = (await create()).body.data.productCode as string;

    expect(first).toMatch(/^QZ-\d{3}$/);
    expect(Number(second.slice(3))).toBe(Number(first.slice(3)) + 1);
  });
});

describe('GET /api/dashboard?range=today', () => {
  it('reports sales money and sales per person to the owner only', async () => {
    const { variantIds } = await makeProduct([{ size: 'M', stock: 10 }]);
    const [medium] = variantIds as [string];
    // A fresh person, so earlier sales in this file do not add to their total.
    const seller = await createTestUser({ role: UserRole.STAFF });

    await api()
      .post('/api/inventory/batch')
      .set(await authCookie(seller))
      .send({ type: 'SALE', items: [{ variantId: medium, quantity: 2 }] })
      .expect(201);

    const owner = await api()
      .get('/api/dashboard')
      .query({ range: 'today' })
      .set(await authCookie(admin))
      .expect(200);

    expect(owner.body.data.rangeDays).toBe(1);
    expect(Number(owner.body.data.financials.salesRevenue)).toBeGreaterThanOrEqual(500);
    expect(owner.body.data.staffSales).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: seller.id, unitsSold: 2, revenue: '500.00' })]),
    );

    const forStaff = await api()
      .get('/api/dashboard')
      .query({ range: 'today' })
      .set(await authCookie(staff))
      .expect(200);
    expect(forStaff.body.data).not.toHaveProperty('financials');
    expect(forStaff.body.data).not.toHaveProperty('staffSales');
  });
});
