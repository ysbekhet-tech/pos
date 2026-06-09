// ============================================
// API إدارة الخزائن
// جلب كل الخزائن مع العلاقات + إنشاء خزنة جديدة
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

// ============================================
// GET: جلب كل الخزائن مع الشجرة الهرمية
// ============================================
export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || ''; // "main" أو "cashier" أو ""

    const where: Record<string, unknown> = {
      companyId: payload!.companyId,
      isActive: true,
    };

    if (type && (type === 'main' || type === 'cashier')) {
      where.type = type;
    }

    const registers = await prisma.cashRegister.findMany({
      where,
      include: {
        branch: { select: { id: true, name: true } },
        user: { select: { id: true, fullName: true } },
        parentRegister: { select: { id: true, name: true } },
        childRegisters: {
          select: { id: true, name: true, balance: true, userId: true },
          where: { isActive: true },
        },
        _count: {
          select: {
            shifts: { where: { status: 'open' } },
            fromMovements: true,
            toMovements: true,
          },
        },
      },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });

    // حساب الإجماليات
    const totalMainBalance = registers
      .filter((r) => r.type === 'main')
      .reduce((sum, r) => sum + Number(r.balance), 0);

    const totalCashierBalance = registers
      .filter((r) => r.type === 'cashier')
      .reduce((sum, r) => sum + Number(r.balance), 0);

    return successResponse({
      registers,
      summary: {
        totalRegisters: registers.length,
        mainRegisters: registers.filter((r) => r.type === 'main').length,
        cashierRegisters: registers.filter((r) => r.type === 'cashier').length,
        totalMainBalance,
        totalCashierBalance,
        totalBalance: totalMainBalance + totalCashierBalance,
      },
    });
  } catch (error) {
    console.error('خطأ في جلب الخزائن:', error);
    return errorResponse('حدث خطأ أثناء جلب الخزائن');
  }
}

// ============================================
// POST: إنشاء خزنة جديدة
// ============================================
export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { name, type, parentRegisterId, branchId, initialBalance } = body;

    // التحقق من الاسم
    if (!name || !name.trim()) {
      return errorResponse('اسم الخزنة مطلوب');
    }

    // التحقق من النوع
    const registerType = type || 'cashier';
    if (registerType !== 'main' && registerType !== 'cashier') {
      return errorResponse('نوع الخزنة غير صحيح (main أو cashier)');
    }

    // لو خزنة كاشير، لازم يكون فيها خزنة رئيسية
    if (registerType === 'cashier' && !parentRegisterId) {
      return errorResponse('خزنة الكاشير لازم تكون مربوطة بخزنة رئيسية');
    }

    // التحقق من وجود الخزنة الرئيسية
    if (parentRegisterId) {
      const parentRegister = await prisma.cashRegister.findFirst({
        where: {
          id: parentRegisterId,
          companyId: payload!.companyId,
          type: 'main',
        },
      });

      if (!parentRegister) {
        return errorResponse('الخزنة الرئيسية غير موجودة');
      }
    }

    // التحقق من عدم تكرار الاسم
    const existing = await prisma.cashRegister.findFirst({
      where: {
        companyId: payload!.companyId,
        name: name.trim(),
      },
    });

    if (existing) {
      return errorResponse('يوجد خزنة بنفس الاسم بالفعل');
    }

    // إنشاء الخزنة
    const newRegister = await prisma.cashRegister.create({
      data: {
        companyId: payload!.companyId,
        branchId: branchId || payload!.branchId || null,
        name: name.trim(),
        type: registerType,
        parentRegisterId: registerType === 'cashier' ? parentRegisterId : null,
        balance: parseFloat(initialBalance) || 0,
      },
      include: {
        branch: { select: { id: true, name: true } },
        parentRegister: { select: { id: true, name: true } },
      },
    });

    // لو فيه رصيد افتتاحي وعندنا خزنة رئيسية، نسجل حركة
    if (initialBalance && parseFloat(initialBalance) > 0 && parentRegisterId) {
      const parent = await prisma.cashRegister.findUnique({
        where: { id: parentRegisterId },
      });

      if (parent) {
        await prisma.$transaction(async (tx) => {
          // خصم من الخزنة الرئيسية
          await tx.cashRegister.update({
            where: { id: parentRegisterId },
            data: { balance: { decrement: parseFloat(initialBalance) } },
          });

          // إضافة للخزنة الجديدة
          await tx.cashRegister.update({
            where: { id: newRegister.id },
            data: { balance: { increment: parseFloat(initialBalance) } },
          });

          // تسجيل الحركة
          await tx.cashRegisterMovement.create({
            data: {
              companyId: payload!.companyId,
              fromRegisterId: parentRegisterId,
              toRegisterId: newRegister.id,
              type: 'disburse',
              amount: parseFloat(initialBalance),
              balanceAfter: parseFloat(initialBalance),
              description: `إنشاء خزنة "${name.trim()}" برصيد افتتاحي`,
              referenceType: 'manual',
              createdBy: payload!.userId,
            },
          });
        });
      }
    }

    return successResponse(newRegister, 'تم إنشاء الخزنة بنجاح', 201);
  } catch (error) {
    console.error('خطأ في إنشاء الخزنة:', error);
    return errorResponse('حدث خطأ أثناء إنشاء الخزنة');
  }
}