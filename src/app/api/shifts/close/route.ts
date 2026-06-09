import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

// ============================================
// POST: إغلاق الوردية (قفل الخزنة)
// ============================================
export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { endCash } = body; // المبلغ الفعلي اللي عده الكاشير

    // 1. إيجاد الوردية المفتوحة مع كل تفاصيل المبيعات
    const activeShift = await prisma.shift.findFirst({
      where: {
        userId: payload!.userId,
        status: 'open',
      },
      include: {
        sales: {
          where: { status: 'completed' }, // المبيعات المكتملة بس
          include: {
            payments: {
              include: { paymentMethod: true },
            },
          },
        },
        cashRegister: true,
      },
    });

    if (!activeShift) {
      return errorResponse('لا توجد وردية مفتوحة حالياً');
    }

    // 2. حساب ملخص المبيعات (تجميع حسب طريقة الدفع)
    const salesSummary: Record<string, number> = {};
    let totalSales = 0;

    activeShift.sales.forEach((sale) => {
      sale.payments.forEach((payment) => {
        const methodName = payment.paymentMethod.name;
        if (!salesSummary[methodName]) salesSummary[methodName] = 0;
        salesSummary[methodName] += Number(payment.amount);
        totalSales += Number(payment.amount);
      });
    });

    // 3. حساب التوقعات النقدية
    // المتوقع = البدل (startCash) + مبيعات النقدي فقط
    const cashSales = salesSummary['نقدي'] || salesSummary['Cash'] || 0;

let totalExpenses = 0;
if (activeShift.cashRegisterId) {
  const expenseMovements = await prisma.cashRegisterMovement.findMany({
    where: {
      fromRegisterId: activeShift.cashRegisterId,
      type: 'expense',
      referenceType: 'expense',
      createdAt: { gte: activeShift.startTime },
    },
    select: { amount: true },
  });
  totalExpenses = expenseMovements.reduce((sum, m) => sum + Number(m.amount), 0);
}

const expectedCash = Number(activeShift.startCash) + cashSales - totalExpenses;

    // 4. حساب الفرق (العجز أو الزيادة)
    const actualCash = parseFloat(endCash);
    const difference = actualCash - expectedCash;

      // 5. تحديث الوردية وإغلاقها + تحصيل تلقائي من خزنة الكاشير للخزنة الرئيسية
      const closedShift = await prisma.$transaction(async (tx: any) => {
        const shift = await tx.shift.update({
          where: { id: activeShift.id },
          data: {
            status: 'closed',
            endTime: new Date(),
            endCash: actualCash,
            expectedCash: expectedCash,
            difference: difference,
            salesSummary: salesSummary, // تخزين الملخص
          },
        });

        // === تحصيل تلقائي من خزنة الكاشير للخزنة الرئيسية ===
        if (activeShift.cashRegisterId) {
          const cashierRegister = await tx.cashRegister.findUnique({
            where: { id: activeShift.cashRegisterId },
          });

          if (cashierRegister && cashierRegister.type === 'cashier' && cashierRegister.parentRegisterId) {
            // المبلغ المطلوب تحصيله = رصيد الكاشير الحالي
            const collectAmount = Number(cashierRegister.balance);

            if (collectAmount > 0) {
              const mainRegister = await tx.cashRegister.findFirst({
                where: {
                  id: cashierRegister.parentRegisterId,
                  companyId: payload!.companyId,
                  type: 'main',
                },
              });

              if (mainRegister) {
                // خصم من الكاشير
                await tx.cashRegister.update({
                  where: { id: activeShift.cashRegisterId },
                  data: { balance: { decrement: collectAmount } },
                });

                // إضافة للخزنة الرئيسية
                await tx.cashRegister.update({
                  where: { id: mainRegister.id },
                  data: { balance: { increment: collectAmount } },
                });

                // تسجيل حركة التحصيل
                await tx.cashRegisterMovement.create({
                  data: {
                    companyId: payload!.companyId,
                    fromRegisterId: activeShift.cashRegisterId,
                    toRegisterId: mainRegister.id,
                    type: 'collect',
                    amount: collectAmount,
                    balanceAfter: Number(mainRegister.balance) + collectAmount,
                    description: `تحصيل من وردية مغلقة (فرق: ${difference.toFixed(2)} ج.م)`,
                    referenceType: 'shift',
                    referenceId: shift.id,
                    createdBy: payload!.userId,
                  },
                });
              }
            }
          }

          // فك الارتباط بين الخزنة والمستخدم (تصفير الخزنة)
          await tx.cashRegister.update({
            where: { id: activeShift.cashRegisterId },
            data: { userId: null },
          });
        }

        return shift;
      });

    // 6. إرسال التقرير النهائي للواجهة
    return successResponse({
      shift: closedShift,
      report: {
        startCash: Number(activeShift.startCash),
        cashSales: cashSales,
        expectedCash: expectedCash,
        actualCash: actualCash,
        difference: difference,
        totalExpenses: totalExpenses,
      totalSales: totalSales,
      details: salesSummary,
      },
    }, 'تم إغلاق الوردية بنجاح');

  } catch (error) {
    console.error('خطأ في إغلاق الوردية:', error);
    return errorResponse('حدث خطأ أثناء إغلاق الوردية');
  }
}