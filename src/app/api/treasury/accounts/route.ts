// ============================================
// API الخزائن والحسابات المالية (Treasury)
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const accounts = await prisma.financialAccount.findMany({
      where: { companyId: payload!.companyId },
      orderBy: { createdAt: 'asc' },
    });

    return successResponse({
      accounts: accounts.map(acc => ({
        ...acc,
        balance: Number(acc.balance)
      }))
    });
  } catch (error) {
    console.error('خطأ في جلب الحسابات المالية:', error);
    return errorResponse('حدث خطأ أثناء جلب الحسابات المالية');
  }
}

export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { name, type, accountNumber, initialBalance } = body;

    if (!name || !type) {
      return errorResponse('اسم ونوع الحساب مطلوبان');
    }

    // إنشاء الحساب المالي
    const result = await prisma.$transaction(async (tx) => {
      const account = await tx.financialAccount.create({
        data: {
          companyId: payload!.companyId,
          branchId: payload!.branchId,
          name,
          type, // cash, bank, mobile_wallet
          accountNumber,
          balance: initialBalance || 0,
        },
      });

      // إذا كان هناك رصيد افتتاحي، سجل حركة مالية
      if (initialBalance && Number(initialBalance) > 0) {
        await tx.financialTransaction.create({
          data: {
            companyId: payload!.companyId,
            accountId: account.id,
            type: 'deposit',
            amount: Number(initialBalance),
            referenceType: 'opening_balance',
            description: 'رصيد افتتاحي',
          },
        });
      }

      return account;
    });

    return successResponse({
      ...result,
      balance: Number(result.balance)
    }, 'تم إنشاء الحساب بنجاح', 201);
  } catch (error) {
    console.error('خطأ في إنشاء الحساب المالي:', error);
    return errorResponse('حدث خطأ أثناء إنشاء الحساب المالي');
  }
}
