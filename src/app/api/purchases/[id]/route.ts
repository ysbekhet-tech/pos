// ============================================
// API المشتريات - جلب تفاصيل فاتورة محددة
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
    const { id: purchaseId } = await context.params;

    const purchase = await prisma.purchase.findUnique({
      where: {
        id: purchaseId,
        companyId: payload!.companyId,
      },
      include: {
        supplier: { select: { id: true, name: true, phone: true } },
        user: { select: { fullName: true } },
        branch: { select: { name: true } },
        items: {
          include: {
            product: { select: { name: true, sku: true, unitType: true } }
          }
        },
        payments: {
          include: {
            paymentMethod: { select: { name: true, type: true } }
          },
          orderBy: { createdAt: 'desc' }
        }
      },
    });

    if (!purchase) {
      return errorResponse('الفاتورة غير موجودة', 404);
    }

    return successResponse({
      ...purchase,
      totalAmount: Number(purchase.totalAmount),
      subtotal: Number(purchase.subtotal),
      taxAmount: Number(purchase.taxAmount),
      discountAmount: Number(purchase.discountAmount),
      paidAmount: Number(purchase.paidAmount),
      remainingAmount: Number(purchase.remainingAmount),
      items: purchase.items.map(item => ({
        ...item,
        price: Number(item.price),
        total: Number(item.total)
      })),
      payments: purchase.payments.map(payment => ({
        ...payment,
        amount: Number(payment.amount)
      }))
    });
  } catch (error) {
    console.error('خطأ في جلب تفاصيل الفاتورة:', error);
    return errorResponse('حدث خطأ أثناء جلب تفاصيل الفاتورة');
  }
}
