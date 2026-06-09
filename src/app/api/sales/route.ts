// ============================================
// API المبيعات - جلب قائمة الفواتير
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

    if (searchParams.get('latest') === '1') {
      const sale = await prisma.sale.findFirst({
        where: {
          companyId: payload!.companyId,
          ...(payload!.branchId ? { branchId: payload!.branchId } : {}),
        },
        orderBy: { createdAt: 'desc' },
        include: {
          items: { orderBy: { createdAt: 'asc' } },
          payments: {
            include: { paymentMethod: { select: { id: true, name: true, type: true } } },
          },
          customer: { select: { id: true, name: true, phone: true } },
          user: { select: { fullName: true } },
          branch: { select: { name: true } },
        },
      });

      return successResponse(sale);
    }

    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const search = searchParams.get('search') || '';
    const shiftId = searchParams.get('shiftId') || '';
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {
      companyId: payload!.companyId,
    };

    if (shiftId) {
      where.shiftId = shiftId;
    }

    if (search) {
      where.OR = [
        { invoiceNumber: { contains: search, mode: 'insensitive' } },
        { customer: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    // لو طلب shiftId، نرفق payments مع paymentMethod
    const includePayments = !!shiftId;

    const includeFields: Record<string, unknown> = {
      customer: { select: { name: true } },
      user: { select: { fullName: true } },
      branch: { select: { name: true } },
    };

    if (includePayments) {
      includeFields.payments = {
        include: { paymentMethod: { select: { id: true, name: true, type: true } } },
      };
    } else {
      includeFields._count = { select: { items: true } };
    }

    const [sales, total] = await Promise.all([
      prisma.sale.findMany({
        where,
        include: includeFields,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.sale.count({ where }),
    ]);

    return successResponse({
      sales: sales.map((s) => ({
        ...s,
        totalAmount: Number(s.totalAmount),
        paidAmount: Number(s.paidAmount),
        remainingAmount: Number(s.remainingAmount),
      })),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('خطأ في جلب المبيعات:', error);
    return errorResponse('حدث خطأ أثناء جلب المبيعات');
  }
}
