// ============================================
// API الحركات المالية (قيود اليومية المبسطة)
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
    const accountId = searchParams.get('accountId');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const skip = (page - 1) * limit;

    const where: any = { companyId: payload!.companyId };
    if (accountId) {
      where.accountId = accountId;
    }

    const [transactions, total] = await Promise.all([
      prisma.financialTransaction.findMany({
        where,
        include: {
          account: { select: { name: true, type: true } }
        },
        orderBy: { transactionDate: 'desc' },
        skip,
        take: limit,
      }),
      prisma.financialTransaction.count({ where }),
    ]);

    return successResponse({
      transactions: transactions.map(t => ({
        ...t,
        amount: Number(t.amount)
      })),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('خطأ في جلب الحركات المالية:', error);
    return errorResponse('حدث خطأ أثناء جلب الحركات المالية');
  }
}

export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { accountId, type, amount, description } = body;

    if (!accountId || !type || !amount || amount <= 0) {
      return errorResponse('بيانات الحركة غير مكتملة أو المبلغ غير صحيح');
    }

    if (type !== 'deposit' && type !== 'withdrawal') {
      return errorResponse('نوع الحركة يجب أن يكون إيداع أو سحب');
    }

    // التنفيذ كمعاملة (Transaction) لضمان تحديث الرصيد وتسجيل الحركة معاً
    const result = await prisma.$transaction(async (tx) => {
      // التحقق من الحساب
      const account = await tx.financialAccount.findUnique({
        where: { id: accountId }
      });

      if (!account || account.companyId !== payload!.companyId) {
        throw new Error('الحساب غير موجود');
      }

      // التحقق من الرصيد في حالة السحب
      if (type === 'withdrawal' && Number(account.balance) < amount) {
        throw new Error('الرصيد غير كافٍ لإتمام العملية');
      }

      // 1. تسجيل الحركة
      const transaction = await tx.financialTransaction.create({
        data: {
          companyId: payload!.companyId,
          accountId,
          type,
          amount,
          referenceType: 'manual', // حركة يدوية
          description,
        }
      });

      // 2. تحديث رصيد الحساب
      await tx.financialAccount.update({
        where: { id: accountId },
        data: {
          balance: type === 'deposit' 
            ? { increment: amount } 
            : { decrement: amount }
        }
      });

      return transaction;
    });

    return successResponse({
      ...result,
      amount: Number(result.amount)
    }, 'تم تسجيل الحركة المالية بنجاح', 201);
  } catch (error: any) {
    console.error('خطأ في تسجيل الحركة:', error);
    return errorResponse(error.message || 'حدث خطأ أثناء تسجيل الحركة');
  }
}
