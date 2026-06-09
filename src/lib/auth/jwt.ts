// ============================================
// ملف إدارة التوكنات (JWT)
// التوكن هو "تصريح دخول" إلكتروني
// كل مستخدم يُعطى تصريحاً مميزاً لا يستطيع أحد تزويره
// ============================================

import jwt from 'jsonwebtoken';

// المفتاح السري لتوقيع التوكنات (مأخوذ من ملف .env)
const JWT_SECRET = process.env.NEXTAUTH_SECRET || 'fallback-secret-key-change-me';

// مدة صلاحية التوكن
const ACCESS_TOKEN_EXPIRES_IN = '8h'; // ٨ ساعات
const REFRESH_TOKEN_EXPIRES_IN = '30d'; // ٣٠ يوم

// ============================================
// الأنواع
// ============================================

// البيانات اللي نخزّنها داخل التوكن
export interface TokenPayload {
  userId: string;
  companyId: string;
  email: string;
  role: string;
  branchId: string | null;
}

// ============================================
// الدوال
// ============================================

/**
 * إنشاء توكن دخول جديد
 * مثل إصدار بطاقة دخول للمستخدم
 */
export function generateAccessToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: ACCESS_TOKEN_EXPIRES_IN,
  });
}

/**
 * إنشاء توكن تجديد
 * مثل بطاقة احتياطية لاستخراج بطاقة دخول جديدة
 */
export function generateRefreshToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: REFRESH_TOKEN_EXPIRES_IN,
  });
}

/**
 * التحقق من التوكن
 * مثل فحص البطاقة: هل هي مزوّرة أم حقيقية؟
 */
export function verifyToken(token: string): TokenPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as TokenPayload;
    return decoded;
  } catch (error) {
    // إذا كان التوكن مزوراً أو منتهي الصلاحية
    return null;
  }
}

/**
 * استخراج التوكن من رأس الطلب
 * نبحث عن التوكن في المكان الصحيح في الطلب
 */
export function extractTokenFromHeader(authHeader: string | null): string | null {
  if (!authHeader) return null;

  // التوكن يأتي بصيغة: Bearer eyJhbGciOiJIUzI1NiIs...
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return null;
  }

  return parts[1];
}