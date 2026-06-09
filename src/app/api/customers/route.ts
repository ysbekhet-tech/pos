// ============================================
// API العملاء - جلب قائمة العملاء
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
        { name: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [customers, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        orderBy: { name: 'asc' },
        skip,
        take: limit,
      }),
      prisma.customer.count({ where }),
    ]);

    return successResponse({
      customers: customers.map((c) => ({
        ...c,
        balance: Number(c.balance),
        totalPurchases: Number(c.totalPurchases),
      })),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('خطأ في جلب العملاء:', error);
    return errorResponse('حدث خطأ أثناء جلب العملاء');
  }
}

export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { name, phone, email, address } = body;

    if (!name) {
      return errorResponse('اسم العميل مطلوب');
    }

    const newCustomer = await prisma.customer.create({
      data: {
        companyId: payload!.companyId,
        name,
        phone,
        email,
        address,
      },
    });

    return successResponse(newCustomer, 'تمت إضافة العميل بنجاح', 201);
  } catch (error) {
    console.error('خطأ في إضافة العميل:', error);
    return errorResponse('حدث خطأ أثناء إضافة العميل');
  }
}
