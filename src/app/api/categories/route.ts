// ============================================
// واجهة إدارة التصنيفات
// عرض / إضافة / تعديل / حذف التصنيفات
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

// ============================================
// عرض كل التصنيفات (شجرة)
// ============================================
export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const categories = await prisma.category.findMany({
      where: { companyId: payload!.companyId },
      include: {
        _count: {
          select: { products: true, children: true },
        },
      },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });

    return successResponse(categories);
  } catch (error) {
    console.error('خطأ في عرض التصنيفات:', error);
    return errorResponse('حدث خطأ أثناء تحميل التصنيفات');
  }
}

// ============================================
// إضافة تصنيف جديد
// ============================================
export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { name, description, parentId, image, sortOrder } = body;

    if (!name || !name.trim()) {
      return errorResponse('يرجى إدخال اسم التصنيف');
    }

    // التحقق من التصنيف الأب إذا مُحدد
    if (parentId) {
      const parent = await prisma.category.findFirst({
        where: { id: parentId, companyId: payload!.companyId },
      });
      if (!parent) {
        return errorResponse('التصنيف الأب غير موجود', 404);
      }
    }

    const category = await prisma.category.create({
      data: {
        companyId: payload!.companyId,
        name: name.trim(),
        description: description?.trim() || null,
        parentId: parentId || null,
        image: image || null,
        sortOrder: sortOrder || 0,
        isActive: true,
      },
    });

    return successResponse(category, 'تم إضافة التصنيف بنجاح', 201);
  } catch (error) {
    console.error('خطأ في إضافة التصنيف:', error);
    return errorResponse('حدث خطأ أثناء إضافة التصنيف');
  }
}

// ============================================
// تعديل تصنيف
// ============================================
export async function PUT(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { id, name, description, parentId, image, sortOrder, isActive } = body;

    if (!id) return errorResponse('يرجى تحديد التصنيف');

    const category = await prisma.category.findFirst({
      where: { id, companyId: payload!.companyId },
    });

    if (!category) return errorResponse('التصنيف غير موجود', 404);

    // منع الحلقة الدائرية (التصنيف لا يكون أب لنفسه)
    if (parentId && parentId === id) {
      return errorResponse('لا يمكن جعل التصنيف أب لنفسه');
    }

    const updated = await prisma.category.update({
      where: { id },
      data: {
        name: name?.trim() || category.name,
        description: description !== undefined ? (description?.trim() || null) : category.description,
        parentId: parentId !== undefined ? parentId : category.parentId,
        image: image !== undefined ? image : category.image,
        sortOrder: sortOrder !== undefined ? sortOrder : category.sortOrder,
        isActive: isActive !== undefined ? isActive : category.isActive,
      },
    });

    return successResponse(updated, 'تم تحديث التصنيف بنجاح');
  } catch (error) {
    console.error('خطأ في تحديث التصنيف:', error);
    return errorResponse('حدث خطأ أثناء تحديث التصنيف');
  }
}

// ============================================
// حذف تصنيف
// ============================================
export async function DELETE(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) return errorResponse('يرجى تحديد التصنيف');

    const category = await prisma.category.findFirst({
      where: { id, companyId: payload!.companyId },
      include: { _count: { select: { products: true, children: true } } },
    });

    if (!category) return errorResponse('التصنيف غير موجود', 404);

    if (category._count.products > 0) {
      return errorResponse(`لا يمكن حذف التصنيف لأن به ${category._count.products} منتج. انقلها أولاً.`);
    }

    if (category._count.children > 0) {
      return errorResponse('لا يمكن حذف التصنيف لأن به تصنيفات فرعية. احذفها أولاً.');
    }

    await prisma.category.delete({ where: { id } });

    return successResponse(null, 'تم حذف التصنيف بنجاح');
  } catch (error) {
    console.error('خطأ في حذف التصنيف:', error);
    return errorResponse('حدث خطأ أثناء حذف التصنيف');
  }
}