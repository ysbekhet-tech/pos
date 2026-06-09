// ============================================
// جلب تفاصيل فاتورة بيع واحدة
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse, notFoundResponse } from '@/lib/utils/response';
import { saleDetailInclude } from '@/lib/sales/helpers';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { id } = await context.params;

    const sale = await prisma.sale.findFirst({
      where: { id, companyId: payload!.companyId },
      include: saleDetailInclude,
    });

    if (!sale) return notFoundResponse('الفاتورة غير موجودة');

    return successResponse(sale);
  } catch (error) {
    console.error('خطأ في جلب الفاتورة:', error);
    return errorResponse('حدث خطأ أثناء جلب الفاتورة');
  }
}
