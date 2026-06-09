// ============================================
// API المستخدمين - جلب قائمة المستخدمين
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
        { fullName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where,
        include: {
          role: { select: { name: true } },
          branch: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.user.count({ where }),
    ]);

    // عدم إرجاع كلمة المرور في الـ API Response
    const safeUsers = users.map(({ passwordHash, ...user }) => user);

    return successResponse({
      users: safeUsers,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('خطأ في جلب المستخدمين:', error);
    return errorResponse('حدث خطأ أثناء جلب المستخدمين');
  }
}

import { hashPassword } from '@/lib/auth/password';

export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { employeeId, phone, password, roleId } = body;

    if (!employeeId || !password || !roleId) {
      return errorResponse('الموظف وكلمة المرور والدور مطلوبة');
    }

    const employee = await prisma.employee.findUnique({
      where: { id: employeeId, companyId: payload!.companyId },
      include: { user: true }
    });

    if (!employee) {
      return errorResponse('الموظف غير موجود');
    }

    if (employee.user || employee.userId) {
      return errorResponse('هذا الموظف لديه حساب مستخدم بالفعل');
    }

    const hashedPassword = await hashPassword(password);

    const result = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          companyId: payload!.companyId,
          fullName: employee.fullName,
          phone: phone || employee.phone,
          passwordHash: hashedPassword,
          roleId,
          branchId: employee.branchId,
          isActive: true,
        },
      });

      await tx.employee.update({
        where: { id: employeeId },
        data: { userId: newUser.id }
      });

      return newUser;
    });

    const { passwordHash, ...safeUser } = result;
    return successResponse(safeUser, 'تم إنشاء المستخدم وربطه بالموظف بنجاح', 201);
  } catch (error) {
    console.error('خطأ في إضافة المستخدم:', error);
    return errorResponse('حدث خطأ أثناء إضافة المستخدم');
  }
}
