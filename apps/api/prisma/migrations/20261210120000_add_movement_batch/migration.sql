-- Groups movements saved together (one multi-item sale, one delivery, one count).
ALTER TABLE "inventory_movements" ADD COLUMN "batch_id" UUID;

CREATE INDEX "inventory_movements_batch_id_idx" ON "inventory_movements"("batch_id");
