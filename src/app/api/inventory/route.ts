// ============================================
// واجهة إدارة المخزون
// عرض المخزون / تسوية المخزون
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

// ============================================
// عرض المخزون مع التصفح
// ============================================
export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const search = searchParams.get('search') || '';
    const branchId = searchParams.get('branchId') || payload!.branchId || '';
    const lowStock = searchParams.get('lowStock') || '';

    const where: Record<string, unknown> = {
      companyId: payload!.companyId,
    };

    if (branchId) {
      where.branchId = branchId;
    }

    if (search) {
      where.product = {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { sku: { contains: search, mode: 'insensitive' } },
          { barcode: { contains: search, mode: 'insensitive' } },
        ],
      };
    }

    if (lowStock === 'true') {
      where.quantity = { lte: prisma.inventory.fields.minStock };
    }

    const total = await prisma.inventory.count({ where });

    const inventory = await prisma.inventory.findMany({
      where,
      include: {
        product: {
          select: {
            id: true,
            name: true,
            sku: true,
            barcode: true,
            costPrice: true,
            sellingPrice: true,
            unitType: true,
            category: { select: { name: true } },
          },
        },
        branch: {
          select: { id: true, name: true },
        },
      },
      orderBy: { product: { name: 'asc' } },
      skip: (page - 1) * limit,
      take: limit,
    });

    const formatted = inventory.map((inv) => ({
      id: inv.id,
      branch: inv.branch,
      product: inv.product,
      quantity: inv.quantity,
      reservedQty: inv.reservedQty,
      availableQty: inv.quantity - inv.reservedQty,
      minStock: inv.minStock,
      isLowStock: inv.quantity <= inv.minStock,
      totalValue: Number(inv.product.costPrice) * inv.quantity,
    }));

    return successResponse({
      inventory: formatted,
      lowStockCount: await prisma.inventory.count({
        where: {
          companyId: payload!.companyId,
          quantity: { lte: prisma.inventory.fields.minStock },
        },
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('خطأ في عرض المخزون:', error);
    return errorResponse('حدث خطأ أثناء تحميل المخزون');
  }
}

// ============================================
// تسوية المخزون (تعديل الكمية يدوياً)
// ============================================
export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { inventoryId, newQuantity, reason } = body;

    if (!inventoryId || newQuantity === undefined) {
      return errorResponse('يرجى تحديد عنصر المخزون والكمية الجديدة');
    }

    if (newQuantity < 0) {
      return errorResponse('الكمية لا يمكن أن تكون سالبة');
    }

    // البحث عن عنصر المخزون
    const inventoryItem = await prisma.inventory.findFirst({
      where: {
        id: inventoryId,
        companyId: payload!.companyId,
      },
      include: {
        product: { select: { name: true } },
        branch: { select: { name: true } },
      },
    });

    if (!inventoryItem) {
      return errorResponse('عنصر المخزون غير موجود', 404);
    }

    const oldQuantity = inventoryItem.quantity;
    const difference = newQuantity - oldQuantity;

    if (difference === 0) {
      return errorResponse('الكمية الجديدة مطابقة للكمية الحالية');
    }

    // تحديث المخزون وتسجيل الحركة
    const result = await prisma.$transaction(async (tx) => {
      const updated = await tx.inventory.update({
        where: { id: inventoryId },
        data: { quantity: newQuantity },
      });

      await tx.inventoryTransaction.create({
        data: {
          inventoryId,
          type: 'adjustment',
          quantity: difference,
          notes: reason || `تسوية يدوية: من ${oldQuantity} إلى ${newQuantity}`,
        },
      });

      return updated;
    });

    // تسجيل المراجعة
    await prisma.auditLog.create({
      data: {
        companyId: payload!.companyId,
        userId: payload!.userId,
        action: 'update',
        module: 'inventory',
        entityId: inventoryId,
        entityType: 'inventory',
        details: {
          productName: inventoryItem.product.name,
          branchName: inventoryItem.branch.name,
          oldQuantity,
          newQuantity,
          difference,
          reason,
        },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return successResponse(
      { oldQuantity, newQuantity, difference },
      'تم تسوية المخزون بنجاح'
    );
  } catch (error) {
    console.error('خطأ في تسوية المخزون:', error);
    return errorResponse('حدث خطأ أثناء تسوية المخزون');
  }
}