// ============================================
// واجهة إدارة المنتجات
// عرض / إضافة / تعديل / حذف المنتجات
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

// ============================================
// عرض المنتجات مع التصفح والبحث
// ============================================
export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '50');
    const search = searchParams.get('search') || '';
    const categoryId = searchParams.get('categoryId') || '';
    const isActive = searchParams.get('isActive');

    // بناء شروط البحث
    const where: Record<string, unknown> = {
      companyId: payload!.companyId,
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (categoryId) {
      where.categoryId = categoryId;
    }

    if (isActive !== null && isActive !== undefined && isActive !== '') {
      where.isActive = isActive === 'true';
    }

    // عدد المنتجات الكلي
    const total = await prisma.product.count({ where });

    // جلب المنتجات
    const products = await prisma.product.findMany({
      where,
      include: {
        category: {
          select: { id: true, name: true },
        },
        inventory: {
          where: { branchId: payload!.branchId || undefined },
          select: { quantity: true },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    });

    const formatted = products.map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      description: p.description,
      barcode: p.barcode,
      image: p.image,
      costPrice: p.costPrice,
      sellingPrice: p.sellingPrice,
      wholesalePrice: p.wholesalePrice,
      taxRate: p.taxRate,
      isActive: p.isActive,
      minStock: p.minStock,
      category: p.category,
      currentStock: p.inventory[0]?.quantity || 0,
    }));

    return successResponse({
      products: formatted,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error('خطأ في عرض المنتجات:', error);
    return errorResponse('حدث خطأ أثناء تحميل المنتجات');
  }
}

// ============================================
// إضافة منتج جديد
// ============================================
export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const {
      name, sku, barcode, description, image, categoryId,
      unitType, costPrice, sellingPrice, wholesalePrice,
      minPrice, taxRate, minStock, maxStock,
    } = body;

    if (!name || !name.trim()) return errorResponse('يرجى إدخال اسم المنتج');
    if (!sku || !sku.trim()) return errorResponse('يرجى إدخال كود المنتج (SKU)');

    // التحقق من عدم تكرار الكود
    const existingSku = await prisma.product.findUnique({ where: { sku: sku.trim() } });
    if (existingSku) return errorResponse('كود المنتج (SKU) مستخدم مسبقاً');

    // التحقق من الباركود
    if (barcode && barcode.trim()) {
      const existingBarcode = await prisma.product.findUnique({ where: { barcode: barcode.trim() } });
      if (existingBarcode) return errorResponse('الباركود مستخدم مسبقاً');
    }

    // التحقق من التصنيف
    if (categoryId) {
      const cat = await prisma.category.findFirst({
        where: { id: categoryId, companyId: payload!.companyId },
      });
      if (!cat) return errorResponse('التصنيف غير موجود', 404);
    }

    const product = await prisma.$transaction(async (tx) => {
      const newProduct = await tx.product.create({
        data: {
          companyId: payload!.companyId,
          name: name.trim(),
          sku: sku.trim(),
          barcode: barcode?.trim() || null,
          description: description?.trim() || null,
          image: image || null,
          categoryId: categoryId || null,
          unitType: unitType || 'piece',
          costPrice: costPrice || 0,
          sellingPrice: sellingPrice || 0,
          wholesalePrice: wholesalePrice || null,
          minPrice: minPrice || null,
          taxRate: taxRate !== undefined ? taxRate : 15,
          minStock: minStock || 0,
          maxStock: maxStock || null,
          isActive: true,
        },
      });

      // إنشاء مخزون للمنتج في كل فروع الشركة
      const branches = await tx.branch.findMany({
        where: { companyId: payload!.companyId, isActive: true },
        select: { id: true },
      });

      if (branches.length > 0) {
        await tx.inventory.createMany({
          data: branches.map((b) => ({
            companyId: payload!.companyId,
            branchId: b.id,
            productId: newProduct.id,
            quantity: 0,
            reservedQty: 0,
            minStock: minStock || 0,
          })),
        });
      }

      return newProduct;
    });

    return successResponse(product, 'تم إضافة المنتج بنجاح', 201);
  } catch (error) {
    console.error('خطأ في إضافة المنتج:', error);
    return errorResponse('حدث خطأ أثناء إضافة المنتج');
  }
}

// ============================================
// تعديل منتج
// ============================================
export async function PUT(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { id, ...updateData } = body;

    if (!id) return errorResponse('يرجى تحديد المنتج');

    const product = await prisma.product.findFirst({
      where: { id, companyId: payload!.companyId },
    });

    if (!product) return errorResponse('المنتج غير موجود', 404);

    // التحقق من تكرار SKU
    if (updateData.sku && updateData.sku.trim() !== product.sku) {
      const existing = await prisma.product.findUnique({ where: { sku: updateData.sku.trim() } });
      if (existing) return errorResponse('كود المنتج (SKU) مستخدم مسبقاً');
    }

    // التحقق من تكرار الباركود
    if (updateData.barcode && updateData.barcode.trim() !== product.barcode) {
      const existing = await prisma.product.findUnique({ where: { barcode: updateData.barcode.trim() } });
      if (existing) return errorResponse('الباركود مستخدم مسبقاً');
    }

    const updated = await prisma.product.update({
      where: { id },
      data: {
        name: updateData.name?.trim() || product.name,
        sku: updateData.sku?.trim() || product.sku,
        barcode: updateData.barcode !== undefined ? (updateData.barcode?.trim() || null) : product.barcode,
        description: updateData.description !== undefined ? (updateData.description?.trim() || null) : product.description,
        image: updateData.image !== undefined ? updateData.image : product.image,
        categoryId: updateData.categoryId !== undefined ? updateData.categoryId : product.categoryId,
        unitType: updateData.unitType || product.unitType,
        costPrice: updateData.costPrice !== undefined ? updateData.costPrice : product.costPrice,
        sellingPrice: updateData.sellingPrice !== undefined ? updateData.sellingPrice : product.sellingPrice,
        wholesalePrice: updateData.wholesalePrice !== undefined ? (updateData.wholesalePrice || null) : product.wholesalePrice,
        minPrice: updateData.minPrice !== undefined ? (updateData.minPrice || null) : product.minPrice,
        taxRate: updateData.taxRate !== undefined ? updateData.taxRate : product.taxRate,
        minStock: updateData.minStock !== undefined ? updateData.minStock : product.minStock,
        maxStock: updateData.maxStock !== undefined ? (updateData.maxStock || null) : product.maxStock,
        isActive: updateData.isActive !== undefined ? updateData.isActive : product.isActive,
      },
    });

    return successResponse(updated, 'تم تحديث المنتج بنجاح');
  } catch (error) {
    console.error('خطأ في تحديث المنتج:', error);
    return errorResponse('حدث خطأ أثناء تحديث المنتج');
  }
}

// ============================================
// حذف منتج
// ============================================
export async function DELETE(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) return errorResponse('يرجى تحديد المنتج');

    const product = await prisma.product.findFirst({
      where: { id, companyId: payload!.companyId },
    });

    if (!product) return errorResponse('المنتج غير موجود', 404);

    await prisma.$transaction(async (tx) => {
      // حذف المخزون المرتبط
      await tx.inventory.deleteMany({ where: { productId: id } });
      // حذف المنتج
      await tx.product.delete({ where: { id } });
    });

    return successResponse(null, 'تم حذف المنتج بنجاح');
  } catch (error) {
    console.error('خطأ في حذف المنتج:', error);
    return errorResponse('حدث خطأ أثناء حذف المنتج');
  }
}