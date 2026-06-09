// ============================================
// واجهة طرق الدفع - جلب / إضافة / تعديل / حذف
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { searchParams } = new URL(request.url);
    const target = searchParams.get('target') || '';

    const where: Record<string, unknown> = {
      companyId: payload!.companyId,
      isActive: true,
      ...(target ? { OR: [{ target: 'all' }, { target }] } : {}),
    };

    const paymentMethods = await prisma.paymentMethod.findMany({
      where,
      select: {
        id: true,
        name: true,
        type: true,
        target: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { name: 'asc' },
    });

    return successResponse(paymentMethods);
  } catch (error) {
    console.error('خطأ في تحميل طرق الدفع:', error);
    return errorResponse('حدث خطأ أثناء تحميل طرق الدفع');
  }
}

export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { name, type, target } = body;

    if (!name || !name.trim()) return errorResponse('اسم طريقة الدفع مطلوب');
    if (!type || !type.trim()) return errorResponse('نوع طريقة الدفع مطلوب');

    const validTargets = ['all', 'sale', 'purchase'];
    const resolvedTarget = target && validTargets.includes(target) ? target : 'all';

    const paymentMethod = await prisma.paymentMethod.create({
      data: {
        companyId: payload!.companyId,
        name: name.trim(),
        type: type.trim(),
        target: resolvedTarget,
        isActive: true,
      },
    });

    return successResponse(paymentMethod, 'تمت إضافة طريقة الدفع بنجاح', 201);
  } catch (error) {
    console.error('خطأ في إضافة طريقة الدفع:', error);
    return errorResponse('حدث خطأ أثناء إضافة طريقة الدفع');
  }
}

export async function PUT(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { id, name, type, target, isActive } = body;

    if (!id) return errorResponse('يرجى تحديد طريقة الدفع');

    const existing = await prisma.paymentMethod.findFirst({
      where: { id, companyId: payload!.companyId },
    });

    if (!existing) return errorResponse('طريقة الدفع غير موجودة', 404);

    const validTargets = ['all', 'sale', 'purchase'];

    const updated = await prisma.paymentMethod.update({
      where: { id },
      data: {
        name: name?.trim() || existing.name,
        type: type?.trim() || existing.type,
        target: target && validTargets.includes(target) ? target : existing.target,
        isActive: isActive !== undefined ? isActive : existing.isActive,
      },
    });

    return successResponse(updated, 'تم تحديث طريقة الدفع بنجاح');
  } catch (error) {
    console.error('خطأ في تعديل طريقة الدفع:', error);
    return errorResponse('حدث خطأ أثناء تعديل طريقة الدفع');
  }
}

export async function DELETE(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) return errorResponse('يرجى تحديد طريقة الدفع');

    const existing = await prisma.paymentMethod.findFirst({
      where: { id, companyId: payload!.companyId },
    });

    if (!existing) return errorResponse('طريقة الدفع غير موجودة', 404);

    // التحقق من عدم وجود مدفوعات مرتبطة
    const paymentsCount = await prisma.payment.count({ where: { paymentMethodId: id } });
    if (paymentsCount > 0) {
      return errorResponse(`لا يمكن حذف طريقة الدفع — لديها ${paymentsCount} عملية دفع مرتبطة`);
    }

    await prisma.paymentMethod.delete({ where: { id } });

    return successResponse(null, 'تم حذف طريقة الدفع بنجاح');
  } catch (error) {
    console.error('خطأ في حذف طريقة الدفع:', error);
    return errorResponse('حدث خطأ أثناء حذف طريقة الدفع');
  }
}
