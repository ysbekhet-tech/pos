// ============================================
// واجهة عرض كل الصلاحيات المتاحة
// تُستخدم عند إنشاء أو تعديل دور لعرض قائمة الصلاحيات
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const permissions = await prisma.permission.findMany({
      select: {
        id: true,
        name: true,
        module: true,
        action: true,
        description: true,
      },
      orderBy: [{ module: 'asc' }, { action: 'asc' }],
    });

    // تجميع الصلاحيات حسب الوحدة
    const grouped = permissions.reduce<Record<string, typeof permissions>>((acc, perm) => {
      if (!acc[perm.module]) {
        acc[perm.module] = [];
      }
      acc[perm.module].push(perm);
      return acc;
    }, {});

    // أسماء الوحدات بالعربية
    const moduleNames: Record<string, string> = {
      products: 'المنتجات',
      categories: 'التصنيفات',
      inventory: 'المخزون',
      pos: 'نقاط البيع',
      sales: 'المبيعات',
      purchases: 'المشتريات',
      returns: 'المرتجعات',
      customers: 'العملاء',
      suppliers: 'الموردين',
      employees: 'الموظفين',
      attendance: 'الحضور والانصراف',
      payroll: 'الرواتب',
      branches: 'الفروع',
      users: 'المستخدمين',
      roles: 'الأدوار والصلاحيات',
      reports: 'التقارير',
      audit: 'سجل المراجعة',
    };

    // تنسيق النتيجة
    const formatted = Object.entries(grouped).map(([module, perms]) => ({
      module,
      moduleName: moduleNames[module] || module,
      permissions: perms,
    }));

    return successResponse(formatted);
  } catch (error) {
    console.error('خطأ في عرض الصلاحيات:', error);
    return errorResponse('حدث خطأ أثناء تحميل الصلاحيات');
  }
}