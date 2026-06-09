// ============================================
// واجهة إنشاء الصلاحيات الافتراضية
// تُنفذ مرة واحدة لإنشاء كل الصلاحيات الممكنة في النظام
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

// قائمة كل الصلاحيات في النظام
// مرتبة حسب الوحدة (module) والعملية (action)
const DEFAULT_PERMISSIONS = [
  // === المنتجات ===
  { name: 'products.view', module: 'products', action: 'view', description: 'عرض المنتجات' },
  { name: 'products.create', module: 'products', action: 'create', description: 'إضافة منتج جديد' },
  { name: 'products.update', module: 'products', action: 'update', description: 'تعديل المنتجات' },
  { name: 'products.delete', module: 'products', action: 'delete', description: 'حذف المنتجات' },

  // === التصنيفات ===
  { name: 'categories.view', module: 'categories', action: 'view', description: 'عرض التصنيفات' },
  { name: 'categories.create', module: 'categories', action: 'create', description: 'إضافة تصنيف جديد' },
  { name: 'categories.update', module: 'categories', action: 'update', description: 'تعديل التصنيفات' },
  { name: 'categories.delete', module: 'categories', action: 'delete', description: 'حذف التصنيفات' },

  // === المخزون ===
  { name: 'inventory.view', module: 'inventory', action: 'view', description: 'عرض المخزون' },
  { name: 'inventory.update', module: 'inventory', action: 'update', description: 'تعديل المخزون' },
  { name: 'inventory.adjust', module: 'inventory', action: 'adjust', description: 'تسوية المخزون' },
  { name: 'inventory.transfer', module: 'inventory', action: 'transfer', description: 'تحويل بين الفروع' },

  // === نقاط البيع ===
  { name: 'pos.access', module: 'pos', action: 'access', description: 'الدخول لشاشة البيع' },
  { name: 'pos.sell', module: 'pos', action: 'sell', description: 'إتمام عملية بيع' },
  { name: 'pos.discount', module: 'pos', action: 'discount', description: 'تطبيق خصم' },
  { name: 'pos.hold', module: 'pos', action: 'hold', description: 'تعليق فاتورة' },
  { name: 'pos.cancel', module: 'pos', action: 'cancel', description: 'إلغاء فاتورة' },

  // === المبيعات ===
  { name: 'sales.view', module: 'sales', action: 'view', description: 'عرض المبيعات' },
  { name: 'sales.refund', module: 'sales', action: 'refund', description: 'استرداد مبلغ' },
  { name: 'sales.export', module: 'sales', action: 'export', description: 'تصدير المبيعات' },

  // === المشتريات ===
  { name: 'purchases.view', module: 'purchases', action: 'view', description: 'عرض المشتريات' },
  { name: 'purchases.create', module: 'purchases', action: 'create', description: 'إنشاء فاتورة شراء' },
  { name: 'purchases.update', module: 'purchases', action: 'update', description: 'تعديل المشتريات' },
  { name: 'purchases.delete', module: 'purchases', action: 'delete', description: 'حذف المشتريات' },

  // === المرتجعات ===
  { name: 'returns.view', module: 'returns', action: 'view', description: 'عرض المرتجعات' },
  { name: 'returns.create', module: 'returns', action: 'create', description: 'إنشاء مرتجع' },

  // === العملاء ===
  { name: 'customers.view', module: 'customers', action: 'view', description: 'عرض العملاء' },
  { name: 'customers.create', module: 'customers', action: 'create', description: 'إضافة عميل جديد' },
  { name: 'customers.update', module: 'customers', action: 'update', description: 'تعديل بيانات العملاء' },
  { name: 'customers.delete', module: 'customers', action: 'delete', description: 'حذف العملاء' },

  // === الموردين ===
  { name: 'suppliers.view', module: 'suppliers', action: 'view', description: 'عرض الموردين' },
  { name: 'suppliers.create', module: 'suppliers', action: 'create', description: 'إضافة مورد جديد' },
  { name: 'suppliers.update', module: 'suppliers', action: 'update', description: 'تعديل بيانات الموردين' },
  { name: 'suppliers.delete', module: 'suppliers', action: 'delete', description: 'حذف الموردين' },

  // === الموظفين ===
  { name: 'employees.view', module: 'employees', action: 'view', description: 'عرض الموظفين' },
  { name: 'employees.create', module: 'employees', action: 'create', description: 'إضافة موظف جديد' },
  { name: 'employees.update', module: 'employees', action: 'update', description: 'تعديل بيانات الموظفين' },
  { name: 'employees.delete', module: 'employees', action: 'delete', description: 'حذف الموظفين' },

  // === الحضور والانصراف ===
  { name: 'attendance.view', module: 'attendance', action: 'view', description: 'عرض سجل الحضور' },
  { name: 'attendance.manage', module: 'attendance', action: 'manage', description: 'إدارة الحضور والانصراف' },

  // === الرواتب ===
  { name: 'payroll.view', module: 'payroll', action: 'view', description: 'عرض الرواتب' },
  { name: 'payroll.create', module: 'payroll', action: 'create', description: 'إنشاء قائمة رواتب' },
  { name: 'payroll.approve', module: 'payroll', action: 'approve', description: 'اعتماد الرواتب' },

  // === الفروع ===
  { name: 'branches.view', module: 'branches', action: 'view', description: 'عرض الفروع' },
  { name: 'branches.create', module: 'branches', action: 'create', description: 'إضافة فرع جديد' },
  { name: 'branches.update', module: 'branches', action: 'update', description: 'تعديل الفروع' },
  { name: 'branches.delete', module: 'branches', action: 'delete', description: 'حذف الفروع' },

  // === المستخدمين ===
  { name: 'users.view', module: 'users', action: 'view', description: 'عرض المستخدمين' },
  { name: 'users.create', module: 'users', action: 'create', description: 'إنشاء مستخدم جديد' },
  { name: 'users.update', module: 'users', action: 'update', description: 'تعديل المستخدمين' },
  { name: 'users.delete', module: 'users', action: 'delete', description: 'حذف المستخدمين' },

  // === الأدوار ===
  { name: 'roles.view', module: 'roles', action: 'view', description: 'عرض الأدوار' },
  { name: 'roles.create', module: 'roles', action: 'create', description: 'إنشاء دور جديد' },
  { name: 'roles.update', module: 'roles', action: 'update', description: 'تعديل الأدوار' },
  { name: 'roles.delete', module: 'roles', action: 'delete', description: 'حذف الأدوار' },

  // === التقارير ===
  { name: 'reports.view', module: 'reports', action: 'view', description: 'عرض التقارير' },
  { name: 'reports.export', module: 'reports', action: 'export', description: 'تصدير التقارير' },

  // === سجل المراجعة ===
  { name: 'audit.view', module: 'audit', action: 'view', description: 'عرض سجل المراجعة' },
];

export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    // التحقق من أن المستخدم مدير
    if (payload!.role !== 'مدير النظام') {
      return errorResponse('فقط مدير النظام يمكنه إنشاء الصلاحيات', 403);
    }

    // إنشاء الصلاحيات التي لا وجود لها بعد
    let createdCount = 0;
    let skippedCount = 0;

    for (const perm of DEFAULT_PERMISSIONS) {
      const existing = await prisma.permission.findUnique({
        where: { name: perm.name },
      });

      if (!existing) {
        await prisma.permission.create({
          data: perm,
        });
        createdCount++;
      } else {
        skippedCount++;
      }
    }

    // إعطاء دور المدير كل الصلاحيات تلقائياً
    const adminRole = await prisma.role.findFirst({
      where: {
        companyId: payload!.companyId,
        isSystem: true,
        name: 'مدير النظام',
      },
    });

    if (adminRole) {
      const allPermissions = await prisma.permission.findMany({
        select: { id: true },
      });

      // حذف صلاحيات المدير الحالية وإعادة إضافتها
      await prisma.rolePermission.deleteMany({
        where: { roleId: adminRole.id },
      });

      await prisma.rolePermission.createMany({
        data: allPermissions.map((p) => ({
          roleId: adminRole.id,
          permissionId: p.id,
        })),
      });
    }

    return successResponse(
      { createdCount, skippedCount, totalPermissions: DEFAULT_PERMISSIONS.length },
      `تم إنشاء ${createdCount} صلاحية جديدة، تم تخطي ${skippedCount} موجودة مسبقاً`
    );
  } catch (error) {
    console.error('خطأ في إنشاء الصلاحيات:', error);
    return errorResponse('حدث خطأ أثناء إنشاء الصلاحيات');
  }
}