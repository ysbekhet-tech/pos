// ============================================
// تعديل فاتورة بيع (إضافة / استرجاع / إلغاء)
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse, forbiddenResponse, notFoundResponse } from '@/lib/utils/response';
import {
  recalculateItemTotals,
  recalculateSaleTotals,
  saleDetailInclude,
} from '@/lib/sales/helpers';

type RouteContext = { params: Promise<{ id: string }> };

async function getSaleOrThrow(saleId: string, companyId: string) {
  const sale = await prisma.sale.findFirst({
    where: { id: saleId, companyId },
    include: { items: true, payments: true },
  });
  if (!sale) throw new Error('NOT_FOUND');
  if (sale.status === 'cancelled') throw new Error('CANCELLED');
  return sale;
}

async function updateInventory(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  productId: string,
  branchId: string,
  companyId: string,
  quantityChange: number,
  referenceId: string,
  notes: string
) {
  const inv = await tx.inventory.findFirst({
    where: { productId, branchId, companyId },
  });
  if (!inv) throw new Error('المنتج غير موجود في مخزون هذا الفرع');

  if (quantityChange < 0 && inv.quantity < Math.abs(quantityChange)) {
    const prod = await tx.product.findUnique({ where: { id: productId } });
    throw new Error(`الكمية المتاحة من "${prod?.name}" هي ${inv.quantity} فقط`);
  }

  await tx.inventory.update({
    where: { id: inv.id },
    data: { quantity: { increment: quantityChange } },
  });

  await tx.inventoryTransaction.create({
    data: {
      inventoryId: inv.id,
      type: quantityChange > 0 ? 'return' : 'sale',
      quantity: quantityChange,
      referenceId,
      notes,
    },
  });
}

async function syncSaleTotalsAndPayments(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  saleId: string
) {
  const sale = await tx.sale.findUnique({
    where: { id: saleId },
    include: { items: true, payments: true },
  });
  if (!sale) return;

  const itemsForCalc = sale.items.map((item) => ({
    price: Number(item.price),
    quantity: item.quantity,
    discountAmount: Number(item.discountAmount),
    taxRate: Number(item.taxRate),
  }));
  const recalc = recalculateSaleTotals(
    itemsForCalc,
    'fixed',
    Number(sale.discountAmount)
  );
  const totalAmount = recalc.totalAmount;
  const paidAmount = totalAmount;
  const changeAmount = 0;

  await tx.sale.update({
    where: { id: saleId },
    data: {
      subtotal: recalc.subtotal,
      taxAmount: recalc.taxAmount,
      discountAmount: recalc.discountAmount,
      totalAmount,
      paidAmount,
      changeAmount,
      remainingAmount: 0,
    },
  });

  if (sale.payments.length > 0) {
    await tx.payment.update({
      where: { id: sale.payments[0].id },
      data: { amount: totalAmount },
    });
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { id: saleId } = await context.params;
    const body = await request.json();
    const { action, productId, quantity, saleItemId, reason } = body;

    if (!action) return errorResponse('يرجى تحديد نوع التعديل');

    let sale;
    try {
      sale = await getSaleOrThrow(saleId, payload!.companyId);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      if (msg === 'NOT_FOUND') return notFoundResponse('الفاتورة غير موجودة');
      if (msg === 'CANCELLED') return forbiddenResponse('لا يمكن تعديل فاتورة ملغاة');
      throw e;
    }

    if (action === 'add_item') {
      if (!productId || !quantity || quantity <= 0) {
        return errorResponse('يرجى تحديد المنتج والكمية');
      }

      const product = await prisma.product.findFirst({
        where: { id: productId, companyId: payload!.companyId, isActive: true },
      });
      if (!product) return errorResponse('المنتج غير موجود');

      await prisma.$transaction(async (tx) => {
        const price = Number(product.sellingPrice);
        const taxRate = Number(product.taxRate);
        const { taxAmount, total } = recalculateItemTotals(price, quantity, 0, taxRate);

        const existing = await tx.saleItem.findFirst({
          where: { saleId, productId },
        });

        if (existing) {
          const newQty = existing.quantity + quantity;
          const itemTotals = recalculateItemTotals(
            Number(existing.price),
            newQty,
            Number(existing.discountAmount),
            Number(existing.taxRate)
          );
          await tx.saleItem.update({
            where: { id: existing.id },
            data: {
              quantity: newQty,
              taxAmount: itemTotals.taxAmount,
              total: itemTotals.total,
            },
          });
        } else {
          await tx.saleItem.create({
            data: {
              saleId,
              productId,
              productName: product.name,
              quantity,
              price: product.sellingPrice,
              costPrice: product.costPrice,
              discountAmount: 0,
              taxRate: product.taxRate,
              taxAmount,
              total,
            },
          });
        }

        await updateInventory(
          tx,
          productId,
          sale.branchId,
          payload!.companyId,
          -quantity,
          saleId,
          `إضافة منتج لفاتورة ${sale.invoiceNumber}`
        );

        await syncSaleTotalsAndPayments(tx, saleId);

        await tx.auditLog.create({
          data: {
            companyId: payload!.companyId,
            userId: payload!.userId,
            action: 'update',
            module: 'sales',
            entityId: saleId,
            entityType: 'sale',
            details: {
              action: 'add_item',
              invoiceNumber: sale.invoiceNumber,
              productId,
              productName: product.name,
              quantity,
              reason: reason || null,
            },
            ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
            userAgent: request.headers.get('user-agent') || 'unknown',
          },
        });
      });

      const updated = await prisma.sale.findUnique({
        where: { id: saleId },
        include: saleDetailInclude,
      });
      return successResponse(updated, 'تم إضافة المنتج للفاتورة');
    }

    if (action === 'return_item') {
      if (!saleItemId || !quantity || quantity <= 0) {
        return errorResponse('يرجى تحديد المنتج والكمية المراد استرجاعها');
      }

      const saleItem = sale.items.find((i) => i.id === saleItemId);
      if (!saleItem) return errorResponse('المنتج غير موجود في الفاتورة');
      if (quantity > saleItem.quantity) {
        return errorResponse(`الكمية القصوى للاسترجاع هي ${saleItem.quantity}`);
      }

      await prisma.$transaction(async (tx) => {
        if (quantity === saleItem.quantity) {
          await tx.saleItem.delete({ where: { id: saleItemId } });
        } else {
          const newQty = saleItem.quantity - quantity;
          const itemTotals = recalculateItemTotals(
            Number(saleItem.price),
            newQty,
            Number(saleItem.discountAmount),
            Number(saleItem.taxRate)
          );
          await tx.saleItem.update({
            where: { id: saleItemId },
            data: {
              quantity: newQty,
              taxAmount: itemTotals.taxAmount,
              total: itemTotals.total,
            },
          });
        }

        await updateInventory(
          tx,
          saleItem.productId,
          sale.branchId,
          payload!.companyId,
          quantity,
          saleId,
          `استرجاع منتج من فاتورة ${sale.invoiceNumber}`
        );

        const remainingItems = await tx.saleItem.count({ where: { saleId } });
        if (remainingItems === 0) {
          await tx.sale.update({
            where: { id: saleId },
            data: { status: 'cancelled' },
          });
        } else {
          await syncSaleTotalsAndPayments(tx, saleId);
        }

        await tx.auditLog.create({
          data: {
            companyId: payload!.companyId,
            userId: payload!.userId,
            action: 'update',
            module: 'sales',
            entityId: saleId,
            entityType: 'sale',
            details: {
              action: 'return_item',
              invoiceNumber: sale.invoiceNumber,
              saleItemId,
              productName: saleItem.productName,
              quantity,
              reason: reason || null,
            },
            ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
            userAgent: request.headers.get('user-agent') || 'unknown',
          },
        });
      });

      const updated = await prisma.sale.findUnique({
        where: { id: saleId },
        include: saleDetailInclude,
      });
      return successResponse(updated, 'تم استرجاع المنتج وتحديث الفاتورة');
    }

    if (action === 'cancel') {
      if (!reason?.trim()) return errorResponse('يرجى ذكر سبب الإلغاء');

      await prisma.$transaction(async (tx) => {
        for (const item of sale.items) {
          await updateInventory(
            tx,
            item.productId,
            sale.branchId,
            payload!.companyId,
            item.quantity,
            saleId,
            `إلغاء فاتورة ${sale.invoiceNumber}`
          );
        }

        await tx.sale.update({
          where: { id: saleId },
          data: { status: 'cancelled', remainingAmount: 0 },
        });

        await tx.auditLog.create({
          data: {
            companyId: payload!.companyId,
            userId: payload!.userId,
            action: 'update',
            module: 'sales',
            entityId: saleId,
            entityType: 'sale',
            details: {
              action: 'cancel',
              invoiceNumber: sale.invoiceNumber,
              reason: reason.trim(),
            },
            ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
            userAgent: request.headers.get('user-agent') || 'unknown',
          },
        });
      });

      const updated = await prisma.sale.findUnique({
        where: { id: saleId },
        include: saleDetailInclude,
      });
      return successResponse(updated, 'تم إلغاء الفاتورة وإرجاع المخزون');
    }

    return errorResponse('نوع التعديل غير معروف');
  } catch (error: unknown) {
    console.error('خطأ في تعديل الفاتورة:', error);
    const message = error instanceof Error ? error.message : 'حدث خطأ أثناء تعديل الفاتورة';
    return errorResponse(message);
  }
}
