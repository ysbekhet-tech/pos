// ============================================
// API السلف (مع ربط الخزينة عند الموافقة)
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { verifyToken, extractTokenFromHeader } from '@/lib/auth/jwt';
import { successResponse, errorResponse } from '@/lib/utils/response';

export async function GET(req: NextRequest) {
  try {
    const token = extractTokenFromHeader(req.headers.get('authorization'));
    if (!token) return errorResponse('غير مصرح', 401);
    const payload = verifyToken(token);
    if (!payload) return errorResponse('غير مصرح', 401);

    const { searchParams } = new URL(req.url);
    const employeeId = searchParams.get('employeeId');
    const status = searchParams.get('status');

    const advances = await prisma.salaryAdvance.findMany({
      where: {
        companyId: payload.companyId,
        ...(employeeId ? { employeeId } : {}),
        ...(status ? { status } : {}),
      },
      include: {
        employee: {
          select: {
            id: true,
            fullName: true,
            employeeNumber: true,
            position: true,
            department: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return successResponse(
      advances.map((a) => ({
        ...a,
        amount: Number(a.amount),
        remainingAmount: Number(a.remainingAmount),
        monthlyDeduction: Number(a.monthlyDeduction),
      }))
    );
  } catch (error) {
    console.error('GET /api/salary-advances error:', error);
    return errorResponse('حدث خطأ في جلب السلف', 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const token = extractTokenFromHeader(req.headers.get('authorization'));
    if (!token) return errorResponse('غير مصرح', 401);
    const payload = verifyToken(token);
    if (!payload) return errorResponse('غير مصرح', 401);

    const body = await req.json();
    const { employeeId, amount, monthlyDeduction, notes } = body;

    if (!employeeId || !amount || !monthlyDeduction) {
      return errorResponse('الموظف والمبلغ وقسط الخصم الشهري مطلوبين', 400);
    }

    if (amount <= 0 || monthlyDeduction <= 0) {
      return errorResponse('المبلغ وقسط الخصم يجب أن يكونا أكبر من صفر', 400);
    }

    if (monthlyDeduction > amount) {
      return errorResponse('قسط الخصم الشهري لا يمكن أن يكون أكبر من مبلغ السلفة', 400);
    }

    // التحقق من أن الموظف موجود ونشط
    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, companyId: payload.companyId, isActive: true },
    });
    if (!employee) return errorResponse('الموظف غير موجود أو غير نشط', 404);

    const advance = await prisma.salaryAdvance.create({
      data: {
        companyId: payload.companyId,
        employeeId,
        amount,
        remainingAmount: amount,
        monthlyDeduction,
        status: 'pending',
        requestDate: new Date(),
        notes: notes || null,
      },
      include: {
        employee: { select: { id: true, fullName: true, employeeNumber: true } },
      },
    });

    return successResponse(
      { ...advance, amount: Number(advance.amount), remainingAmount: Number(advance.remainingAmount), monthlyDeduction: Number(advance.monthlyDeduction) },
      'تم تقديم طلب السلفة بنجاح',
      201
    );
  } catch (error) {
    console.error('POST /api/salary-advances error:', error);
    return errorResponse('حدث خطأ في تقديم طلب السلفة', 500);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const token = extractTokenFromHeader(req.headers.get('authorization'));
    if (!token) return errorResponse('غير مصرح', 401);
    const payload = verifyToken(token);
    if (!payload) return errorResponse('غير مصرح', 401);

    const body = await req.json();
    const { id, action, accountId } = body; // action: 'approve' | 'reject'

    if (!id || !action) return errorResponse('المعرف ونوع الإجراء مطلوبان', 400);

    const existing = await prisma.salaryAdvance.findFirst({
      where: { id, companyId: payload.companyId },
      include: { employee: { select: { id: true, fullName: true } } },
    });
    if (!existing) return errorResponse('السلفة غير موجودة', 404);
    if (existing.status !== 'pending') return errorResponse('لا يمكن تعديل سلفة تم البت فيها', 400);

    if (action === 'reject') {
      const advance = await prisma.salaryAdvance.update({
        where: { id },
        data: { status: 'rejected' },
        include: { employee: { select: { id: true, fullName: true, employeeNumber: true } } },
      });
      return successResponse(advance, 'تم رفض طلب السلفة');
    }

    if (action === 'approve') {
      if (!accountId) {
        return errorResponse('يجب اختيار الخزينة/الحساب البنكي لصرف السلفة منها', 400);
      }

      const amount = Number(existing.amount);

      const advance = await prisma.$transaction(async (tx) => {
        // 1. التحقق من الحساب المالي والرصيد
        const account = await tx.financialAccount.findUnique({ where: { id: accountId } });
        if (!account) throw new Error('الحساب المالي غير موجود');
        if (account.companyId !== payload.companyId) throw new Error('الحساب المالي غير موجود');
        if (Number(account.balance) < amount) {
          throw new Error(`الرصيد غير كافٍ. الرصيد الحالي: ${Number(account.balance).toLocaleString()} - المطلوب: ${amount.toLocaleString()}`);
        }

        // 2. الموافقة على السلفة
        const updated = await tx.salaryAdvance.update({
          where: { id },
          data: {
            status: 'approved',
            approvedAt: new Date(),
            approvedBy: payload.userId,
          },
          include: { employee: { select: { id: true, fullName: true, employeeNumber: true } } },
        });

        // 3. خصم المبلغ من الخزينة
        await tx.financialAccount.update({
          where: { id: accountId },
          data: { balance: { decrement: amount } },
        });

        // 4. تسجيل قيد مالي
        await tx.financialTransaction.create({
          data: {
            companyId: payload.companyId,
            accountId,
            type: 'withdrawal',
            amount,
            referenceType: 'salary_advance',
            referenceId: id,
            description: `سلفة موظف: ${existing.employee.fullName}`,
          },
        });

        return updated;
      });

      return successResponse(
        { ...advance, amount: Number(advance.amount), remainingAmount: Number(advance.remainingAmount), monthlyDeduction: Number(advance.monthlyDeduction) },
        'تم الموافقة على السلفة وصرفها من الخزينة'
      );
    }

    return errorResponse('إجراء غير معروف', 400);
  } catch (error: any) {
    console.error('PUT /api/salary-advances error:', error);
    return errorResponse(error.message || 'حدث خطأ في تحديث السلفة', 500);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const token = extractTokenFromHeader(req.headers.get('authorization'));
    if (!token) return errorResponse('غير مصرح', 401);
    const payload = verifyToken(token);
    if (!payload) return errorResponse('غير مصرح', 401);

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) return errorResponse('معرف السلفة مطلوب', 400);

    const existing = await prisma.salaryAdvance.findFirst({
      where: { id, companyId: payload.companyId },
    });
    if (!existing) return errorResponse('السلفة غير موجودة', 404);

    if (existing.status === 'approved' && Number(existing.remainingAmount) < Number(existing.amount)) {
      return errorResponse('لا يمكن حذف سلفة تم البدء في خصمها', 400);
    }

    await prisma.salaryAdvance.delete({ where: { id } });

    return successResponse(null, 'تم حذف طلب السلفة بنجاح');
  } catch (error) {
    console.error('DELETE /api/salary-advances error:', error);
    return errorResponse('حدث خطأ في حذف السلفة', 500);
  }
}
