// ============================================
// API الموردين - جلب / إضافة / تعديل / حذف الموردين
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const search = searchParams.get('search') || '';
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {
      companyId: payload!.companyId,
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { supplierCode: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [suppliers, total] = await Promise.all([
      prisma.supplier.findMany({
        where,
        orderBy: { name: 'asc' },
        skip,
        take: limit,
      }),
      prisma.supplier.count({ where }),
    ]);

    return successResponse({
      suppliers: suppliers.map((s) => ({
        ...s,
        balance: Number(s.balance),
        totalPurchases: Number(s.totalPurchases),
      })),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('خطأ في جلب الموردين:', error);
    return errorResponse('حدث خطأ أثناء جلب الموردين');
  }
}

export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { name, phone, email, address, taxNumber, supplierCode } = body;

    if (!name || !name.trim()) {
      return errorResponse('اسم المورد مطلوب');
    }

    // التحقق من عدم تكرار كود المورد
    if (supplierCode && supplierCode.trim()) {
      const existing = await prisma.supplier.findUnique({
        where: { supplierCode: supplierCode.trim() },
      });
      if (existing) return errorResponse('كود المورد مستخدم مسبقاً');
    }

    const newSupplier = await prisma.supplier.create({
      data: {
        companyId: payload!.companyId,
        name: name.trim(),
        phone: phone || null,
        email: email || null,
        address: address || null,
        taxNumber: taxNumber || null,
        supplierCode: supplierCode?.trim() || null,
      },
    });

    return successResponse(
      { ...newSupplier, balance: Number(newSupplier.balance), totalPurchases: Number(newSupplier.totalPurchases) },
      'تمت إضافة المورد بنجاح',
      201
    );
  } catch (error) {
    console.error('خطأ في إضافة المورد:', error);
    return errorResponse('حدث خطأ أثناء إضافة المورد');
  }
}

export async function PUT(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { id, name, phone, email, address, taxNumber, supplierCode, isActive } = body;

    if (!id) return errorResponse('يرجى تحديد المورد');

    const supplier = await prisma.supplier.findFirst({
      where: { id, companyId: payload!.companyId },
    });

    if (!supplier) return errorResponse('المورد غير موجود', 404);

    // التحقق من عدم تكرار كود المورد
    if (supplierCode && supplierCode.trim() && supplierCode.trim() !== supplier.supplierCode) {
      const existing = await prisma.supplier.findUnique({
        where: { supplierCode: supplierCode.trim() },
      });
      if (existing) return errorResponse('كود المورد مستخدم مسبقاً');
    }

    const updated = await prisma.supplier.update({
      where: { id },
      data: {
        name: name?.trim() || supplier.name,
        phone: phone !== undefined ? (phone || null) : supplier.phone,
        email: email !== undefined ? (email || null) : supplier.email,
        address: address !== undefined ? (address || null) : supplier.address,
        taxNumber: taxNumber !== undefined ? (taxNumber || null) : supplier.taxNumber,
        supplierCode: supplierCode !== undefined ? (supplierCode?.trim() || null) : supplier.supplierCode,
        isActive: isActive !== undefined ? isActive : supplier.isActive,
      },
    });

    return successResponse(
      { ...updated, balance: Number(updated.balance), totalPurchases: Number(updated.totalPurchases) },
      'تم تحديث بيانات المورد بنجاح'
    );
  } catch (error) {
    console.error('خطأ في تعديل المورد:', error);
    return errorResponse('حدث خطأ أثناء تعديل المورد');
  }
}

export async function DELETE(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) return errorResponse('يرجى تحديد المورد');

    const supplier = await prisma.supplier.findFirst({
      where: { id, companyId: payload!.companyId },
    });

    if (!supplier) return errorResponse('المورد غير موجود', 404);

    // التحقق: لا يوجد مشتريات مرتبطة
    const purchasesCount = await prisma.purchase.count({ where: { supplierId: id } });
    if (purchasesCount > 0) {
      return errorResponse(`لا يمكن حذف المورد — لديه ${purchasesCount} فاتورة مشتريات مرتبطة`);
    }

    await prisma.supplier.delete({ where: { id } });

    return successResponse(null, 'تم حذف المورد بنجاح');
  } catch (error) {
    console.error('خطأ في حذف المورد:', error);
    return errorResponse('حدث خطأ أثناء حذف المورد');
  }
}
