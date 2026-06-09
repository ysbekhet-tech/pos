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
    const monthParam = searchParams.get('month');
    const yearParam = searchParams.get('year');

    // بناء شروط البحث
    const where: any = {
      companyId: payload.companyId,
    };

    if (employeeId) {
      where.employeeId = employeeId;
    }

    if (monthParam) {
      where.month = parseInt(monthParam, 10);
    }

    if (yearParam) {
      where.year = parseInt(yearParam, 10);
    }

    const payroll = await prisma.payroll.findMany({
      where,
      include: {
        employee: {
          select: {
            id: true,
            fullName: true,
            employeeNumber: true,
            position: true,
            department: true,
            branch: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
    });

    return successResponse(payroll);
  } catch (error) {
    console.error('GET /api/payroll error:', error);
    return errorResponse('حدث خطأ في جلب الرواتب', 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const token = extractTokenFromHeader(req.headers.get('authorization'));
    if (!token) return errorResponse('غير مصرح', 401);
    const payload = verifyToken(token);
    if (!payload) return errorResponse('غير مصرح', 401);

    const body = await req.json();
    const { month, year, employeeIds } = body;

    if (!month || !year) {
      return errorResponse('الشهر والسنة مطلوبان', 400);
    }

    const employees = await prisma.employee.findMany({
      where: {
        companyId: payload.companyId,
        isActive: true,
        ...(employeeIds?.length ? { id: { in: employeeIds } } : {}),
      },
    });

    if (employees.length === 0) {
      return errorResponse('لا يوجد موظفون نشطون', 400);
    }

    const results = [];
    const errors: string[] = [];

    for (const employee of employees) {
      try {
        const existing = await prisma.payroll.findUnique({
          where: { employeeId_month_year: { employeeId: employee.id, month, year } },
        });

        if (existing) {
          errors.push(`${employee.fullName}: يوجد مسير راتب بالفعل لهذا الشهر`);
          continue;
        }

        const advances = await prisma.salaryAdvance.findMany({
          where: {
            employeeId: employee.id,
            status: 'approved',
            remainingAmount: { gt: 0 },
          },
        });

        let advanceDeductions = 0;
        const advanceUpdates: { id: string; deduction: number }[] = [];

        for (const advance of advances) {
          const deduction = Math.min(
            Number(advance.monthlyDeduction),
            Number(advance.remainingAmount)
          );
          advanceDeductions += deduction;
          advanceUpdates.push({ id: advance.id, deduction });
        }

        const startDate = new Date(year, month - 1, 1);
        const endDate = new Date(year, month, 0, 23, 59, 59);

        const absences = await prisma.attendance.count({
          where: {
            employeeId: employee.id,
            date: { gte: startDate, lte: endDate },
            status: 'absent',
          },
        });

        // حساب خصم الغياب
        const dailySalary = Number(employee.baseSalary) / 30;
        const absenceDeduction = absences * dailySalary;

        // حساب خصم التأخير
        const lateDeductionsAgg = await prisma.attendance.aggregate({
          where: {
            employeeId: employee.id,
            date: { gte: startDate, lte: endDate },
          },
          _sum: { lateDeduction: true },
        });
        const lateDeductions = Number(lateDeductionsAgg._sum.lateDeduction) || 0;

        // حساب ساعات العمل الإضافية (overtime)
        const overtimeAgg = await prisma.attendance.aggregate({
          where: {
            employeeId: employee.id,
            date: { gte: startDate, lte: endDate },
          },
          _sum: { overtimeMinutes: true },
        });
        const totalOvertimeMinutes = Number(overtimeAgg._sum.overtimeMinutes) || 0;
        const overtimeHours = totalOvertimeMinutes / 60;
        const hourlyRate = Number(employee.baseSalary) / 30 / Number(employee.workHoursPerDay || 8);
        const overtimeAmount = overtimeHours * hourlyRate * 1.5; // overtime بسعر 1.5

        const totalDeductions = advanceDeductions + absenceDeduction + lateDeductions;

        const totalAllowances =
          Number(employee.housingAllowance) +
          Number(employee.transportAllowance) +
          Number(employee.otherAllowances);

        const totalEarnings =
          Number(employee.baseSalary) +
          totalAllowances +
          overtimeAmount;

        const netSalary = Math.max(0, totalEarnings - totalDeductions);

        const payrollRecord = await prisma.payroll.create({
          data: {
            companyId: payload.companyId,
            employeeId: employee.id,
            month,
            year,
            baseSalary: employee.baseSalary,
            housingAllowance: employee.housingAllowance,
            transportAllowance: employee.transportAllowance,
            otherAllowances: employee.otherAllowances,
            totalEarnings,
            deductions: totalDeductions,
            absenceDeductions: absenceDeduction,
            lateDeductions: lateDeductions,
            advanceDeductions,
            totalDeductions,
            netSalary,
            status: 'pending',
            notes: [
              absences > 0 ? `أيام غياب: ${absences}` : null,
              totalOvertimeMinutes > 0 ? `ساعات إضافية: ${totalOvertimeMinutes} دقيقة` : null,
            ].filter(Boolean).join(' - ') || null,
          },
          include: {
            employee: { select: { id: true, fullName: true, employeeNumber: true } },
          },
        });

        for (const update of advanceUpdates) {
          await prisma.salaryAdvance.update({
            where: { id: update.id },
            data: { remainingAmount: { decrement: update.deduction } },
          });
        }

        results.push(payrollRecord);
      } catch {
        errors.push(`${employee.fullName}: حدث خطأ أثناء المعالجة`);
      }
    }

    return successResponse(
      { created: results, errors },
      `تم إنشاء ${results.length} مسير راتب بنجاح`
    );
  } catch (error) {
    console.error('POST /api/payroll error:', error);
    return errorResponse('حدث خطأ في إنشاء مسير الرواتب', 500);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const token = extractTokenFromHeader(req.headers.get('authorization'));
    if (!token) return errorResponse('غير مصرح', 401);
    const payload = verifyToken(token);
    if (!payload) return errorResponse('غير مصرح', 401);

    const body = await req.json();
    const { id, status, notes, deductions, accountId } = body;

    if (!id) return errorResponse('معرف المسير مطلوب', 400);

    const existing = await prisma.payroll.findFirst({
      where: { id, companyId: payload.companyId },
      include: { employee: { select: { id: true, fullName: true, employeeNumber: true } } },
    });
    if (!existing) return errorResponse('المسير غير موجود', 404);

    // إذا كان التحديث لصرف الراتب، نحتاج خصم من الخزينة
    if (status === 'paid' && existing.status !== 'paid') {
      if (!accountId) {
        return errorResponse('يجب اختيار الخزينة/الحساب البنكي لصرف الراتب منه', 400);
      }

      const netSalary = deductions !== undefined
        ? Math.max(0, Number(existing.totalEarnings) - (Number(existing.advanceDeductions) + parseFloat(deductions)))
        : Number(existing.netSalary);

      // تنفيذ كمعاملة لضمان الاتساق
      const payroll = await prisma.$transaction(async (tx) => {
        // 1. التحقق من الحساب المالي والرصيد
        const account = await tx.financialAccount.findUnique({ where: { id: accountId } });
        if (!account) throw new Error('الحساب المالي غير موجود');
        if (account.companyId !== payload.companyId) throw new Error('الحساب المالي غير موجود');
        if (Number(account.balance) < netSalary) {
          throw new Error(`الرصيد غير كافٍ. الرصيد الحالي: ${Number(account.balance).toLocaleString()} - المطلوب: ${netSalary.toLocaleString()}`);
        }

        // 2. تحديث بيانات الخصومات إن وجدت
        let updateData: Record<string, unknown> = {
          status: 'paid',
          paidAt: new Date(),
          notes: notes ?? existing.notes,
        };

        if (deductions !== undefined) {
          const totalDeductions = Number(existing.advanceDeductions) + parseFloat(deductions);
          updateData = {
            ...updateData,
            deductions: parseFloat(deductions),
            totalDeductions,
            netSalary,
          };
        }

        // 3. تحديث مسير الراتب
        const updated = await tx.payroll.update({
          where: { id },
          data: updateData,
          include: {
            employee: { select: { id: true, fullName: true, employeeNumber: true } },
          },
        });

        // 4. خصم المبلغ من الخزينة
        await tx.financialAccount.update({
          where: { id: accountId },
          data: { balance: { decrement: netSalary } },
        });

        // 5. تسجيل قيد مالي
        await tx.financialTransaction.create({
          data: {
            companyId: payload.companyId,
            accountId,
            type: 'withdrawal',
            amount: netSalary,
            referenceType: 'payroll',
            referenceId: id,
            description: `صرف راتب: ${existing.employee.fullName} - ${existing.month}/${existing.year}`,
          },
        });

        return updated;
      });

      return successResponse(payroll, 'تم صرف الراتب وخصمه من الخزينة بنجاح');
    }

    // تحديث عادي بدون صرف (تعديل خصومات أو ملاحظات أو إلغاء)
    let updateData: Record<string, unknown> = {
      status: status ?? existing.status,
      notes: notes ?? existing.notes,
    };

    if (deductions !== undefined) {
      const totalDeductions = Number(existing.advanceDeductions) + parseFloat(deductions);
      const netSalary = Math.max(0, Number(existing.totalEarnings) - totalDeductions);
      updateData = {
        ...updateData,
        deductions: parseFloat(deductions),
        totalDeductions,
        netSalary,
      };
    }

    const payroll = await prisma.$transaction(async (tx) => {
      // إرجاع قيمة السلفة إذا تم إلغاء المسير
      if (status === 'cancelled' && existing.status !== 'cancelled' && Number(existing.advanceDeductions) > 0) {
        let amountToRefund = Number(existing.advanceDeductions);
        const allApprovedAdvances = await tx.salaryAdvance.findMany({
          where: {
            employeeId: existing.employeeId,
            status: 'approved',
          },
          orderBy: { requestDate: 'desc' },
        });
        const advancesToRefund = allApprovedAdvances.filter(a => Number(a.remainingAmount) < Number(a.amount));

        for (const advance of advancesToRefund) {
          if (amountToRefund <= 0) break;
          const maxRefundableForThisAdvance = Number(advance.amount) - Number(advance.remainingAmount);
          const refund = Math.min(amountToRefund, maxRefundableForThisAdvance);
          
          await tx.salaryAdvance.update({
            where: { id: advance.id },
            data: { remainingAmount: { increment: refund } },
          });
          amountToRefund -= refund;
        }
      }

      return await tx.payroll.update({
        where: { id },
        data: updateData,
        include: {
          employee: { select: { id: true, fullName: true, employeeNumber: true } },
        },
      });
    });

    return successResponse(payroll, 'تم تحديث مسير الراتب بنجاح');
  } catch (error: any) {
    console.error('PUT /api/payroll error:', error);
    return errorResponse(error.message || 'حدث خطأ في تحديث مسير الراتب', 500);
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
    if (!id) return errorResponse('معرف المسير مطلوب', 400);

    const existing = await prisma.payroll.findFirst({
      where: { id, companyId: payload.companyId },
    });
    if (!existing) return errorResponse('المسير غير موجود', 404);

    if (existing.status === 'paid') {
      return errorResponse('لا يمكن حذف مسير تم صرفه', 400);
    }

    // إرجاع قيمة السلف المخصومة إذا كان هناك خصم سلف
    if (Number(existing.advanceDeductions) > 0) {
      let amountToRefund = Number(existing.advanceDeductions);
      const allApprovedAdvances = await prisma.salaryAdvance.findMany({
        where: {
          employeeId: existing.employeeId,
          status: 'approved',
        },
        orderBy: { requestDate: 'desc' },
      });
      const advancesToRefund = allApprovedAdvances.filter(a => Number(a.remainingAmount) < Number(a.amount));

      for (const advance of advancesToRefund) {
        if (amountToRefund <= 0) break;
        const maxRefundableForThisAdvance = Number(advance.amount) - Number(advance.remainingAmount);
        const refund = Math.min(amountToRefund, maxRefundableForThisAdvance);
        
        await prisma.salaryAdvance.update({
          where: { id: advance.id },
          data: { remainingAmount: { increment: refund } },
        });
        amountToRefund -= refund;
      }
    }

    await prisma.payroll.delete({ where: { id } });

    return successResponse(null, 'تم حذف مسير الراتب بنجاح');
  } catch (error) {
    console.error('DELETE /api/payroll error:', error);
    return errorResponse('حدث خطأ في حذف مسير الراتب', 500);
  }
}