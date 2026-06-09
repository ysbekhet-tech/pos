import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    // جلب جميع الموظفين وترتيبهم بناءً على الرقم الفعلي (وليس النص)
    const employees = await prisma.employee.findMany({
      where: { companyId: payload!.companyId },
      select: { employeeNumber: true },
      orderBy: { createdAt: 'desc' },
    });

    let nextNumber = 1001;

    if (employees.length > 0) {
      // تحويل الأرقام والبحث عن الأكبر
      const numbers = employees
        .map(e => {
          const parsed = parseInt(e.employeeNumber, 10);
          return isNaN(parsed) ? 0 : parsed;
        })
        .filter(n => n > 0)
        .sort((a, b) => b - a);

      if (numbers.length > 0) {
        nextNumber = numbers[0] + 1;
      }
    }

    return successResponse({ nextNumber: nextNumber.toString() });
  } catch (error) {
    console.error('Error fetching next employee number:', error);
    return errorResponse('حدث خطأ في جلب رقم الموظف التالي');
  }
}
