// ============================================
// API كشف حساب المورد
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { id: supplierId } = await context.params;

    // جلب بيانات المورد
    const supplier = await prisma.supplier.findUnique({
      where: { id: supplierId, companyId: payload!.companyId },
    });

    if (!supplier) {
      return errorResponse('المورد غير موجود', 404);
    }

    // جلب حركات كشف الحساب
    const ledger = await prisma.supplierLedger.findMany({
      where: { supplierId, companyId: payload!.companyId },
      orderBy: { createdAt: 'desc' },
      take: 100, // يمكن إضافة Paginator لاحقاً
    });

    return successResponse({
      supplier: {
        id: supplier.id,
        name: supplier.name,
        phone: supplier.phone,
        balance: Number(supplier.balance),
        totalPurchases: Number(supplier.totalPurchases),
      },
      ledger: ledger.map(l => ({
        id: l.id,
        type: l.type,
        amount: Number(l.amount),
        balanceAfter: Number(l.balanceAfter),
        description: l.description,
        date: l.date,
        createdAt: l.createdAt,
      }))
    });
  } catch (error) {
    console.error('خطأ في جلب كشف حساب المورد:', error);
    return errorResponse('حدث خطأ أثناء جلب كشف الحساب');
  }
}

// ============================================
// تسجيل دفعة للمورد
// ============================================
export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { id: supplierId } = await context.params;
    const body = await request.json();
    const { amount, accountId, paymentMethodId, referenceNumber, notes } = body;

    if (!amount || amount <= 0) {
      return errorResponse('المبلغ غير صحيح');
    }

    if (!accountId) {
      return errorResponse('يرجى تحديد الخزينة/البنك المراد السحب منه');
    }

    const result = await prisma.$transaction(async (tx) => {
      // 1. جلب المورد والحساب المالي
      const supplier = await tx.supplier.findUnique({ where: { id: supplierId } });
      const account = await tx.financialAccount.findUnique({ where: { id: accountId } });

      if (!supplier) throw new Error('المورد غير موجود');
      if (!account) throw new Error('الحساب المالي غير موجود');
      if (Number(account.balance) < amount) throw new Error('الرصيد في الخزينة/البنك لا يكفي لإتمام عملية الدفع');

      // 2. تحديث رصيد المورد (تقليل المديونيات)
      const updatedSupplier = await tx.supplier.update({
        where: { id: supplierId },
        data: { balance: { decrement: amount } }
      });

      // 3. تحديث الخزينة/البنك
      await tx.financialAccount.update({
        where: { id: accountId },
        data: { balance: { decrement: amount } }
      });

      // 4. تسجيل كشف حساب المورد
      const ledgerEntry = await tx.supplierLedger.create({
        data: {
          companyId: payload!.companyId,
          supplierId,
          type: 'payment',
          amount,
          balanceAfter: Number(updatedSupplier.balance),
          description: notes || `دفعة من الحساب - ${account.name}`,
          referenceId: referenceNumber || null,
        }
      });

      // 5. تسجيل القيد في الأستاذ العام (الخزينة)
      await tx.financialTransaction.create({
        data: {
          companyId: payload!.companyId,
          accountId,
          type: 'withdrawal',
          amount,
          referenceType: 'supplier_payment',
          referenceId: ledgerEntry.id,
          description: `سداد للمورد: ${supplier.name} ${notes ? '- ' + notes : ''}`,
        }
      });

      // 6. إضافة عملية دفع مسجلة بشكل عام
      if (paymentMethodId) {
         await tx.payment.create({
           data: {
             companyId: payload!.companyId,
             paymentMethodId,
             amount,
             referenceNumber,
             notes: `دفعة للمورد ${supplier.name}`,
           }
         });
      }

      return ledgerEntry;
    });

    return successResponse(result, 'تم تسجيل الدفعة بنجاح', 201);
  } catch (error: any) {
    console.error('خطأ في سداد المورد:', error);
    return errorResponse(error.message || 'حدث خطأ أثناء السداد');
  }
}
