// ============================================
// واجهة استقبال البيانات من الأجهزة الأوفلاين
// عندما يعود الإنترنت، الأجهزة ترسل عملياتها هنا
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    // معرّف العملية الأوفلاين
    const offlineId = request.headers.get('x-offline-id');
    if (!offlineId) {
      return errorResponse('معرّف العملية الأوفلاين مفقود');
    }

    const body = await request.json();
    const { module, action } = body;

    // التحقق من أن العملية لم تُزامن مسبقاً
    // نبحث عن offlineId في الجدول المخصص
    if (module === 'sales') {
      // التحقق من عدم تكرار الفاتورة
      const existing = await prisma.sale.findUnique({
        where: { offlineId },
      });
      if (existing) {
        return successResponse(existing, 'هذه العملية مُزامنة مسبقاً');
      }
    }

    if (module === 'purchases') {
      const existing = await prisma.purchase.findUnique({
        where: { offlineId },
      });
      if (existing) {
        return successResponse(existing, 'هذه العملية مُزامنة مسبقاً');
      }
    }

    if (module === 'returns') {
      const existing = await prisma.return.findUnique({
        where: { offlineId },
      });
      if (existing) {
        return successResponse(existing, 'هذه العملية مُزامنة مسبقاً');
      }
    }

    if (module === 'expenses') {
      const existing = await prisma.expense.findUnique({
        where: { offlineId },
      });
      if (existing) {
        return successResponse(existing, 'هذه العملية مُزامنة مسبقاً');
      }
    }

    if (module === 'attendance') {
      const existing = await prisma.attendance.findUnique({
        where: { offlineId },
      });
      if (existing) {
        return successResponse(existing, 'هذه العملية مُزامنة مسبقاً');
      }
    }

    // إذا لم تُزامن مسبقاً، نرجع نجاح بدون معالجة
    // لأن العملية ستُعالج عبر الـ API العادي (تم استدعاؤها أصلاً)
    return successResponse(
      { offlineId, status: 'accepted' },
      'تم قبول العملية للمزامنة'
    );
  } catch (error) {
    console.error('خطأ في مزامنة البيانات:', error);
    return errorResponse('حدث خطأ أثناء مزامنة البيانات');
  }
}

// حالة المزامنة للجهاز
export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const deviceId = request.headers.get('x-device-id');
    if (!deviceId) {
      return errorResponse('معرّف الجهاز مفقود');
    }

    // عدد العمليات المعلّقة من هذا الجهاز
    const pendingSales = await prisma.sale.count({
      where: { companyId: payload!.companyId, isOffline: true },
    });

    return successResponse({
      isOnline: true,
      pendingActions: pendingSales,
      message: 'السيرفر متصل وجاهز للمزامنة',
    });
  } catch (error) {
    return errorResponse('حدث خطأ');
  }
}