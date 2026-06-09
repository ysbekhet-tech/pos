// ============================================
// API تحصيل مبلغ من خزنة كاشير للخزنة الرئيسية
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
    const { fromRegisterId, toRegisterId, amount, description } = body;

    // التحقق من المدخلات
    if (!fromRegisterId || !toRegisterId) {
      return errorResponse('يجب تحديد الخزنة المصدر والخزنة الوجهة');
    }

    if (!amount || parseFloat(amount) <= 0) {
      return errorResponse('المبلغ يجب أن يكون أكبر من صفر');
    }

    if (fromRegisterId === toRegisterId) {
      return errorResponse('لا يمكن التحويل من خزنة لنفسها');
    }

    const transferAmount = parseFloat(amount);

    // التحقق من الخزنتين
    const [fromRegister, toRegister] = await Promise.all([
      prisma.cashRegister.findFirst({
        where: { id: fromRegisterId, companyId: payload!.companyId, isActive: true },
      }),
      prisma.cashRegister.findFirst({
        where: { id: toRegisterId, companyId: payload!.companyId, isActive: true },
      }),
    ]);

    if (!fromRegister) return errorResponse('الخزنة المصدر غير موجودة');
    if (!toRegister) return errorResponse('الخزنة الوجهة غير موجودة');

    // التحقق من أن الخزنة الوجهة رئيسية
    if (toRegister.type !== 'main') {
      return errorResponse('التحصيل يجب أن يكون للخزنة الرئيسية فقط');
    }

    // التحقق من الكفاية
    if (Number(fromRegister.balance) < transferAmount) {
      return errorResponse(
        `الرصيد غير كافٍ. الرصيد المتاح في "${fromRegister.name}": ${Number(fromRegister.balance).toFixed(2)} ج.م`
      );
    }

    // تنفيذ العملية في transaction
    const result = await prisma.$transaction(async (tx) => {
      // 1. خصم من خزنة الكاشير
      const updatedFrom = await tx.cashRegister.update({
        where: { id: fromRegisterId },
        data: { balance: { decrement: transferAmount } },
      });

      // 2. إضافة للخزنة الرئيسية
      const updatedTo = await tx.cashRegister.update({
        where: { id: toRegisterId },
        data: { balance: { increment: transferAmount } },
      });

      // 3. تسجيل الحركة
      const movement = await tx.cashRegisterMovement.create({
        data: {
          companyId: payload!.companyId,
          fromRegisterId,
          toRegisterId,
          type: 'collect',
          amount: transferAmount,
          balanceAfter: Number(updatedTo.balance),
          description: description || `تحصيل من "${fromRegister.name}" إلى "${toRegister.name}"`,
          referenceType: 'manual',
          createdBy: payload!.userId,
        },
      });

      return { updatedFrom, updatedTo, movement };
    });

    return successResponse(
      {
        movement: result.movement,
        fromBalance: Number(result.updatedFrom.balance),
        toBalance: Number(result.updatedTo.balance),
      },
      `تم تحصيل ${transferAmount.toFixed(2)} ج.م بنجاح`
    );
  } catch (error) {
    console.error('خطأ في التحصيل:', error);
    return errorResponse('حدث خطأ أثناء التحصيل');
  }
}