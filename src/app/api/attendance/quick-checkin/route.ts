// ============================================
// API سريع لتسجيل الدخول والخروج الفوري
// يحسب التأخير والأوفر تايم بشكل تلقائي
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { verifyToken, extractTokenFromHeader } from '@/lib/auth/jwt';
import { successResponse, errorResponse } from '@/lib/utils/response';

function calculateLateAndOvertime(
  checkIn: Date,
  checkOut: Date | null,
  workStartTime: string,
  workEndTime: string,
  workHoursPerDay: number,
  lateDeductionPerHour: number
) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // تحليل ساعات العمل (مثل "08:00" و "17:00")
  const [startHour, startMinute] = workStartTime.split(':').map(Number);
  const [endHour, endMinute] = workEndTime.split(':').map(Number);

  // الوقت المتوقع للدخول
  const expectedCheckIn = new Date(today);
  expectedCheckIn.setHours(startHour, startMinute, 0, 0);

  // الوقت المتوقع للخروج
  const expectedCheckOut = new Date(today);
  expectedCheckOut.setHours(endHour, endMinute, 0, 0);

  // حساب التأخير (بالدقائق)
  let lateMinutes = 0;
  if (checkIn > expectedCheckIn) {
    lateMinutes = Math.floor((checkIn.getTime() - expectedCheckIn.getTime()) / (1000 * 60));
  }

  // حساب خصم التأخير
  const lateHours = lateMinutes / 60;
  const lateDeduction = lateHours * Number(lateDeductionPerHour);

  // حساب الأوفر تايم (إن وجد)
  let overtimeMinutes = 0;
  if (checkOut) {
    const actualWorkMinutes = (checkOut.getTime() - checkIn.getTime()) / (1000 * 60);
    const expectedWorkMinutes = workHoursPerDay * 60;

    if (actualWorkMinutes > expectedWorkMinutes) {
      overtimeMinutes = Math.floor(actualWorkMinutes - expectedWorkMinutes);
    }
  }

  return {
    lateMinutes: Math.max(0, lateMinutes),
    lateDeduction: Math.max(0, lateDeduction),
    overtimeMinutes: Math.max(0, overtimeMinutes),
  };
}

// تسجيل دخول سريع
export async function POST(req: NextRequest) {
  try {
    const token = extractTokenFromHeader(req.headers.get('authorization'));
    if (!token) return errorResponse('غير مصرح', 401);

    const payload = verifyToken(token);
    if (!payload) return errorResponse('غير مصرح', 401);

    const body = await req.json();
    const { employeeId, branchId } = body;

    if (!employeeId) {
      return errorResponse('معرف الموظف مطلوب', 400);
    }

    // جلب بيانات الموظف
    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, companyId: payload.companyId, isActive: true },
    });

    if (!employee) {
      return errorResponse('الموظف غير موجود أو غير نشط', 404);
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // البحث عن سجل اليوم
    const existingRecord = await prisma.attendance.findUnique({
      where: { employeeId_date: { employeeId, date: today } },
    });

    let record;

    if (!existingRecord) {
      // إنشاء سجل جديد (تسجيل دخول)
      const now = new Date();

      const { lateMinutes, lateDeduction } = calculateLateAndOvertime(
        now,
        null,
        employee.workStartTime,
        employee.workEndTime,
        Number(employee.workHoursPerDay),
        Number(employee.lateDeductionPerHour)
      );

      record = await prisma.attendance.create({
        data: {
          companyId: payload.companyId,
          employeeId,
          branchId: branchId || employee.branchId,
          date: today,
          checkIn: now,
          status: lateMinutes > 0 ? 'late' : 'present',
          lateMinutes,
          lateDeduction,
        },
        include: {
          employee: {
            select: {
              id: true,
              fullName: true,
              employeeNumber: true,
              workStartTime: true,
            },
          },
        },
      });

      return successResponse(
        record,
        `تم تسجيل دخول ${employee.fullName} بنجاح`
      );
    } else if (!existingRecord.checkOut) {
      // تسجيل خروج
      const checkOutTime = new Date();

      const { lateMinutes, lateDeduction, overtimeMinutes } = calculateLateAndOvertime(
        existingRecord.checkIn!,
        checkOutTime,
        employee.workStartTime,
        employee.workEndTime,
        Number(employee.workHoursPerDay),
        Number(employee.lateDeductionPerHour)
      );

      record = await prisma.attendance.update({
        where: { id: existingRecord.id },
        data: {
          checkOut: checkOutTime,
          lateMinutes,
          lateDeduction,
          overtimeMinutes,
        },
        include: {
          employee: {
            select: {
              id: true,
              fullName: true,
              employeeNumber: true,
            },
          },
        },
      });

      return successResponse(
        record,
        `تم تسجيل خروج ${employee.fullName} بنجاح`
      );
    } else {
      return errorResponse('الموظف مسجل خروجه بالفعل', 400);
    }
  } catch (error) {
    console.error('POST /api/attendance/quick-checkin error:', error);
    return errorResponse('حدث خطأ في تسجيل الحضور', 500);
  }
}

// جلب حالة الموظف الحالية (هل دخل؟ هل خرج؟)
export async function GET(req: NextRequest) {
  try {
    const token = extractTokenFromHeader(req.headers.get('authorization'));
    if (!token) return errorResponse('غير مصرح', 401);

    const payload = verifyToken(token);
    if (!payload) return errorResponse('غير مصرح', 401);

    const { searchParams } = new URL(req.url);
    const employeeId = searchParams.get('employeeId');

    if (!employeeId) {
      return errorResponse('معرف الموظف مطلوب', 400);
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const record = await prisma.attendance.findUnique({
      where: { employeeId_date: { employeeId, date: today } },
      include: {
        employee: {
          select: {
            id: true,
            fullName: true,
            employeeNumber: true,
            workStartTime: true,
            workEndTime: true,
          },
        },
      },
    });

    return successResponse({
      hasCheckedIn: !!record?.checkIn,
      hasCheckedOut: !!record?.checkOut,
      record: record || null,
      checkInTime: record?.checkIn ? new Date(record.checkIn).toLocaleTimeString('ar-SA') : null,
      checkOutTime: record?.checkOut ? new Date(record.checkOut).toLocaleTimeString('ar-SA') : null,
    });
  } catch (error) {
    console.error('GET /api/attendance/quick-checkin error:', error);
    return errorResponse('حدث خطأ في جلب حالة الموظف', 500);
  }
}
