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

    const employees = await prisma.employee.findMany({
      where: { companyId: payload.companyId },
      include: {
        branch: { select: { id: true, name: true } },
        user: { select: { id: true, email: true, fullName: true } },
        _count: { select: { attendance: true, payroll: true, advances: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return successResponse(employees);
  } catch (error) {
    console.error('GET /api/employees error:', error);
    return errorResponse('حدث خطأ في جلب الموظفين', 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const token = extractTokenFromHeader(req.headers.get('authorization'));
    if (!token) return errorResponse('غير مصرح', 401);
    const payload = verifyToken(token);
    if (!payload) return errorResponse('غير مصرح', 401);

    const body = await req.json();
    let {
      employeeNumber, fullName, phone, email, address, position, department,
      branchId, hireDate, baseSalary, housingAllowance,
      transportAllowance, otherAllowances,
      workStartTime, workEndTime, workHoursPerDay, lateDeductionPerHour,
    } = body;

    if (!fullName || !hireDate || !baseSalary) {
      return errorResponse('الاسم وتاريخ التعيين والراتب الأساسي مطلوبة', 400);
    }

    // التحقق من صيغة الوقت (HH:MM)
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (workStartTime && !timeRegex.test(workStartTime)) {
      return errorResponse('وقت البداية يجب أن يكون بصيغة HH:MM', 400);
    }
    if (workEndTime && !timeRegex.test(workEndTime)) {
      return errorResponse('وقت النهاية يجب أن يكون بصيغة HH:MM', 400);
    }

    if (!employeeNumber) {
      const employees = await prisma.employee.findMany({
        where: { companyId: payload.companyId },
        select: { employeeNumber: true },
        orderBy: { createdAt: 'desc' },
      });

      let nextNum = 1001;
      if (employees.length > 0) {
        const numbers = employees
          .map(e => {
            const parsed = parseInt(e.employeeNumber, 10);
            return isNaN(parsed) ? 0 : parsed;
          })
          .filter(n => n > 0)
          .sort((a, b) => b - a);

        if (numbers.length > 0) {
          nextNum = numbers[0] + 1;
        }
      }
      employeeNumber = nextNum.toString();
    }

    const employee = await prisma.employee.create({
      data: {
        companyId: payload.companyId,
        branchId: branchId || null,
        employeeNumber,
        fullName,
        phone: phone || null,
        email: email || null,
        address: address || null,
        position: position || null,
        department: department || null,
        hireDate: new Date(hireDate),
        baseSalary: parseFloat(baseSalary),
        housingAllowance: parseFloat(housingAllowance || 0),
        transportAllowance: parseFloat(transportAllowance || 0),
        otherAllowances: parseFloat(otherAllowances || 0),
        workStartTime: workStartTime || '08:00',
        workEndTime: workEndTime || '17:00',
        workHoursPerDay: parseFloat(workHoursPerDay) || 8,
        lateDeductionPerHour: parseFloat(lateDeductionPerHour) || 0,
      },
      include: {
        branch: { select: { id: true, name: true } },
      },
    });

    return successResponse(employee, 'تم إضافة الموظف بنجاح');
  } catch (error) {
    console.error('POST /api/employees error:', error);
    return errorResponse('حدث خطأ في إضافة الموظف', 500);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const token = extractTokenFromHeader(req.headers.get('authorization'));
    if (!token) return errorResponse('غير مصرح', 401);
    const payload = verifyToken(token);
    if (!payload) return errorResponse('غير مصرح', 401);

    const body = await req.json();
    const {
      id, fullName, phone, email, address, position, department,
      branchId, hireDate, baseSalary, housingAllowance,
      transportAllowance, otherAllowances, isActive,
      workStartTime, workEndTime, workHoursPerDay, lateDeductionPerHour,
    } = body;

    if (!id) return errorResponse('معرف الموظف مطلوب', 400);

    const existing = await prisma.employee.findFirst({
      where: { id, companyId: payload.companyId },
    });
    if (!existing) return errorResponse('الموظف غير موجود', 404);

    // التحقق من صيغة الوقت (HH:MM)
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (workStartTime && !timeRegex.test(workStartTime)) {
      return errorResponse('وقت البداية يجب أن يكون بصيغة HH:MM', 400);
    }
    if (workEndTime && !timeRegex.test(workEndTime)) {
      return errorResponse('وقت النهاية يجب أن يكون بصيغة HH:MM', 400);
    }

    const employee = await prisma.employee.update({
      where: { id },
      data: {
        fullName: fullName ?? existing.fullName,
        phone: phone ?? existing.phone,
        email: email ?? existing.email,
        address: address ?? existing.address,
        position: position ?? existing.position,
        department: department ?? existing.department,
        branchId: branchId !== undefined ? branchId : existing.branchId,
        hireDate: hireDate ? new Date(hireDate) : existing.hireDate,
        baseSalary: baseSalary !== undefined ? parseFloat(baseSalary) : existing.baseSalary,
        housingAllowance: housingAllowance !== undefined ? parseFloat(housingAllowance) : existing.housingAllowance,
        transportAllowance: transportAllowance !== undefined ? parseFloat(transportAllowance) : existing.transportAllowance,
        otherAllowances: otherAllowances !== undefined ? parseFloat(otherAllowances) : existing.otherAllowances,
        isActive: isActive !== undefined ? isActive : existing.isActive,
        workStartTime: workStartTime ?? existing.workStartTime,
        workEndTime: workEndTime ?? existing.workEndTime,
        workHoursPerDay: workHoursPerDay !== undefined ? parseFloat(workHoursPerDay) : existing.workHoursPerDay,
        lateDeductionPerHour: lateDeductionPerHour !== undefined ? parseFloat(lateDeductionPerHour) : existing.lateDeductionPerHour,
      },
      include: {
        branch: { select: { id: true, name: true } },
      },
    });

    return successResponse(employee, 'تم تحديث الموظف بنجاح');
  } catch (error) {
    console.error('PUT /api/employees error:', error);
    return errorResponse('حدث خطأ في تحديث الموظف', 500);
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
    if (!id) return errorResponse('معرف الموظف مطلوب', 400);

    const existing = await prisma.employee.findFirst({
      where: { id, companyId: payload.companyId },
      include: { _count: { select: { attendance: true, payroll: true } } },
    });
    if (!existing) return errorResponse('الموظف غير موجود', 404);

    if (existing._count.payroll > 0) {
      return errorResponse('لا يمكن حذف موظف له سجلات رواتب', 400);
    }

    await prisma.employee.delete({ where: { id } });

    return successResponse(null, 'تم حذف الموظف بنجاح');
  } catch (error) {
    console.error('DELETE /api/employees error:', error);
    return errorResponse('حدث خطأ في حذف الموظف', 500);
  }
}