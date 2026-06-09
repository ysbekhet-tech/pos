// ============================================
// واجهة الإعداد الأولي للنظام
// تعمل مرة واحدة فقط عندما يكون النظام فارغاً
// تُنشئ الشركة والفرع ودور المدير وأول موظف (المدير)
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { hashPassword } from '@/lib/auth/password';
import { generateAccessToken, generateRefreshToken } from '@/lib/auth/jwt';
import { successResponse, errorResponse } from '@/lib/utils/response';

export async function POST(request: NextRequest) {
  try {
    // ١. التحقق من أن النظام لم يُعدّ مسبقاً
    const companyCount = await prisma.company.count();
    if (companyCount > 0) {
      return errorResponse('تم إعداد النظام مسبقاً', 403);
    }

    // ٢. استخراج البيانات
    const body = await request.json();
    const {
      companyName,
      adminName,
      employeeCode,
      password,
      confirmPassword,
    } = body;

    // ٣. التحقق من وجود جميع البيانات
    if (!companyName || !adminName || !employeeCode || !password || !confirmPassword) {
      return errorResponse('يرجى تعبئة جميع الحقول المطلوبة');
    }

    // ٤. التحقق من تطابق كلمتي المرور
    if (password !== confirmPassword) {
      return errorResponse('كلمتا المرور غير متطابقتين');
    }

    // ٥. التحقق من قوة كلمة المرور
    if (password.length < 6) {
      return errorResponse('كلمة المرور يجب أن تكون ٦ أحرف على الأقل');
    }

    // ٦. التحقق من كود الموظف
    if (employeeCode.length < 3) {
      return errorResponse('كود الموظف يجب أن يكون ٣ أحرف على الأقل');
    }

    // ٧. تشفير كلمة المرور
    const hashedPassword = await hashPassword(password);

    // ٨. إنشاء كل شيء في عملية واحدة
    const result = await prisma.$transaction(async (tx) => {

      // أ. إنشاء الشركة
      const company = await tx.company.create({
        data: {
          name: companyName.trim(),
          subscriptionPlan: 'basic',
          maxBranches: 5,
          maxUsers: 50,
          maxProducts: 10000,
        },
      });

      // ب. إنشاء الفرع الرئيسي
      const branch = await tx.branch.create({
        data: {
          companyId: company.id,
          name: 'الفرع الرئيسي',
          isMain: true,
          isActive: true,
        },
      });

      // ج. إنشاء دور المدير
      const adminRole = await tx.role.create({
        data: {
          companyId: company.id,
          name: 'مدير النظام',
          description: 'مدير النظام العام - لديه كل الصلاحيات',
          isSystem: true,
        },
      });

      // د. إنشاء حساب المستخدم
      const user = await tx.user.create({
        data: {
          companyId: company.id,
          branchId: branch.id,
          roleId: adminRole.id,
          email: `admin@${company.id.substring(0, 8)}.local`,
          passwordHash: hashedPassword,
          fullName: adminName.trim(),
          emailVerifiedAt: new Date(),
        },
      });

      // هـ. إنشاء سجل الموظف المرتبط بالمستخدم
      const employee = await tx.employee.create({
        data: {
          companyId: company.id,
          branchId: branch.id,
          userId: user.id,
          employeeNumber: employeeCode.trim(),
          fullName: adminName.trim(),
          position: 'مدير النظام',
          department: 'الإدارة',
          hireDate: new Date(),
          baseSalary: 0,
          isActive: true,
        },
      });

      // و. إنشاء طرق الدفع الافتراضية
      await tx.paymentMethod.createMany({
        data: [
          { companyId: company.id, name: 'نقدي', type: 'cash' },
          { companyId: company.id, name: 'بطاقة ائتمان', type: 'card' },
          { companyId: company.id, name: 'محفظة إلكترونية', type: 'wallet' },
          { companyId: company.id, name: 'تحويل بنكي', type: 'bank_transfer' },
        ],
      });

      // ز. إنشاء صندوق نقدي افتراضي (خزنة رئيسية)
      await tx.cashRegister.create({
        data: {
          companyId: company.id,
          branchId: branch.id,
          userId: user.id,
          name: 'الصندوق الرئيسي',
          type: 'main',
        },
      });

      return { company, branch, adminRole, user, employee };
    });

    // ٩. إنشاء توكنات الدخول
    const tokenPayload = {
      userId: result.user.id,
      companyId: result.company.id,
      email: result.user.email || '',
      role: result.adminRole.name,
      branchId: result.branch.id,
    };

    const accessToken = generateAccessToken(tokenPayload);
    const refreshToken = generateRefreshToken(tokenPayload);

    // ١٠. تسجيل العملية
    await prisma.auditLog.create({
      data: {
        companyId: result.company.id,
        userId: result.user.id,
        action: 'create',
        module: 'auth',
        entityId: result.company.id,
        entityType: 'company',
        details: { action: 'system_setup', companyName: result.company.name },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    // ١١. إرسال رد النجاح
    return successResponse(
      {
        user: {
          id: result.user.id,
          fullName: result.user.fullName,
          role: result.adminRole.name,
          companyId: result.company.id,
          companyName: result.company.name,
          branchId: result.branch.id,
          branchName: result.branch.name,
          employeeCode: result.employee.employeeNumber,
        },
        accessToken,
        refreshToken,
      },
      'تم إعداد النظام بنجاح',
      201
    );
  } catch (error) {
    console.error('خطأ في إعداد النظام:', error);
    return errorResponse('حدث خطأ غير متوقع أثناء إعداد النظام');
  }
}

// التحقق من حالة الإعداد
export async function GET() {
  try {
    const companyCount = await prisma.company.count();
    return successResponse(
      { isSetup: companyCount > 0 },
      companyCount > 0 ? 'النظام مُعد بالفعل' : 'النظام جاهز للإعداد'
    );
  } catch (error) {
    return errorResponse('حدث خطأ أثناء التحقق من حالة النظام');
  }
}