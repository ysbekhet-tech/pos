// ============================================
// ملف التحقق من هوية المستخدم
// هذا الملف نستخدمه في كل صفحة محمية
// يتأكد إن المستخدم مسجل دخول ويحمل تصريح صحيح
// ============================================

import { NextRequest } from 'next/server';
import { verifyToken, extractTokenFromHeader, TokenPayload } from './jwt';
import { unauthorizedResponse } from '../utils/response';

/**
 * التحقق من هوية المستخدم من الطلب
 * تُسمى في كل API محمي
 */
export function authenticateRequest(
  request: NextRequest
): { payload: TokenPayload | null; response: ReturnType<typeof unauthorizedResponse> | null } {
  // ١. استخراج التوكن من رأس الطلب
  const authHeader = request.headers.get('authorization');
  const token = extractTokenFromHeader(authHeader);

  // ٢. إذا لم يوجد توكن
  if (!token) {
    return {
      payload: null,
      response: unauthorizedResponse('يرجى تسجيل الدخول أولاً'),
    };
  }

  // ٣. التحقق من صحة التوكن
  const payload = verifyToken(token);

  // ٤. إذا كان التوكن مزوراً أو منتهي الصلاحية
  if (!payload) {
    return {
      payload: null,
      response: unauthorizedResponse('انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً'),
    };
  }

  // ٥. كل شيء صحيح!
  return {
    payload,
    response: null,
  };
}