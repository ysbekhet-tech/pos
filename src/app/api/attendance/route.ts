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
    const month = searchParams.get('month');
    const year = searchParams.get('year');
    const dateStr = searchParams.get('date');

    let dateFilter = {};
    if (dateStr) {
      const date = new Date(dateStr);
      dateFilter = { date: { equals: date } };
    } else if (month && year) {
      const startDate = new Date(parseInt(year), parseInt(month) - 1, 1);
      const endDate = new Date(parseInt(year), parseInt(month), 0, 23, 59, 59);
      dateFilter = { date: { gte: startDate, lte: endDate } };
    }

    const attendance = await prisma.attendance.findMany({
      where: {
        companyId: payload.companyId,
        ...(employeeId ? { employeeId } : {}),
        ...dateFilter,
      },
      include: {
        employee: { select: { id: true, fullName: true, employeeNumber: true, position: true } },
        branch: { select: { id: true, name: true } },
      },
      orderBy: [{ date: 'desc' }, { employee: { fullName: 'asc' } }],
    });

    return successResponse(attendance);
  } catch (error) {
    console.error('GET /api/attendance error:', error);
    return errorResponse('حدث خطأ في جلب سجلات الحضور', 500);
  }
}

// دالة حساب التأخير والأوفر تايم
function calculateLateAndOvertime(
  checkIn: Date,
  checkOut: Date | null,
  workStartTime: string,
  workEndTime: string,
  workHoursPerDay: number,
  lateDeductionPerHour: number
) {
  // Parse workStartTime (مثال: "08:00")
  const [startHours, startMinutes] = workStartTime.split(':').map(Number);
  const [endHours, endMinutes] = workEndTime.split(':').map(Number);

  // إنشاء وقت البداية المتوقع لنفس اليوم
  const expectedCheckIn = new Date(checkIn);
  expectedCheckIn.setHours(startHours, startMinutes, 0, 0);

  // حساب دقائق التأخير
  const lateMs = checkIn.getTime() - expectedCheckIn.getTime();
  const lateMinutes = Math.max(0, Math.floor(lateMs / 60000));

  // حساب خصم التأخير
  const lateHours = lateMinutes / 60;
  const lateDeduction = lateHours * lateDeductionPerHour;

  // حساب الأوفر تايم إذا وجد checkOut
  let overtimeMinutes = 0;
  if (checkOut) {
    // وقت العمل الفعلي
    const actualWorkMs = checkOut.getTime() - checkIn.getTime();
    const actualWorkMinutes = Math.floor(actualWorkMs / 60000);

    // وقت العمل المتوقع بالدقائق
    const expectedWorkMinutes = workHoursPerDay * 60;

    // الأوفر تايم: الفرق بين الفعلي والمتوقع (بعد خصم التأخير)
    overtimeMinutes = Math.max(0, actualWorkMinutes - expectedWorkMinutes - lateMinutes);
  }

  // تحديد الحالة
  let calculatedStatus = 'present';
  if (lateMinutes > 0) calculatedStatus = 'late';
  if (checkOut && lateMinutes === 0 && overtimeMinutes === 0) calculatedStatus = 'present';

  return { lateMinutes, lateDeduction, overtimeMinutes, calculatedStatus };
}

export async function POST(req: NextRequest) {
  try {
    const token = extractTokenFromHeader(req.headers.get('authorization'));
    if (!token) return errorResponse('غير مصرح', 401);
    const payload = verifyToken(token);
    if (!payload) return errorResponse('غير مصرح', 401);

    const body = await req.json();
    const { employeeId, date, checkIn, checkOut, status, notes, branchId } = body;

    if (!employeeId || !date) {
      return errorResponse('الموظف والتاريخ مطلوبان', 400);
    }

    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, companyId: payload.companyId },
    });
    if (!employee) return errorResponse('الموظف غير موجود', 404);

    const attendanceDate = new Date(date);
    attendanceDate.setHours(0, 0, 0, 0);

    // حساب التأخير والأوفر تايم تلقائياً إذا وجد checkIn
    let calculatedData = {
      lateMinutes: 0,
      lateDeduction: 0,
      overtimeMinutes: 0,
      calculatedStatus: status || 'present',
    };

    if (checkIn) {
      calculatedData = calculateLateAndOvertime(
        new Date(checkIn),
        checkOut ? new Date(checkOut) : null,
        employee.workStartTime || '08:00',
        employee.workEndTime || '17:00',
        Number(employee.workHoursPerDay) || 8,
        Number(employee.lateDeductionPerHour) || 0
      );
    }

    const existing = await prisma.attendance.findUnique({
      where: { employeeId_date: { employeeId, date: attendanceDate } },
    });

    let record;
    if (existing) {
      record = await prisma.attendance.update({
        where: { id: existing.id },
        data: {
          checkIn: checkIn ? new Date(checkIn) : existing.checkIn,
          checkOut: checkOut ? new Date(checkOut) : existing.checkOut,
          status: status || calculatedData.calculatedStatus || existing.status,
          lateMinutes: checkIn ? calculatedData.lateMinutes : existing.lateMinutes,
          lateDeduction: checkIn ? calculatedData.lateDeduction : existing.lateDeduction,
          overtimeMinutes: checkIn ? calculatedData.overtimeMinutes : existing.overtimeMinutes,
          notes: notes ?? existing.notes,
        },
        include: {
          employee: { select: { id: true, fullName: true, employeeNumber: true } },
        },
      });
    } else {
      record = await prisma.attendance.create({
        data: {
          companyId: payload.companyId,
          employeeId,
          branchId: branchId || employee.branchId,
          date: attendanceDate,
          checkIn: checkIn ? new Date(checkIn) : null,
          checkOut: checkOut ? new Date(checkOut) : null,
          status: status || calculatedData.calculatedStatus || 'present',
          lateMinutes: calculatedData.lateMinutes,
          lateDeduction: calculatedData.lateDeduction,
          overtimeMinutes: calculatedData.overtimeMinutes,
          notes: notes || null,
        },
        include: {
          employee: { select: { id: true, fullName: true, employeeNumber: true } },
        },
      });
    }

    return successResponse(record, 'تم تسجيل الحضور بنجاح');
  } catch (error) {
    console.error('POST /api/attendance error:', error);
    return errorResponse('حدث خطأ في تسجيل الحضور', 500);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const token = extractTokenFromHeader(req.headers.get('authorization'));
    if (!token) return errorResponse('غير مصرح', 401);
    const payload = verifyToken(token);
    if (!payload) return errorResponse('غير مصرح', 401);

    const body = await req.json();
    const { id, checkIn, checkOut, status, notes } = body;

    if (!id) return errorResponse('معرف السجل مطلوب', 400);

    const existing = await prisma.attendance.findFirst({
      where: { id, companyId: payload.companyId },
    });
    if (!existing) return errorResponse('السجل غير موجود', 404);

    const record = await prisma.attendance.update({
      where: { id },
      data: {
        checkIn: checkIn ? new Date(checkIn) : existing.checkIn,
        checkOut: checkOut ? new Date(checkOut) : existing.checkOut,
        status: status ?? existing.status,
        notes: notes ?? existing.notes,
      },
      include: {
        employee: { select: { id: true, fullName: true, employeeNumber: true } },
      },
    });

    return successResponse(record, 'تم تحديث سجل الحضور بنجاح');
  } catch (error) {
    console.error('PUT /api/attendance error:', error);
    return errorResponse('حدث خطأ في تحديث سجل الحضور', 500);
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
    if (!id) return errorResponse('معرف السجل مطلوب', 400);

    const existing = await prisma.attendance.findFirst({
      where: { id, companyId: payload.companyId },
    });
    if (!existing) return errorResponse('السجل غير موجود', 404);

    await prisma.attendance.delete({ where: { id } });

    return successResponse(null, 'تم حذف السجل بنجاح');
  } catch (error) {
    console.error('DELETE /api/attendance error:', error);
    return errorResponse('حدث خطأ في حذف السجل', 500);
  }
}