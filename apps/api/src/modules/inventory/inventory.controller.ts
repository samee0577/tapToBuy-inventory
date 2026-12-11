import type { Request, Response } from 'express';
import type { ZodType, ZodTypeDef } from 'zod';

import {
  adjustmentSchema,
  listInventoryQuerySchema,
  listMovementsQuerySchema,
  returnSchema,
  saleSchema,
  stockBatchSchema,
  stockInSchema,
  UserRole,
} from '@inventory/shared';

import { asyncHandler } from '../../lib/asyncHandler.js';
import { forbidden } from '../../lib/errors.js';
import { sendData } from '../../lib/http.js';
import { authUser } from '../../middleware/auth.js';
import * as inventoryService from './inventory.service.js';

/** The authenticated actor, as the inventory engine records it on every movement. */
function actor(req: Request) {
  const user = authUser(req);
  return { id: user.id, name: user.name, role: user.role };
}

/**
 * The four stock operations share one shape: validate the body, record the
 * movement against the variant in the path as the signed-in user, answer 201.
 */
function stockOperation<Input>(
  schema: ZodType<Input, ZodTypeDef, unknown>,
  record: (variantId: string, input: Input, actor: inventoryService.Actor) => Promise<unknown>,
) {
  return asyncHandler(async (req: Request, res: Response) => {
    const input = schema.parse(req.body);
    sendData(res, await record(req.params.variantId ?? '', input, actor(req)), 201);
  });
}

export const stockIn = stockOperation(stockInSchema, inventoryService.recordStockIn);
export const sale = stockOperation(saleSchema, inventoryService.recordSale);
export const returnStock = stockOperation(returnSchema, inventoryService.recordReturn);
export const adjustment = stockOperation(adjustmentSchema, inventoryService.recordAdjustment);

/** Counting stock restates it, so it stays with the owner, as single adjustments do. */
export const batch = asyncHandler(async (req: Request, res: Response) => {
  const input = stockBatchSchema.parse(req.body);
  const who = actor(req);
  if (input.type === 'ADJUSTMENT' && who.role !== UserRole.ADMIN) {
    throw forbidden();
  }
  sendData(res, await inventoryService.recordBatch(input, who), 201);
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  const user = authUser(req);
  const query = listInventoryQuerySchema.parse(req.query);

  sendData(res, await inventoryService.listInventory(query, user.role));
});

export const facets = asyncHandler(async (_req: Request, res: Response) => {
  sendData(res, await inventoryService.listInventoryFacets());
});

export const history = asyncHandler(async (req: Request, res: Response) => {
  const user = authUser(req);
  const query = listMovementsQuerySchema.parse(req.query);

  sendData(res, await inventoryService.listMovements(query, user.role));
});

export const variantHistory = asyncHandler(async (req: Request, res: Response) => {
  const user = authUser(req);
  const parsed = listMovementsQuerySchema.parse(req.query);

  // The variant comes from the path, so the scope filters are dropped rather than
  // honoured: a caller cannot widen this into a shop-wide history dump by putting
  // the wrong id in the query string.
  const { variantId: _v, productId: _p, categoryId: _c, performedById: _u, ...query } = parsed;

  sendData(
    res,
    await inventoryService.listVariantMovements(req.params.variantId ?? '', query, user.role),
  );
});

export const summary = asyncHandler(async (_req: Request, res: Response) => {
  sendData(res, await inventoryService.getInventorySummary());
});