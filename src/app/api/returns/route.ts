// ============================================
// API المرتجعات - جلب قائمة الحركات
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
    const limit = parseInt(searchParams.get('limit') || '20');
    const search = searchParams.get('search') || '';
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {
      companyId: payload!.companyId,
    };

    if (search) {
      where.OR = [
        { returnNumber: { contains: search, mode: 'insensitive' } },
        { referenceId: { contains: search, mode: 'insensitive' } },
        { customer: { name: { contains: search, mode: 'insensitive' } } },
        { supplier: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [returns, total] = await Promise.all([
      prisma.return.findMany({
        where,
        include: {
          customer: { select: { name: true } },
          supplier: { select: { name: true } },
          user: { select: { fullName: true } },
          branch: { select: { name: true } },
          items: {
            select: {
              id: true,
              productName: true,
              quantity: true,
              price: true,
              total: true,
            },
          },
          _count: { select: { items: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.return.count({ where }),
    ]);

    // جلب رقم الفاتورة الأصلية لكل مرتجع
    const returnsWithInvoice = await Promise.all(
      returns.map(async (ret) => {
        let invoiceNumber: string | null = null;
        try {
          if (ret.type.includes('sale')) {
            const sale = await prisma.sale.findUnique({
              where: { id: ret.referenceId },
              select: { invoiceNumber: true },
            });
            invoiceNumber = sale?.invoiceNumber || null;
          } else {
            const purchase = await prisma.purchase.findUnique({
              where: { id: ret.referenceId },
              select: { invoiceNumber: true },
            });
            invoiceNumber = purchase?.invoiceNumber || null;
          }
        } catch { /* تجاهل */ }

        return {
          ...ret,
          totalAmount: Number(ret.totalAmount),
          refundAmount: Number(ret.refundAmount),
          items: ret.items.map((item) => ({
            ...item,
            price: Number(item.price),
            total: Number(item.total),
          })),
          invoiceNumber: invoiceNumber || ret.referenceId,
        };
      })
    );

    return successResponse({
      returns: returnsWithInvoice,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('خطأ في جلب المرتجعات:', error);
    return errorResponse('حدث خطأ أثناء جلب المرتجعات');
  }
}
