// ============================================
// واجهة إدارة الأدوار
// عرض / إضافة / تعديل / حذف الأدوار
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse, forbiddenResponse } from '@/lib/utils/response';

// ============================================
// عرض كل الأدوار مع صلاحياتها
// ============================================
export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const roles = await prisma.role.findMany({
      where: { companyId: payload!.companyId },
      include: {
        permissions: {
          include: {
            permission: {
              select: { id: true, name: true, module: true, action: true, description: true },
            },
          },
        },
        _count: {
          select: { users: true },
        },
      },
      orderBy: [{ isSystem: 'desc' }, { createdAt: 'asc' }],
    });

    // ترتيب الصلاحيات حسب الوحدة
    const formattedRoles = roles.map((role) => ({
      id: role.id,
      name: role.name,
      description: role.description,
      isSystem: role.isSystem,
      usersCount: role._count.users,
      permissions: role.permissions.map((rp) => rp.permission),
      permissionNames: role.permissions.map((rp) => rp.permission.name),
    }));

    return successResponse(formattedRoles);
  } catch (error) {
    console.error('خطأ في عرض الأدوار:', error);
    return errorResponse('حدث خطأ أثناء تحميل الأدوار');
  }
}

// ============================================
// إضافة دور جديد
// ============================================
export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { name, description, permissionIds } = body;

    if (!name || !name.trim()) {
      return errorResponse('يرجى إدخال اسم الدور');
    }

    // التحقق من أن الاسم غير مكرر
    const existingRole = await prisma.role.findFirst({
      where: {
        companyId: payload!.companyId,
        name: name.trim(),
      },
    });

    if (existingRole) {
      return errorResponse('يوجد دور بهذا الاسم بالفعل');
    }

    // إنشاء الدور مع صلاحياته في عملية واحدة
    const role = await prisma.$transaction(async (tx) => {
      const newRole = await tx.role.create({
        data: {
          companyId: payload!.companyId,
          name: name.trim(),
          description: description?.trim() || null,
          isSystem: false,
        },
      });

      // ربط الصلاحيات بالدور
      if (permissionIds && permissionIds.length > 0) {
        // التحقق من أن الصلاحيات موجودة فعلاً
        const validPermissions = await tx.permission.findMany({
          where: { id: { in: permissionIds } },
          select: { id: true },
        });

        if (validPermissions.length > 0) {
          await tx.rolePermission.createMany({
            data: validPermissions.map((p) => ({
              roleId: newRole.id,
              permissionId: p.id,
            })),
          });
        }
      }

      return newRole;
    });

    // تسجيل العملية
    await prisma.auditLog.create({
      data: {
        companyId: payload!.companyId,
        userId: payload!.userId,
        action: 'create',
        module: 'roles',
        entityId: role.id,
        entityType: 'role',
        details: { roleName: role.name, permissionsCount: permissionIds?.length || 0 },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return successResponse(role, 'تم إضافة الدور بنجاح', 201);
  } catch (error) {
    console.error('خطأ في إضافة الدور:', error);
    return errorResponse('حدث خطأ أثناء إضافة الدور');
  }
}

// ============================================
// تعديل دور
// ============================================
export async function PUT(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { id, name, description, permissionIds } = body;

    if (!id) {
      return errorResponse('يرجى تحديد الدور');
    }

    // التحقق من وجود الدور
    const role = await prisma.role.findFirst({
      where: { id, companyId: payload!.companyId },
    });

    if (!role) {
      return errorResponse('الدور غير موجود', 404);
    }

    // لا يمكن تعديل دور النظام
    if (role.isSystem) {
      return forbiddenResponse('لا يمكن تعديل دور النظام');
    }

    // تحديث الدور وصلاحياته
    const updatedRole = await prisma.$transaction(async (tx) => {
      const updated = await tx.role.update({
        where: { id },
        data: {
          name: name?.trim() || role.name,
          description: description !== undefined ? (description?.trim() || null) : role.description,
        },
      });

      // تحديث الصلاحيات إذا تم إرسالها
      if (permissionIds !== undefined) {
        // حذف الصلاحيات القديمة
        await tx.rolePermission.deleteMany({ where: { roleId: id } });

        // إضافة الصلاحيات الجديدة
        if (permissionIds.length > 0) {
          const validPermissions = await tx.permission.findMany({
            where: { id: { in: permissionIds } },
            select: { id: true },
          });

          if (validPermissions.length > 0) {
            await tx.rolePermission.createMany({
              data: validPermissions.map((p) => ({
                roleId: id,
                permissionId: p.id,
              })),
            });
          }
        }
      }

      return updated;
    });

    // تسجيل العملية
    await prisma.auditLog.create({
      data: {
        companyId: payload!.companyId,
        userId: payload!.userId,
        action: 'update',
        module: 'roles',
        entityId: id,
        entityType: 'role',
        details: { roleName: updatedRole.name, permissionsCount: permissionIds?.length || 0 },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return successResponse(updatedRole, 'تم تحديث الدور بنجاح');
  } catch (error) {
    console.error('خطأ في تحديث الدور:', error);
    return errorResponse('حدث خطأ أثناء تحديث الدور');
  }
}

// ============================================
// حذف دور
// ============================================
export async function DELETE(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return errorResponse('يرجى تحديد الدور');
    }

    const role = await prisma.role.findFirst({
      where: { id, companyId: payload!.companyId },
    });

    if (!role) {
      return errorResponse('الدور غير موجود', 404);
    }

    if (role.isSystem) {
      return forbiddenResponse('لا يمكن حذف دور النظام');
    }

    // التحقق من عدم وجود مستخدمين على هذا الدور
    const usersCount = await prisma.user.count({
      where: { roleId: id },
    });

    if (usersCount > 0) {
      return errorResponse(`لا يمكن حذف الدور لأن به ${usersCount} مستخدم. انقلهم لدور آخر أولاً.`);
    }

    await prisma.role.delete({ where: { id } });

    // تسجيل العملية
    await prisma.auditLog.create({
      data: {
        companyId: payload!.companyId,
        userId: payload!.userId,
        action: 'delete',
        module: 'roles',
        entityId: id,
        entityType: 'role',
        details: { roleName: role.name },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return successResponse(null, 'تم حذف الدور بنجاح');
  } catch (error) {
    console.error('خطأ في حذف الدور:', error);
    return errorResponse('حدث خطأ أثناء حذف الدور');
  }
}