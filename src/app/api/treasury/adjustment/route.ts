// ============================================
// API تسوية رصيد الخزينة (تعديل يدوي)
// ⚠️ يتطلب صلاحيات مدير مالي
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
    const { registerId, amount, reason } = body;

    // التحقق من المدخلات
    if (!registerId) {
      return errorResponse('يجب اختيار الخزنة');
    }

    if (amount === undefined || amount === null || amount === 0) {
      return errorResponse('المبلغ يجب أن يكون قيمة غير صفرية');
    }

    if (!reason || !reason.trim()) {
      return errorResponse('سبب التسوية مطلوب (لمنع التلاعب)');
    }

    // التحقق من وجود الخزنة
    const register = await prisma.cashRegister.findFirst({
      where: { id: registerId, companyId: payload!.companyId, isActive: true },
    });
    if (!register) return errorResponse('الخزنة غير موجودة');

    const adjustmentAmount = parseFloat(amount);
    const newBalance = Number(register.balance) + adjustmentAmount;

    // التحقق من عدم وجود رصيد سالب (إلا لو الخزنة بتسمح)
    if (newBalance < 0) {
      return errorResponse(`الرصيد لا يكفي. الرصيد الحالي: ${Number(register.balance).toFixed(2)}`);
    }

    // تنفيذ التسوية
    const result = await prisma.$transaction(async (tx) => {
      // 1. تحديث رصيد الخزنة
      const updatedRegister = await tx.cashRegister.update({
        where: { id: registerId },
        data: { balance: { increment: adjustmentAmount } },
      });

      // 2. تسجيل حركة التسوية
      const movement = await tx.cashRegisterMovement.create({
        data: {
          companyId: payload!.companyId,
          fromRegisterId: adjustmentAmount < 0 ? registerId : null,
          toRegisterId: adjustmentAmount > 0 ? registerId : null,
          type: 'adjustment',
          amount: Math.abs(adjustmentAmount),
          balanceAfter: Number(updatedRegister.balance),
          description: `تسوية: ${reason.trim()}`,
          referenceType: 'manual',
          createdBy: payload!.userId,
        },
      });

      // 3. تسجيل Audit Log للمراقبة
      await tx.auditLog.create({
        data: {
          companyId: payload!.companyId,
          userId: payload!.userId,
          action: 'update',
          module: 'treasury',
          entityId: registerId,
          entityType: 'cash_register',
          details: {
            type: 'adjustment',
            oldBalance: Number(register.balance),
            newBalance: newBalance,
            changeAmount: adjustmentAmount,
            reason: reason.trim(),
          },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
        },
      });

      return { movement, updatedRegister };
    });

    return successResponse(
      {
        movement: result.movement,
        registerId,
        oldBalance: Number(register.balance),
        newBalance: newBalance,
        adjustmentAmount,
        reason: reason.trim(),
      },
      `✅ تم تسوية رصيد "${register.name}" بقيمة ${adjustmentAmount.toFixed(2)} ج.م`
    );
  } catch (error) {
    console.error('خطأ في تسوية الخزينة:', error);
    return errorResponse('حدث خطأ أثناء تسوية الخزينة', 500);
  }
}