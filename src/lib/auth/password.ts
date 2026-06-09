// ============================================
// ملف تشفير وفك تشفير كلمات المرور
// نحن لا نخزن كلمات المرور واضحة!
// نُشفّرها حتى لو سُرقت قاعدة البيانات لا يستطيع أحد قراءتها
// ============================================

import bcrypt from 'bcryptjs';

// عدد مرات التشفير - كلما زاد الرقم كان أكثر أماناً لكن أبطأ
const SALT_ROUNDS = 12;

/**
 * تشفير كلمة المرور
 * تحويل "123456" إلى شيء مثل "$2a$12$Xk..."
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * التحقق من كلمة المرور
 * مقارنة كلمة المرور اللي أدخلها المستخدم مع المشفرة في قاعدة البيانات
 */
export async function verifyPassword(
  plainPassword: string,
  hashedPassword: string
): Promise<boolean> {
  return bcrypt.compare(plainPassword, hashedPassword);
}