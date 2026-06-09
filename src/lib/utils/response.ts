// ============================================
// ملف الردود الموحدة
// بدل ما نكتب رد مختلف كل مرة، نستخدم دوال جاهزة
// كل الردود لها شكل موحد ونظام صحيح
// ============================================

import { NextResponse } from 'next/server';

// نوع البيانات العامة
type ApiResponse<T = unknown> = {
  success: boolean;
  message: string;
  data?: T;
  errors?: Record<string, string[]>;
};

/**
 * رد نجاح
 * يُرسل عندما كل شيء تم بشكل صحيح
 */
export function successResponse<T>(
  data: T,
  message: string = 'تمت العملية بنجاح',
  statusCode: number = 200
): NextResponse<ApiResponse<T>> {
  return NextResponse.json(
    {
      success: true,
      message,
      data,
    },
    { status: statusCode }
  );
}

/**
 * رد خطأ
 * يُرسل عندما يحصل مشكلة
 */
export function errorResponse(
  message: string = 'حدث خطأ ما',
  statusCode: number = 400,
  errors?: Record<string, string[]>
): NextResponse<ApiResponse> {
  return NextResponse.json(
    {
      success: false,
      message,
      errors,
    },
    { status: statusCode }
  );
}

/**
 * رد عدم المصادقة (غير مسجل الدخول)
 * يُرسل عندما يحاول شخص الوصول لشيء بدون تصريح
 */
export function unauthorizedResponse(
  message: string = 'يرجى تسجيل الدخول أولاً'
): NextResponse<ApiResponse> {
  return NextResponse.json(
    {
      success: false,
      message,
    },
    { status: 401 }
  );
}

/**
 * رد محظور (ليس لديه صلاحية)
 * يُرسل عندما يكون المستخدم مسجل لكن ليس لديه حق الوصول
 */
export function forbiddenResponse(
  message: string = 'ليس لديك صلاحية للقيام بهذه العملية'
): NextResponse<ApiResponse> {
  return NextResponse.json(
    {
      success: false,
      message,
    },
    { status: 403 }
  );
}

/**
 * رد غير موجود
 * يُرسل عندما نبحث عن شيء لا يوجد
 */
export function notFoundResponse(
  message: string = 'الصفحة أو البيانات المطلوبة غير موجودة'
): NextResponse<ApiResponse> {
  return NextResponse.json(
    {
      success: false,
      message,
    },
    { status: 404 }
  );
}