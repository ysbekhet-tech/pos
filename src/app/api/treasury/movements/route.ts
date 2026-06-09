// ============================================
// API جلب حركات الخزائن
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
    const limit = parseInt(searchParams.get('limit') || '50');
    const type = searchParams.get('type') || ''; // disburse, collect, transfer, sale, expense
    const registerId = searchParams.get('registerId') || '';
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {
      companyId: payload!.companyId,
    };

    // فلترة حسب النوع
    if (type) {
      where.type = type;
    }

    // فلترة حسب الخزنة (كمصدر أو وجهة)
    if (registerId) {
      where.OR = [
        { fromRegisterId: registerId },
        { toRegisterId: registerId },
      ];
    }

    const [movements, total] = await Promise.all([
      prisma.cashRegisterMovement.findMany({
        where,
        include: {
          fromRegister: { select: { id: true, name: true, type: true } },
          toRegister: { select: { id: true, name: true, type: true } },
          creator: { select: { fullName: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.cashRegisterMovement.count({ where }),
    ]);

    return successResponse({
      movements,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('خطأ في جلب الحركات:', error);
    return errorResponse('حدث خطأ أثناء جلب الحركات');
  }
}