-- AlterTable
ALTER TABLE "cash_registers" ADD COLUMN     "parent_register_id" TEXT,
ADD COLUMN     "type" VARCHAR(20) NOT NULL DEFAULT 'cashier';

-- AlterTable
ALTER TABLE "company_settings" ALTER COLUMN "updated_at" DROP DEFAULT;

-- CreateTable
CREATE TABLE "cash_register_movements" (
    "id" TEXT NOT NULL,
    "company_id" TEXT NOT NULL,
    "from_register_id" TEXT,
    "to_register_id" TEXT,
    "type" VARCHAR(30) NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "balance_after" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "description" TEXT,
    "reference_type" VARCHAR(30),
    "reference_id" TEXT,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cash_register_movements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cash_register_movements_company_id_created_at_idx" ON "cash_register_movements"("company_id", "created_at");

-- CreateIndex
CREATE INDEX "cash_register_movements_company_id_from_register_id_idx" ON "cash_register_movements"("company_id", "from_register_id");

-- CreateIndex
CREATE INDEX "cash_register_movements_company_id_to_register_id_idx" ON "cash_register_movements"("company_id", "to_register_id");

-- AddForeignKey
ALTER TABLE "cash_registers" ADD CONSTRAINT "cash_registers_parent_register_id_fkey" FOREIGN KEY ("parent_register_id") REFERENCES "cash_registers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_register_movements" ADD CONSTRAINT "cash_register_movements_from_register_id_fkey" FOREIGN KEY ("from_register_id") REFERENCES "cash_registers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_register_movements" ADD CONSTRAINT "cash_register_movements_to_register_id_fkey" FOREIGN KEY ("to_register_id") REFERENCES "cash_registers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_register_movements" ADD CONSTRAINT "cash_register_movements_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_register_movements" ADD CONSTRAINT "cash_register_movements_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
