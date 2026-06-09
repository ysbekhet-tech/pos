// ============================================
// API إعدادات الشركة
// GET/PUT بيانات الشركة + GET/PUT الإعدادات المالية
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

// ============================================
// GET: جلب بيانات الشركة + الإعدادات المالية معاً
// ============================================
export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const company = await prisma.company.findUnique({
      where: { id: payload!.companyId },
      select: {
        id: true,
        name: true,
        nameEn: true,
        phone: true,
        email: true,
        address: true,
        taxNumber: true,
        commercialRegister: true,
        logo: true,
        subscriptionPlan: true,
        maxBranches: true,
        maxUsers: true,
        maxProducts: true,
        isActive: true,
        createdAt: true,
        settings: true,
      },
    });

    if (!company) return errorResponse('الشركة غير موجودة', 404);

    // لو مفيش settings بعد، ارجع القيم الافتراضية
    const defaultSettings = {
      currencySymbol: 'ج.م',
      currencyCode: 'EGP',
      currencyPosition: 'after',
      defaultTaxRate: 14,
      taxIncludedInPrice: false,
      taxLabel: 'ضريبة القيمة المضافة',
      salePreffix: 'SL-',
      purchasePrefix: 'PO-',
      returnPrefix: 'RET-',
      receiptHeader: null,
      receiptFooter: null,
      receiptShowTax: true,
      receiptShowLogo: false,
      receiptWidth: '80mm',
      allowNegativeStock: false,
      lowStockAlert: true,
      enableLoyaltyPoints: false,
      pointsPerCurrency: 1,
    };

    return successResponse({
      ...company,
      settings: company.settings
        ? {
            ...company.settings,
            defaultTaxRate: Number(company.settings.defaultTaxRate),
            pointsPerCurrency: Number(company.settings.pointsPerCurrency),
          }
        : defaultSettings,
    });
  } catch (error) {
    console.error('خطأ في جلب إعدادات الشركة:', error);
    return errorResponse('حدث خطأ أثناء جلب بيانات الشركة');
  }
}

// ============================================
// PUT: تحديث بيانات الشركة و/أو الإعدادات المالية
// ============================================
export async function PUT(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { type = 'company', ...data } = body;

    if (type === 'company') {
      // تحديث بيانات الشركة الأساسية
      const { name, nameEn, phone, email, address, taxNumber, commercialRegister, logo } = data;

      if (!name || !name.trim()) return errorResponse('اسم الشركة مطلوب');

      const updated = await prisma.company.update({
        where: { id: payload!.companyId },
        data: {
          name: name.trim(),
          nameEn: nameEn?.trim() || null,
          phone: phone?.trim() || null,
          email: email?.trim() || null,
          address: address?.trim() || null,
          taxNumber: taxNumber?.trim() || null,
          commercialRegister: commercialRegister?.trim() || null,
          logo: logo?.trim() || null,
        },
        select: {
          id: true, name: true, nameEn: true, phone: true,
          email: true, address: true, taxNumber: true,
          commercialRegister: true, logo: true,
        },
      });

      await prisma.auditLog.create({
        data: {
          companyId: payload!.companyId,
          userId: payload!.userId,
          action: 'update',
          module: 'settings',
          entityId: payload!.companyId,
          entityType: 'company',
          details: { action: 'update_company_info' },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
        },
      });

      return successResponse(updated, 'تم تحديث بيانات الشركة بنجاح');
    }

    if (type === 'financial') {
      // تحديث الإعدادات المالية والتشغيلية
      const {
        currencySymbol, currencyCode, currencyPosition,
        defaultTaxRate, taxIncludedInPrice, taxLabel,
        salePreffix, purchasePrefix, returnPrefix,
        receiptHeader, receiptFooter, receiptShowTax,
        receiptShowLogo, receiptWidth,
        allowNegativeStock, lowStockAlert,
        enableLoyaltyPoints, pointsPerCurrency,
      } = data;

      const settingsData = {
        companyId: payload!.companyId,
        currencySymbol: currencySymbol?.trim() || 'ج.م',
        currencyCode: currencyCode?.trim() || 'EGP',
        currencyPosition: currencyPosition || 'after',
        defaultTaxRate: parseFloat(defaultTaxRate) || 14,
        taxIncludedInPrice: Boolean(taxIncludedInPrice),
        taxLabel: taxLabel?.trim() || 'ضريبة القيمة المضافة',
        salePreffix: salePreffix?.trim() || 'SL-',
        purchasePrefix: purchasePrefix?.trim() || 'PO-',
        returnPrefix: returnPrefix?.trim() || 'RET-',
        receiptHeader: receiptHeader?.trim() || null,
        receiptFooter: receiptFooter?.trim() || null,
        receiptShowTax: Boolean(receiptShowTax),
        receiptShowLogo: Boolean(receiptShowLogo),
        receiptWidth: receiptWidth || '80mm',
        allowNegativeStock: Boolean(allowNegativeStock),
        lowStockAlert: Boolean(lowStockAlert),
        enableLoyaltyPoints: Boolean(enableLoyaltyPoints),
        pointsPerCurrency: parseFloat(pointsPerCurrency) || 1,
      };

      // upsert — ينشئ لو مش موجود أو يحدث لو موجود
      const updated = await prisma.companySettings.upsert({
        where: { companyId: payload!.companyId },
        create: settingsData,
        update: settingsData,
      });

      await prisma.auditLog.create({
        data: {
          companyId: payload!.companyId,
          userId: payload!.userId,
          action: 'update',
          module: 'settings',
          entityId: payload!.companyId,
          entityType: 'company_settings',
          details: { action: 'update_financial_settings' },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent: request.headers.get('user-agent') || 'unknown',
        },
      });

      return successResponse(
        { ...updated, defaultTaxRate: Number(updated.defaultTaxRate), pointsPerCurrency: Number(updated.pointsPerCurrency) },
        'تم حفظ الإعدادات المالية بنجاح'
      );
    }

    return errorResponse('نوع التحديث غير صحيح');
  } catch (error) {
    console.error('خطأ في تحديث إعدادات الشركة:', error);
    return errorResponse('حدث خطأ أثناء تحديث بيانات الشركة');
  }
}
