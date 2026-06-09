// ============================================
// منطق تجديد الـ Access Token
// ============================================

export async function refreshAccessToken(): Promise<boolean> {
  const refreshToken = localStorage.getItem('refreshToken');
  if (!refreshToken) return false;

  try {
    const res = await fetch('/api/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    const data = await res.json();
    if (data.success && data.data?.accessToken) {
      localStorage.setItem('accessToken', data.data.accessToken);
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * يتحقق هل الـ token سينتهي خلال ساعة
 */
export function isTokenExpiringSoon(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const payload = JSON.parse(atob(parts[1]));
    if (!payload.exp) return true;
    const expiresAt = payload.exp * 1000;
    const oneHourFromNow = Date.now() + 60 * 60 * 1000;
    return expiresAt < oneHourFromNow;
  } catch {
    return true;
  }
}
