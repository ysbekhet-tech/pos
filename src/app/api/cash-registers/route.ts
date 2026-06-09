// ============================================
// API جلب الخزائن (متوافق مع POS والشارع)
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
    const type = searchParams.get('type') || '';

    const where: Record<string, unknown> = {
      companyId: payload!.companyId,
      isActive: true,
    };

    // فلترة حسب النوع لو محدد
    if (type === 'main') {
      where.type = 'main';
    } else if (type === 'cashier') {
      where.type = 'cashier';
    }

    const registers = await prisma.cashRegister.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true } },
        user: { select: { id: true, fullName: true } },
        parentRegister: { select: { id: true, name: true } },
      },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });

    return successResponse(registers);
  } catch (error) {
    console.error('خطأ في جلب الخزائن:', error);
    return errorResponse('حدث خطأ أثناء جلب الخزائن');
  }
}