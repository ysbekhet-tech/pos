// ============================================
// API المصروفات (مع الربط بالخزينة)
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
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const skip = (page - 1) * limit;
const registerId = searchParams.get('registerId') || undefined;
const dateFrom = searchParams.get('dateFrom') || undefined;
const dateTo = searchParams.get('dateTo') || undefined;

const where: any = {
  companyId: payload!.companyId,
  branchId: payload!.branchId || undefined,
};

if (registerId) {
  const movements = await prisma.cashRegisterMovement.findMany({
    where: { fromRegisterId: registerId, type: 'expense', referenceType: 'expense' },
    select: { referenceId: true },
  });y
  where.id = { in: movements.map((m) => m.referenceId).filter(Boolean) as string[] };
}

const [expenses, total] = await Promise.all([
  prisma.expense.findMany({
    where,
    orderBy: { expenseDate: 'desc' },
    skip,
    take: limit,
  }),
  prisma.expense.count({ where }),
]);

    return successResponse({
      expenses: expenses.map(e => ({ ...e, amount: Number(e.amount) })),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('خطأ في جلب المصروفات:', error);
    return errorResponse('حدث خطأ أثناء جلب المصروفات');
  }
}

export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { amount, description, expenseDate, accountId, registerId, receiptNumber } = body;

    if (!amount || amount <= 0 || !description) {
      return errorResponse('بيانات المصروف غير مكتملة');
    }

    if (!accountId && !registerId) {
      return errorResponse('يجب اختيار مصدر الدفع (خزنة أو حساب بنكي)');
    }

    const result = await prisma.$transaction(async (tx) => {
      // 1. تسجيل المصروف
      const expense = await tx.expense.create({
        data: {
          companyId: payload!.companyId,
          branchId: payload!.branchId,
          userId: payload!.userId,
          amount,
          description,
          expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
          paymentMethod: registerId ? 'CashRegister' : 'Treasury',
          receiptNumber,
        }
      });

      // 2. خصم المبلغ من المصدر المختار
      if (registerId) {
        // خصم من خزنة (CashRegister)
        const register = await tx.cashRegister.findUnique({ where: { id: registerId } });
        if (!register) throw new Error('الخزنة غير موجودة');
        if (Number(register.balance) < amount) throw new Error(`لا يوجد رصيد كافي في "${register.name}" لإتمام المصروف`);

        await tx.cashRegister.update({
          where: { id: registerId },
          data: { balance: { decrement: amount } }
        });

        // تسجيل حركة الخزينة
        await tx.cashRegisterMovement.create({
          data: {
            companyId: payload!.companyId,
            fromRegisterId: registerId,
            type: 'expense',
            amount,
            balanceAfter: Number(register.balance) - amount,
            description: `مصروف: ${description}`,
            referenceType: 'expense',
            referenceId: expense.id,
            createdBy: payload!.userId,
          }
        });
      } else if (accountId) {
        // خصم من حساب بنكي/محفظة (FinancialAccount)
        const account = await tx.financialAccount.findUnique({ where: { id: accountId } });
        if (!account) throw new Error('الحساب المالي غير موجود');
        if (Number(account.balance) < amount) throw new Error('لا يوجد رصيد كافي في هذا الحساب لإتمام المصروف');

        await tx.financialAccount.update({
          where: { id: accountId },
          data: { balance: { decrement: amount } }
        });

        // تسجيل قيد مالي
        await tx.financialTransaction.create({
          data: {
            companyId: payload!.companyId,
            accountId,
            type: 'withdrawal',
            amount,
            referenceType: 'expense',
            referenceId: expense.id,
            description: `مصروف: ${description}`,
          }
        });
      }

      return expense;
    });

    return successResponse(
      { ...result, amount: Number(result.amount) },
      'تم تسجيل المصروف وخصمه من الخزينة بنجاح',
      201
    );
  } catch (error: any) {
    console.error('خطأ في تسجيل المصروف:', error);
    return errorResponse(error.message || 'حدث خطأ أثناء تسجيل المصروف');
  }
}
