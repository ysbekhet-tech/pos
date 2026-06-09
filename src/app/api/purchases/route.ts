// ============================================
// API المشتريات - جلب قائمة الفواتير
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
        { invoiceNumber: { contains: search, mode: 'insensitive' } },
        { supplierInvoice: { contains: search, mode: 'insensitive' } },
        { supplier: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [purchases, total] = await Promise.all([
      prisma.purchase.findMany({
        where,
        include: {
          supplier: { select: { name: true } },
          user: { select: { fullName: true } },
          branch: { select: { name: true } },
          _count: { select: { items: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.purchase.count({ where }),
    ]);

    return successResponse({
      purchases: purchases.map((p) => ({
        ...p,
        totalAmount: Number(p.totalAmount),
        paidAmount: Number(p.paidAmount),
        remainingAmount: Number(p.remainingAmount),
      })),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('خطأ في جلب المشتريات:', error);
    return errorResponse('حدث خطأ أثناء جلب المشتريات');
  }
}

export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { supplierId, supplierInvoice, items, subtotal, discountAmount, taxAmount, totalAmount, paidAmount, paymentMethodId, notes } = body;

    if (!items || !items.length) {
      return errorResponse('يجب إضافة منتجات للفاتورة');
    }

    const remainingAmount = totalAmount - paidAmount;
    const status = remainingAmount <= 0 ? 'paid' : remainingAmount === totalAmount ? 'unpaid' : 'partial';

    // استخدام Transaction لضمان حفظ كل شيء معاً
    const result = await prisma.$transaction(async (tx) => {
      // 1. إنشاء الفاتورة
      const purchase = await tx.purchase.create({
        data: {
          companyId: payload!.companyId,
          branchId: payload!.branchId || '',
          userId: payload!.userId,
          supplierId: supplierId || null,
          invoiceNumber: `PUR-${Date.now().toString().slice(-6)}`,
          supplierInvoice,
          status,
          subtotal,
          discountAmount,
          taxAmount,
          totalAmount,
          paidAmount,
          remainingAmount,
          notes,
        },
      });

      // 2. إنشاء تفاصيل الفاتورة وتحديث المخزون وإضافة الدفعات (FIFO)
      for (const item of items) {
        // أ. إنشاء تفاصيل الفاتورة
        const purchaseItem = await tx.purchaseItem.create({
           data: {
             purchaseId: purchase.id,
             productId: item.productId,
             productName: item.productName,
             quantity: item.quantity,
             price: item.costPrice,
             total: item.total,
           }
        });

        // ب. تحديث أو إنشاء المخزون العام
        const existingInventory = await tx.inventory.findFirst({
          where: { branchId: payload!.branchId || '', productId: item.productId },
        });

        let inventory;
        if (existingInventory) {
          inventory = await tx.inventory.update({
            where: { id: existingInventory.id },
            data: { quantity: { increment: item.quantity } },
          });
        } else {
          inventory = await tx.inventory.create({
            data: {
              companyId: payload!.companyId,
              branchId: payload!.branchId || '',
              productId: item.productId,
              quantity: item.quantity,
            },
          });
        }

        // ج. إنشاء دفعة مخزون جديدة (FIFO)
        await tx.inventoryBatch.create({
          data: {
            companyId: payload!.companyId,
            branchId: payload!.branchId || '',
            inventoryId: inventory.id,
            productId: item.productId,
            purchaseItemId: purchaseItem.id,
            quantity: item.quantity,
            remainingQty: item.quantity,
            costPrice: item.costPrice,
            status: 'active'
          }
        });

        // د. تسجيل حركة المخزون
        await tx.inventoryTransaction.create({
          data: {
            inventoryId: inventory.id,
            type: 'purchase',
            quantity: item.quantity,
            referenceId: purchase.id,
            notes: `فاتورة مشتريات رقم ${purchase.invoiceNumber}`,
          },
        });

        // هـ. تحديث سعر التكلفة الافتراضي للمنتج كمرجع سريع
        await tx.product.update({
          where: { id: item.productId },
          data: { costPrice: item.costPrice },
        });
      }

      // 3. تحديث حساب المورد وإضافة كشف الحساب
      if (supplierId) {
        const supplier = await tx.supplier.update({
          where: { id: supplierId },
          data: {
            balance: { increment: remainingAmount }, // إضافة الباقي كديون
            totalPurchases: { increment: totalAmount }, // زيادة إجمالي التعاملات
          },
        });

        // تسجيل الفاتورة في كشف حساب المورد
        await tx.supplierLedger.create({
           data: {
             companyId: payload!.companyId,
             supplierId,
             type: 'invoice',
             amount: totalAmount,
             balanceAfter: Number(supplier.balance) - Number(paidAmount), // الرصيد بعد الفاتورة وقبل الدفع إن وجد
             referenceId: purchase.id,
             description: `فاتورة مشتريات رقم ${purchase.invoiceNumber}`
           }
        });

        // إذا كان هناك مبلغ مدفوع، نسجل دفعة في كشف الحساب أيضاً
        if (paidAmount > 0) {
           await tx.supplierLedger.create({
             data: {
               companyId: payload!.companyId,
               supplierId,
               type: 'payment',
               amount: paidAmount,
               balanceAfter: Number(supplier.balance), // الرصيد النهائي الحالي
               referenceId: purchase.id,
               description: `دفعة لفاتورة رقم ${purchase.invoiceNumber}`
             }
          });
        }
      }

      // 4. تسجيل الدفعة في الخزينة/الحسابات إذا تم الدفع
      if (paidAmount > 0 && paymentMethodId) {
        // البحث عن الحساب المالي المرتبط بطريقة الدفع دي، حالياً هنعتمد ان PaymentMethod بتشير الخزينة كتمثيل مبسط
        // أو ننشئ Payment وننشئ FinancialTransaction على الخزينة الرئيسية مؤقتاً لحين ربط الدفع بخزينة محددة من الـ UI
        await tx.payment.create({
          data: {
            companyId: payload!.companyId,
            paymentMethodId,
            purchaseId: purchase.id,
            amount: paidAmount,
            notes: `دفعة لفاتورة مشتريات ${purchase.invoiceNumber}`,
          },
        });

        // ملاحظة: لربط الدفع بـ FinancialAccount حقيقي، يجب تعديل واجهة الدفع لاختيار (الخزينة) بدلاً من طريقة الدفع القديمة.
        // تم تأجيل إضافة FinancialTransaction هنا لحين تعديل الـ UI الخاص بطرق الدفع لاختيار AccountId.
      }

      return purchase;
    });

    return successResponse(result, 'تم إنشاء فاتورة المشتريات بنجاح', 201);
  } catch (error) {
    console.error('خطأ في إنشاء الفاتورة:', error);
    return errorResponse('حدث خطأ أثناء حفظ فاتورة المشتريات');
  }
}
