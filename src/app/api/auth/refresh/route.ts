// ============================================
// POST /api/auth/refresh — تجديد الـ Access Token
// ============================================

import { NextRequest } from 'next/server';
import { verifyToken, generateAccessToken } from '@/lib/auth/jwt';
import { successResponse, errorResponse } from '@/lib/utils/response';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { refreshToken } = body;

    if (!refreshToken) {
      return errorResponse('يرجى توفير refresh token', 400);
    }

    // التحقق من صحة الـ refresh token
    const payload = verifyToken(refreshToken);
    if (!payload) {
      return errorResponse('انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً', 401);
    }

    // إنشاء access token جديد
    const newAccessToken = generateAccessToken({
      userId: payload.userId,
      companyId: payload.companyId,
      email: payload.email,
      role: payload.role,
      branchId: payload.branchId,
    });

    return successResponse(
      { accessToken: newAccessToken },
      'تم تجديد الجلسة بنجاح'
    );
  } catch (error) {
    console.error('خطأ في تجديد الـ token:', error);
    return errorResponse('حدث خطأ أثناء تجديد الجلسة');
  }
}
