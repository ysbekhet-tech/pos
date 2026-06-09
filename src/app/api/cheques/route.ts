// ============================================
// API الشيكات — جلب وإنشاء الشيكات
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

// GET: جلب قائمة الشيكات مع pagination وفلتر status
export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const status = searchParams.get('status') || '';
    const type = searchParams.get('type') || '';
    const search = searchParams.get('search') || '';
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {
      companyId: payload!.companyId,
    };

    if (status) where.status = status;
    if (type) where.type = type;
    if (search) {
      where.OR = [
        { chequeNumber: { contains: search, mode: 'insensitive' } },
        { bankName: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [cheques, total] = await Promise.all([
      prisma.cheque.findMany({
        where,
        include: {
          account: { select: { id: true, name: true } },
        },
        orderBy: { dueDate: 'asc' },
        skip,
        take: limit,
      }),
      prisma.cheque.count({ where }),
    ]);

    return successResponse({
      cheques: cheques.map((c) => ({
        ...c,
        amount: Number(c.amount),
      })),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('خطأ في جلب الشيكات:', error);
    return errorResponse('حدث خطأ أثناء جلب الشيكات');
  }
}

// POST: إنشاء شيك جديد
export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { chequeNumber, bankName, amount, dueDate, type, accountId, notes, referenceType, referenceId } = body;

    // التحقق من الحقول المطلوبة
    if (!chequeNumber?.trim()) return errorResponse('رقم الشيك مطلوب');
    if (!bankName?.trim()) return errorResponse('اسم البنك مطلوب');
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0) return errorResponse('المبلغ غير صحيح');
    if (!dueDate) return errorResponse('تاريخ الاستحقاق مطلوب');
    if (!type || !['received', 'issued'].includes(type)) return errorResponse('نوع الشيك غير صحيح');

    const cheque = await prisma.cheque.create({
      data: {
        companyId: payload!.companyId,
        chequeNumber: chequeNumber.trim(),
        bankName: bankName.trim(),
        amount: Number(amount),
        dueDate: new Date(dueDate),
        type,
        status: 'pending',
        accountId: accountId || null,
        notes: notes?.trim() || null,
        referenceType: referenceType || null,
        referenceId: referenceId || null,
      },
    });

    return successResponse({ ...cheque, amount: Number(cheque.amount) }, 'تم إضافة الشيك بنجاح', 201);
  } catch (error) {
    console.error('خطأ في إنشاء الشيك:', error);
    return errorResponse('حدث خطأ أثناء إضافة الشيك');
  }
}

// PUT: تحديث حالة شيك
export async function PUT(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { id, status } = body;

    if (!id) return errorResponse('يرجى تحديد الشيك');
    if (!status || !['pending', 'cleared', 'bounced', 'cancelled'].includes(status)) {
      return errorResponse('الحالة غير صحيحة');
    }

    const cheque = await prisma.cheque.findFirst({
      where: { id, companyId: payload!.companyId },
    });

    if (!cheque) return errorResponse('الشيك غير موجود', 404);

    const updated = await prisma.cheque.update({
      where: { id },
      data: { status },
    });

    return successResponse({ ...updated, amount: Number(updated.amount) }, 'تم تحديث حالة الشيك بنجاح');
  } catch (error) {
    console.error('خطأ في تحديث الشيك:', error);
    return errorResponse('حدث خطأ أثناء تحديث الشيك');
  }
}
