// ============================================
// API جرد الخزنة (Cash Count)
// تسجيل جرد بدون إغلاق الشيفت
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { registerId, actualCash, notes } = body;

    if (!registerId) {
      return errorResponse('يجب اختيار الخزنة');
    }

    if (actualCash === undefined || actualCash === null || actualCash < 0) {
      return errorResponse('يجب إدخال العدد الفعلي بشكل صحيح');
    }

    // إيجاد الخزنة
    const register = await prisma.cashRegister.findFirst({
      where: { id: registerId, companyId: payload!.companyId, isActive: true },
    });
    if (!register) return errorResponse('الخزنة غير موجودة');

    const expectedCash = Number(register.balance);
    const actualCashValue = parseFloat(actualCash);
    const difference = actualCashValue - expectedCash;

    // تسجيل الجرد كحركة خزينة من نوع cash_count
    const movement = await prisma.cashRegisterMovement.create({
      data: {
        companyId: payload!.companyId,
        toRegisterId: registerId,
        type: 'cash_count',
        amount: actualCashValue,
        balanceAfter: expectedCash,
        description: notes || `جرد خزنة: الفرق ${difference >= 0 ? '+' : ''}${difference.toFixed(2)} ج.م`,
        referenceType: 'manual',
        createdBy: payload!.userId,
      },
    });

    // تسجيل Audit Log
    await prisma.auditLog.create({
      data: {
        companyId: payload!.companyId,
        userId: payload!.userId,
        action: 'read',
        module: 'treasury',
        entityId: registerId,
        entityType: 'cash_count',
        details: {
          registerName: register.name,
          expectedCash,
          actualCash: actualCashValue,
          difference,
          status: difference === 0 ? 'exact' : difference > 0 ? 'surplus' : 'deficit',
          notes: notes || null,
        },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return successResponse({
      movement,
      registerName: register.name,
      expectedCash,
      actualCash: actualCashValue,
      difference,
      status: difference === 0 ? 'exact' : difference > 0 ? 'surplus' : 'deficit',
      notes: notes || null,
    }, `تم تسجيل جرد "${register.name}" بنجاح`);
  } catch (error) {
    console.error('خطأ في جرد الخزينة:', error);
    return errorResponse('حدث خطأ أثناء جرد الخزينة', 500);
  }
}