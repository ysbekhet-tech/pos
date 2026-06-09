// ============================================
// API زيادة رأس المال
// إيداع مبلغ في الخزنة كرأس مال إضافي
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
    const { amount, accountId, description } = body;

    // التحقق من المدخلات
    if (!amount || parseFloat(amount) <= 0) {
      return errorResponse('المبلغ يجب أن يكون أكبر من صفر');
    }

    const capitalAmount = parseFloat(amount);

    // تنفيذ عملية زيادة رأس المال
    const result = await prisma.$transaction(async (tx) => {
      // 1. إيجاد أو إنشاء حساب رأس المال
      let capitalAccount = await tx.financialAccount.findFirst({
        where: {
          companyId: payload!.companyId,
          type: 'capital',
          isActive: true,
        },
      });

      if (!capitalAccount) {
        capitalAccount = await tx.financialAccount.create({
          data: {
            companyId: payload!.companyId,
            branchId: payload!.branchId || null,
            name: 'رأس المال',
            type: 'capital',
            accountNumber: 'CAP-001',
            balance: 0,
          },
        });
      }

      // 2. تحديث رصيد حساب رأس المال
      const updatedCapital = await tx.financialAccount.update({
        where: { id: capitalAccount.id },
        data: { balance: { increment: capitalAmount } },
      });

      // 3. إذا تم تحديد حساب (خزنة/بنك)، زود رصيده كمان
      let targetAccount = null;
      if (accountId) {
        targetAccount = await tx.financialAccount.findFirst({
          where: {
            id: accountId,
            companyId: payload!.companyId,
            isActive: true,
            type: { in: ['cash', 'bank', 'mobile_wallet'] },
          },
        });

        if (!targetAccount) {
          throw new Error('الحساب المستهدف غير موجود أو غير صالح');
        }

        await tx.financialAccount.update({
          where: { id: accountId },
          data: { balance: { increment: capitalAmount } },
        });
      }

      // 4. تسجيل حركة مالية لرأس المال
      await tx.financialTransaction.create({
        data: {
          companyId: payload!.companyId,
          accountId: capitalAccount.id,
          type: 'capital_increase',
          amount: capitalAmount,
          referenceType: 'capital',
          description: description || `زيادة رأس المال بمبلغ ${capitalAmount.toFixed(2)} ج.م`,
        },
      });

      // 5. إذا تم تحديد حساب مستهدف، سجل حركة إيداع فيه
      if (targetAccount) {
        await tx.financialTransaction.create({
          data: {
            companyId: payload!.companyId,
            accountId: targetAccount.id,
            type: 'deposit',
            amount: capitalAmount,
            referenceType: 'capital',
            referenceId: capitalAccount.id,
            description: `إيداع رأس المال في ${targetAccount.name}`,
          },
        });

        // 6. سجل في audit log
        await tx.auditLog.create({
          data: {
            companyId: payload!.companyId,
            userId: payload!.userId,
            action: 'create',
            module: 'treasury',
            entityId: capitalAccount.id,
            entityType: 'capital',
            details: {
              type: 'capital_increase',
              amount: capitalAmount,
              targetAccount: targetAccount.name,
              description: description || null,
            },
          },
        });
      }

      return {
        capitalAccount: {
          id: updatedCapital.id,
          name: updatedCapital.name,
          balance: Number(updatedCapital.balance),
        },
        targetAccount: targetAccount ? {
          id: targetAccount.id,
          name: targetAccount.name,
          type: targetAccount.type,
          balance: Number(targetAccount.balance) + capitalAmount,
        } : null,
        amount: capitalAmount,
      };
    });

    return successResponse(
      result,
      `✅ تم زيادة رأس المال بمبلغ ${capitalAmount.toFixed(2)} ج.م بنجاح`
    );
  } catch (error: unknown) {
    console.error('خطأ في زيادة رأس المال:', error);
    const message = error instanceof Error ? error.message : 'حدث خطأ أثناء زيادة رأس المال';
    return errorResponse(message, 500);
  }
}

export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    // جلب حساب رأس المال
    const capitalAccount = await prisma.financialAccount.findFirst({
      where: {
        companyId: payload!.companyId,
        type: 'capital',
        isActive: true,
      },
    });

    // جلب إجمالي رأس المال من كل الشركات (للمستخدمين المتعددين)
    const totalCapital = capitalAccount ? Number(capitalAccount.balance) : 0;

    // جلب آخر 10 حركات لرأس المال
    const recentTransactions = await prisma.financialTransaction.findMany({
      where: {
        companyId: payload!.companyId,
        type: 'capital_increase',
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    return successResponse({
      capitalAccount: capitalAccount ? {
        id: capitalAccount.id,
        name: capitalAccount.name,
        balance: Number(capitalAccount.balance),
        createdAt: capitalAccount.createdAt,
      } : null,
      totalCapital,
      recentTransactions: recentTransactions.map(t => ({
        ...t,
        amount: Number(t.amount),
      })),
    });
  } catch (error) {
    console.error('خطأ في جلب بيانات رأس المال:', error);
    return errorResponse('حدث خطأ أثناء جلب بيانات رأس المال', 500);
  }
}