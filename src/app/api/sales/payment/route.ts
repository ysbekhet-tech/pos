// ============================================
// واجهة تعديل طريقة الدفع في فاتورة بيع
// يحقق للكاشير تصحيح طريقة الدفع بدون موافقة مدير
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse, forbiddenResponse, notFoundResponse } from '@/lib/utils/response';

export async function PUT(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { saleId, paymentMethodId, referenceNumber } = body;

    if (!saleId || !paymentMethodId) {
      return errorResponse('يرجى تحديد الفاتورة وطريقة الدفع الجديدة');
    }

    // البحث عن الفاتورة
    const sale = await prisma.sale.findFirst({
      where: { id: saleId, companyId: payload!.companyId },
      include: {
        payments: {
          include: { paymentMethod: { select: { name: true, type: true } } },
        },
      },
    });

    if (!sale) {
      return notFoundResponse('الفاتورة غير موجودة');
    }

    // لا يمكن تعديل فاتورة ملغاة
    if (sale.status === 'cancelled') {
      return forbiddenResponse('لا يمكن تعديل فاتورة ملغاة');
    }

    // التحقق من أن طريقة الدفع الجديدة موجودة
    const newMethod = await prisma.paymentMethod.findFirst({
      where: { id: paymentMethodId, companyId: payload!.companyId },
    });

    if (!newMethod) {
      return errorResponse('طريقة الدفع غير موجودة', 404);
    }

    // حذف المدفوعات القديمة وإضافة الجديدة
    const result = await prisma.$transaction(async (tx) => {
      // حذف المدفوعات القديمة
      await tx.payment.deleteMany({ where: { saleId } });

      // إضافة المدفوع الجديد
      await tx.payment.create({
        data: {
          companyId: payload!.companyId,
          paymentMethodId: paymentMethodId,
          saleId,
          amount: sale.totalAmount,
          referenceNumber: referenceNumber || null,
        },
      });

      // تسجيل المراجعة
      const oldMethods = sale.payments.map((p) => `${p.paymentMethod.name}`).join(', ');

      await tx.auditLog.create({
        data: {
          companyId: payload!.companyId,
          userId: payload!.userId,
          action: 'update',
          module: 'sales',
          entityId: saleId,
          entityType: 'sale',
          details: {
            invoiceNumber: sale.invoiceNumber,
            oldPaymentMethod: oldMethods,
            newPaymentMethod: newMethod.name,
            reason: 'تصحيح طريقة الدفع',
          },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
        },
      });

      // إرجاع الفاتورة المحدّثة
      return tx.sale.findUnique({
        where: { id: saleId },
        include: {
          payments: { include: { paymentMethod: { select: { name: true, type: true } } } },
        },
      });
    });

    return successResponse(result, 'تم تعديل طريقة الدفع بنجاح');
  } catch (error) {
    console.error('خطأ في تعديل طريقة الدفع:', error);
    return errorResponse('حدث خطأ أثناء تعديل طريقة الدفع');
  }
}