// ============================================
// API الكود التالي للمورد
// GET /api/suppliers/next-code
// يرجع الكود التالي: SUP-001, SUP-002, ...
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const count = await prisma.supplier.count({
      where: { companyId: payload!.companyId },
    });

    const nextCode = `SUP-${String(count + 1).padStart(3, '0')}`;

    return successResponse({ code: nextCode });
  } catch (error) {
    console.error('خطأ في جلب الكود التالي:', error);
    return errorResponse('حدث خطأ أثناء جلب الكود التالي');
  }
}
