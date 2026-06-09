// ============================================
// API متغيرات المنتج
// GET / POST / PUT / DELETE /api/products/:id/variants
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

// ============================================
// جلب متغيرات المنتج
// ============================================
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { id } = await params;

    const product = await prisma.product.findFirst({
      where: { id, companyId: payload!.companyId },
    });

    if (!product) return errorResponse('المنتج غير موجود', 404);

    const variants = await prisma.productVariant.findMany({
      where: { productId: id },
      include: {
        inventory: {
          where: payload!.branchId ? { branchId: payload!.branchId } : undefined,
          select: { quantity: true, branchId: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return successResponse(
      variants.map((v) => ({
        id: v.id,
        productId: v.productId,
        name: v.name,
        sku: v.sku,
        barcode: v.barcode,
        costPrice: Number(v.costPrice),
        sellingPrice: Number(v.sellingPrice),
        isActive: v.isActive,
        createdAt: v.createdAt,
        stock: v.inventory[0]?.quantity || 0,
      }))
    );
  } catch (error) {
    console.error('خطأ في جلب متغيرات المنتج:', error);
    return errorResponse('حدث خطأ أثناء جلب متغيرات المنتج');
  }
}

// ============================================
// إضافة متغير جديد
// ============================================
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { id } = await params;
    const body = await request.json();
    const { name, sku, barcode, costPrice, sellingPrice, isActive } = body;

    if (!name || !name.trim()) return errorResponse('اسم المتغير مطلوب');
    if (!sku || !sku.trim()) return errorResponse('كود المتغير (SKU) مطلوب');

    const product = await prisma.product.findFirst({
      where: { id, companyId: payload!.companyId },
    });

    if (!product) return errorResponse('المنتج غير موجود', 404);

    // التحقق من SKU
    const existingSku = await prisma.productVariant.findUnique({
      where: { sku: sku.trim() },
    });
    if (existingSku) return errorResponse('كود المتغير (SKU) مستخدم مسبقاً');

    // التحقق من الباركود
    if (barcode && barcode.trim()) {
      const existingBarcode = await prisma.productVariant.findUnique({
        where: { barcode: barcode.trim() },
      });
      if (existingBarcode) return errorResponse('الباركود مستخدم مسبقاً في متغير آخر');
    }

    const variant = await prisma.$transaction(async (tx) => {
      const newVariant = await tx.productVariant.create({
        data: {
          productId: id,
          name: name.trim(),
          sku: sku.trim(),
          barcode: barcode?.trim() || null,
          costPrice: costPrice ?? Number(product.costPrice),
          sellingPrice: sellingPrice ?? Number(product.sellingPrice),
          isActive: isActive !== undefined ? isActive : true,
        },
      });

      // تأكد أن المنتج hasVariants = true
      await tx.product.update({
        where: { id },
        data: { hasVariants: true },
      });

      // إنشاء inventory record لكل فرع (quantity: 0)
      const branches = await tx.branch.findMany({
        where: { companyId: payload!.companyId, isActive: true },
        select: { id: true },
      });

      if (branches.length > 0) {
        await tx.inventory.createMany({
          data: branches.map((b) => ({
            companyId: payload!.companyId,
            branchId: b.id,
            productId: id,
            variantId: newVariant.id,
            quantity: 0,
            reservedQty: 0,
            minStock: 0,
          })),
          skipDuplicates: true,
        });
      }

      return newVariant;
    });

    return successResponse(
      { ...variant, costPrice: Number(variant.costPrice), sellingPrice: Number(variant.sellingPrice) },
      'تمت إضافة المتغير بنجاح',
      201
    );
  } catch (error) {
    console.error('خطأ في إضافة متغير المنتج:', error);
    return errorResponse('حدث خطأ أثناء إضافة متغير المنتج');
  }
}

// ============================================
// تعديل متغير
// ============================================
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { id } = await params;
    const body = await request.json();
    const { variantId, name, sku, barcode, costPrice, sellingPrice, isActive } = body;

    if (!variantId) return errorResponse('يرجى تحديد المتغير');

    const product = await prisma.product.findFirst({
      where: { id, companyId: payload!.companyId },
    });
    if (!product) return errorResponse('المنتج غير موجود', 404);

    const variant = await prisma.productVariant.findFirst({
      where: { id: variantId, productId: id },
    });
    if (!variant) return errorResponse('المتغير غير موجود', 404);

    // التحقق من تكرار SKU
    if (sku && sku.trim() !== variant.sku) {
      const existingSku = await prisma.productVariant.findUnique({
        where: { sku: sku.trim() },
      });
      if (existingSku) return errorResponse('كود المتغير (SKU) مستخدم مسبقاً');
    }

    // التحقق من تكرار الباركود
    if (barcode && barcode.trim() && barcode.trim() !== variant.barcode) {
      const existingBarcode = await prisma.productVariant.findUnique({
        where: { barcode: barcode.trim() },
      });
      if (existingBarcode) return errorResponse('الباركود مستخدم مسبقاً في متغير آخر');
    }

    const updated = await prisma.productVariant.update({
      where: { id: variantId },
      data: {
        name: name?.trim() || variant.name,
        sku: sku?.trim() || variant.sku,
        barcode: barcode !== undefined ? (barcode?.trim() || null) : variant.barcode,
        costPrice: costPrice !== undefined ? costPrice : variant.costPrice,
        sellingPrice: sellingPrice !== undefined ? sellingPrice : variant.sellingPrice,
        isActive: isActive !== undefined ? isActive : variant.isActive,
      },
    });

    return successResponse(
      { ...updated, costPrice: Number(updated.costPrice), sellingPrice: Number(updated.sellingPrice) },
      'تم تحديث المتغير بنجاح'
    );
  } catch (error) {
    console.error('خطأ في تعديل متغير المنتج:', error);
    return errorResponse('حدث خطأ أثناء تعديل متغير المنتج');
  }
}

// ============================================
// حذف متغير
// ============================================
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const variantId = searchParams.get('variantId');

    if (!variantId) return errorResponse('يرجى تحديد المتغير');

    const product = await prisma.product.findFirst({
      where: { id, companyId: payload!.companyId },
    });
    if (!product) return errorResponse('المنتج غير موجود', 404);

    const variant = await prisma.productVariant.findFirst({
      where: { id: variantId, productId: id },
    });
    if (!variant) return errorResponse('المتغير غير موجود', 404);

    // التحقق: لا يوجد مبيعات أو مشتريات مرتبطة
    const saleItemsCount = await prisma.saleItem.count({ where: { variantId } });
    if (saleItemsCount > 0) {
      return errorResponse(`لا يمكن حذف المتغير — لديه ${saleItemsCount} عنصر مبيعات مرتبط`);
    }

    const purchaseItemsCount = await prisma.purchaseItem.count({ where: { variantId } });
    if (purchaseItemsCount > 0) {
      return errorResponse(`لا يمكن حذف المتغير — لديه ${purchaseItemsCount} عنصر مشتريات مرتبط`);
    }

    await prisma.$transaction(async (tx) => {
      // حذف المخزون المرتبط بالمتغير
      await tx.inventory.deleteMany({ where: { variantId } });
      // حذف المتغير
      await tx.productVariant.delete({ where: { id: variantId } });

      // تحقق: لو لم يتبق متغيرات، أعد hasVariants إلى false
      const remainingVariants = await tx.productVariant.count({ where: { productId: id } });
      if (remainingVariants === 0) {
        await tx.product.update({ where: { id }, data: { hasVariants: false } });
      }
    });

    return successResponse(null, 'تم حذف المتغير بنجاح');
  } catch (error) {
    console.error('خطأ في حذف متغير المنتج:', error);
    return errorResponse('حدث خطأ أثناء حذف متغير المنتج');
  }
}
