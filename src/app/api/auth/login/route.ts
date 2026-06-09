// ============================================
// واجهة تسجيل الدخول
// تسجيل الدخول باستخدام كود الموظف + كلمة المرور
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { verifyPassword } from '@/lib/auth/password';
import { generateAccessToken, generateRefreshToken } from '@/lib/auth/jwt';
import { successResponse, errorResponse } from '@/lib/utils/response';

export async function POST(request: NextRequest) {
  try {
    // ١. استخراج البيانات
    const body = await request.json();
    const { employeeCode, password } = body;

    // ٢. التحقق من وجود البيانات
    if (!employeeCode || !password) {
      return errorResponse('يرجى إدخال كود الموظف وكلمة المرور');
    }

    // ٣. البحث عن الموظف بواسطة الكود
    const employee = await prisma.employee.findUnique({
      where: { employeeNumber: employeeCode.trim() },
      include: {
        user: {
          include: {
            role: true,
            company: {
              select: {
                id: true,
                name: true,
                isActive: true,
              },
            },
            branch: {
              select: {
                id: true,
                name: true,
                isActive: true,
              },
            },
          },
        },
        branch: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // ٤. إذا لم نجد الموظف
    if (!employee) {
      return errorResponse('كود الموظف أو كلمة المرور غير صحيحة', 401);
    }

    // ٥. التحقق من أن الموظف لديه حساب مستخدم
    if (!employee.user) {
      return errorResponse('هذا الموظف ليس لديه صلاحية الدخول للنظام', 403);
    }

    // ٦. التحقق من أن الشركة نشطة
    if (!employee.user.company.isActive) {
      return errorResponse('تم تعليق حساب الشركتك، يرجى التواصل مع الدعم', 403);
    }

    // ٧. التحقق من أن المستخدم نشط
    if (!employee.user.isActive) {
      return errorResponse('تم تعطيل حسابك، يرجى التواصل مع المدير', 403);
    }

    // ٨. التحقق من أن الموظف نشط
    if (!employee.isActive) {
      return errorResponse('تم تعطيل حسابك كموظف، يرجى التواصل مع المدير', 403);
    }

    // ٩. التحقق من كلمة المرور
    const isPasswordValid = await verifyPassword(password, employee.user.passwordHash);
    if (!isPasswordValid) {
      return errorResponse('كود الموظف أو كلمة المرور غير صحيحة', 401);
    }

    // ١٠. تحديث آخر تسجيل دخول
    await prisma.user.update({
      where: { id: employee.user.id },
      data: { lastLoginAt: new Date() },
    });

    // ١١. تسجيل العملية
    await prisma.auditLog.create({
      data: {
        companyId: employee.user.companyId,
        userId: employee.user.id,
        action: 'login',
        module: 'auth',
        ipAddress: request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    // ١٢. إنشاء التوكنات
    const tokenPayload = {
      userId: employee.user.id,
      companyId: employee.user.companyId,
      email: employee.user.email || '',
      role: employee.user.role.name,
      branchId: employee.user.branchId,
    };

    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    // ١٣. إرسال الرد
    return successResponse(
      {
        user: {
          id: employee.user.id,
          fullName: employee.user.fullName,
          role: employee.user.role.name,
          companyId: employee.user.companyId,
          companyName: employee.user.company.name,
          branchId: employee.user.branchId,
          branchName: employee.user.branch?.name || employee.branch?.name || null,
          employeeCode: employee.employeeNumber,
          position: employee.position,
        },
        accessToken,
        refreshToken,
      },
      'تم تسجيل الدخول بنجاح'
    );
  } catch (error) {
    console.error('خطأ في تسجيل الدخول:', error);
    return errorResponse('حدث خطأ غير متوقع أثناء تسجيل الدخول');
  }
}