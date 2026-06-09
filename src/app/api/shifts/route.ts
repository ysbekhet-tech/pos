import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

// ============================================
// GET: جلب الوردية الحالية للمستخدم
// ============================================
export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const activeShift = await prisma.shift.findFirst({
      where: {
        userId: payload!.userId,
        status: 'open',
      },
      include: {
        cashRegister: true, // جيب بيانات الخزنة المربوط بيها
      },
    });

    return successResponse(activeShift);
  } catch (error) {
    console.error('خطأ في جلب الوردية:', error);
    return errorResponse('حدث خطأ أثناء جلب بيانات الوردية');
  }
}

// ============================================
// POST: فتح وردية جديدة (فتح الخزنة)
// ============================================
export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { cashRegisterId, startCash } = body;

    // 1. التحقق من عدم وجود وردية مفتوحة حالياً
    const existingShift = await prisma.shift.findFirst({
      where: { userId: payload!.userId, status: 'open' },
    });

    if (existingShift) {
      return errorResponse('لديك وردية مفتوحة بالفعل! لا يمكن فتح وردية جديدة.');
    }

    // 2. التحقق من اختيار الخزنة
    if (!cashRegisterId) {
      return errorResponse('يجب اختيار الخزنة المراد فتحها');
    }

    // 3. إنشاء الوردية وتحديث حالة الخزنة + صرف من الخزنة الرئيسية
    const newShift = await prisma.$transaction(async (tx) => {
      // إنشاء الوردية
      const shift = await tx.shift.create({
        data: {
          companyId: payload!.companyId,
          branchId: payload!.branchId || '',
          userId: payload!.userId,
          cashRegisterId: cashRegisterId,
          startCash: parseFloat(startCash || 0),
          startTime: new Date(),
          status: 'open',
        },
      });

      // تحديث الخزنة (ربطها بالمستخدم الحالي)
      const updatedRegister = await tx.cashRegister.update({
        where: { id: cashRegisterId },
        data: { userId: payload!.userId },
      });

      // === صرف تلقائي من الخزنة الرئيسية لو الخزنة المختارة كاشير ===
      const cashAmount = parseFloat(startCash || 0);
      if (cashAmount > 0 && updatedRegister.type === 'cashier' && updatedRegister.parentRegisterId) {
        const mainRegister = await tx.cashRegister.findFirst({
          where: {
            id: updatedRegister.parentRegisterId,
            companyId: payload!.companyId,
            type: 'main',
          },
        });

        if (mainRegister && Number(mainRegister.balance) >= cashAmount) {
          // خصم من الرئيسية
          await tx.cashRegister.update({
            where: { id: mainRegister.id },
            data: { balance: { decrement: cashAmount } },
          });

          // إضافة لكاشير
          await tx.cashRegister.update({
            where: { id: cashRegisterId },
            data: { balance: { increment: cashAmount } },
          });

          // تسجيل حركة الصرف
          await tx.cashRegisterMovement.create({
            data: {
              companyId: payload!.companyId,
              fromRegisterId: mainRegister.id,
              toRegisterId: cashRegisterId,
              type: 'disburse',
              amount: cashAmount,
              balanceAfter: Number(updatedRegister.balance) + cashAmount,
              description: `صرف لبدء الوردية - ${payload!.userId}`,
              referenceType: 'shift',
              referenceId: shift.id,
              createdBy: payload!.userId,
            },
          });
        }
      }

      return shift;
    });

    return successResponse(newShift, 'تم فتح الوردية بنجاح', 201);
  } catch (error) {
    console.error('خطأ في فتح الوردية:', error);
    return errorResponse('حدث خطأ أثناء فتح الوردية');
  }
}