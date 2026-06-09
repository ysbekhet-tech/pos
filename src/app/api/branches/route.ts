// ============================================
// واجهة إدارة الفروع
// عرض جميع الفروع / إضافة فرع جديد / تعديل / حذف
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse, forbiddenResponse } from '@/lib/utils/response';

// ============================================
// عرض جميع الفروع
// ============================================
export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const branches = await prisma.branch.findMany({
      where: {
        companyId: payload!.companyId,
      },
      select: {
        id: true,
        name: true,
        address: true,
        phone: true,
        email: true,
        isMain: true,
        isActive: true,
        createdAt: true,
        _count: {
          select: {
            users: true,
            inventory: true,
            sales: true,
          },
        },
      },
      orderBy: {
        isMain: 'desc',
      },
    });

    return successResponse(branches);
  } catch (error) {
    console.error('خطأ في عرض الفروع:', error);
    return errorResponse('حدث خطأ أثناء تحميل الفروع');
  }
}

// ============================================
// إضافة فرع جديد
// ============================================
export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { name, address, phone, email } = body;

    // التحقق من وجود الاسم
    if (!name || !name.trim()) {
      return errorResponse('يرجى إدخال اسم الفرع');
    }

    // التحقق من أن الاسم غير مكرر في نفس الشركة
    const existingBranch = await prisma.branch.findFirst({
      where: {
        companyId: payload!.companyId,
        name: name.trim(),
      },
    });

    if (existingBranch) {
      return errorResponse('يوجد فرع بهذا الاسم بالفعل');
    }

    // التحقق من الحد الأقصى للفروع
    const company = await prisma.company.findUnique({
      where: { id: payload!.companyId },
      select: { maxBranches: true },
    });

    const currentBranchCount = await prisma.branch.count({
      where: { companyId: payload!.companyId },
    });

    if (company && currentBranchCount >= company.maxBranches) {
      return errorResponse(`وصلت للحد الأقصى من الفروع (${company.maxBranches}). يرجى ترقية الباقة.`);
    }

    // إنشاء الفرع
    const branch = await prisma.branch.create({
      data: {
        companyId: payload!.companyId,
        name: name.trim(),
        address: address?.trim() || null,
        phone: phone?.trim() || null,
        email: email?.trim() || null,
        isMain: false,
        isActive: true,
      },
    });

    // إنشاء صندوق نقدي للفرع
    await prisma.cashRegister.create({
      data: {
        companyId: payload!.companyId,
        branchId: branch.id,
        name: `صندوق ${branch.name}`,
      },
    });

    // تسجيل العملية
    await prisma.auditLog.create({
      data: {
        companyId: payload!.companyId,
        userId: payload!.userId,
        action: 'create',
        module: 'branches',
        entityId: branch.id,
        entityType: 'branch',
        details: { branchName: branch.name },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return successResponse(branch, 'تم إضافة الفرع بنجاح', 201);
  } catch (error) {
    console.error('خطأ في إضافة الفرع:', error);
    return errorResponse('حدث خطأ أثناء إضافة الفرع');
  }
}

// ============================================
// تعديل فرع
// ============================================
export async function PUT(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { id, name, address, phone, email, isActive } = body;

    if (!id) {
      return errorResponse('يرجى تحديد الفرع');
    }

    // التحقق من وجود الفرع وانه تابع لشركة المستخدم
    const branch = await prisma.branch.findFirst({
      where: {
        id,
        companyId: payload!.companyId,
      },
    });

    if (!branch) {
      return errorResponse('الفرع غير موجود', 404);
    }

    // لا يمكن تعديل الفرع الرئيسي
    if (branch.isMain) {
      return forbiddenResponse('لا يمكن تعديل الفرع الرئيسي');
    }

    // التحقق من الاسم المكرر
    if (name && name.trim() !== branch.name) {
      const existingBranch = await prisma.branch.findFirst({
        where: {
          companyId: payload!.companyId,
          name: name.trim(),
          id: { not: id },
        },
      });

      if (existingBranch) {
        return errorResponse('يوجد فرع آخر بهذا الاسم');
      }
    }

    // تحديث الفرع
    const updatedBranch = await prisma.branch.update({
      where: { id },
      data: {
        name: name?.trim() || branch.name,
        address: address !== undefined ? (address?.trim() || null) : branch.address,
        phone: phone !== undefined ? (phone?.trim() || null) : branch.phone,
        email: email !== undefined ? (email?.trim() || null) : branch.email,
        isActive: isActive !== undefined ? isActive : branch.isActive,
      },
    });

    // تسجيل العملية
    await prisma.auditLog.create({
      data: {
        companyId: payload!.companyId,
        userId: payload!.userId,
        action: 'update',
        module: 'branches',
        entityId: id,
        entityType: 'branch',
        details: { oldName: branch.name, newName: updatedBranch.name },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return successResponse(updatedBranch, 'تم تحديث الفرع بنجاح');
  } catch (error) {
    console.error('خطأ في تحديث الفرع:', error);
    return errorResponse('حدث خطأ أثناء تحديث الفرع');
  }
}

// ============================================
// حذف فرع (تعطيل فعلياً)
// ============================================
export async function DELETE(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return errorResponse('يرجى تحديد الفرع');
    }

    // التحقق من وجود الفرع
    const branch = await prisma.branch.findFirst({
      where: {
        id,
        companyId: payload!.companyId,
      },
    });

    if (!branch) {
      return errorResponse('الفرع غير موجود', 404);
    }

    // لا يمكن حذف الفرع الرئيسي
    if (branch.isMain) {
      return forbiddenResponse('لا يمكن حذف الفرع الرئيسي');
    }

    // التحقق من وجود موظفين في الفرع
    const usersCount = await prisma.user.count({
      where: { branchId: id },
    });

    if (usersCount > 0) {
      return errorResponse(`لا يمكن حذف الفرع لأن به ${usersCount} موظف. انقلهم أولاً لفرع آخر.`);
    }

    // حذف الفرع
    await prisma.branch.delete({
      where: { id },
    });

    // تسجيل العملية
    await prisma.auditLog.create({
      data: {
        companyId: payload!.companyId,
        userId: payload!.userId,
        action: 'delete',
        module: 'branches',
        entityId: id,
        entityType: 'branch',
        details: { branchName: branch.name },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return successResponse(null, 'تم حذف الفرع بنجاح');
  } catch (error) {
    console.error('خطأ في حذف الفرع:', error);
    return errorResponse('حدث خطأ أثناء حذف الفرع');
  }
}