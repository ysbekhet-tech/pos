import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse, notFoundResponse } from '@/lib/utils/response';

// ============================================
// GET — عرض الطلبات
// ============================================
export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'pending';

    const returns = await prisma.return.findMany({
      where: {
        companyId: payload!.companyId,
        status,
      },
      include: {
        user:     { select: { id: true, fullName: true } },
        customer: { select: { id: true, name: true, phone: true } },
        branch:   { select: { id: true, name: true } },
        items: {
          include: {
            product: { select: { id: true, name: true, sku: true, sellingPrice: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // نجيب بيانات الـ sale لكل return منفصلة
    const returnsWithSale = await Promise.all(
      returns.map(async (ret) => {
        const sale = await prisma.sale.findUnique({
          where: { id: ret.referenceId },
          select: { id: true, invoiceNumber: true, status: true, totalAmount: true },
        });
        return { ...ret, sale };
      })
    );

    return successResponse(returnsWithSale);
  } catch (error) {
    console.error('خطأ في عرض الطلبات:', error);
    return errorResponse('حدث خطأ أثناء تحميل الطلبات');
  }
}

// ============================================
// POST — إنشاء طلب جديد
// ============================================
export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { type, referenceId, customerId, items, reason } = body;

    if (!type || !referenceId || !reason) {
      return errorResponse('يرجى تحديد نوع الطلب ورقم الفاتورة والسبب');
    }

    const sale = await prisma.sale.findUnique({
      where: { id: referenceId },
    });

    if (!sale) return notFoundResponse('الفاتورة غير موجودة');
    if (sale.status === 'cancelled') return errorResponse('هذه الفاتورة ملغاة مسبقاً');

    const now = new Date();
    const returnNumber = `RET-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`;

    const returnRecord = await prisma.return.create({
      data: {
        companyId:    payload!.companyId,
        branchId:     sale.branchId,
        userId:       payload!.userId,
        type,
        referenceId,
        returnNumber,
        customerId:   customerId || sale.customerId || null,
        subtotal:     sale.subtotal,
        taxAmount:    sale.taxAmount,
        totalAmount:  type === 'sale_cancel' ? sale.totalAmount : 0,
        refundAmount: 0,
        notes:        reason,
        status:       'pending',
      },
    });

    if (type === 'sale_return' && items?.length > 0) {
      for (const item of items) {
        const product = await prisma.product.findUnique({
          where: { id: item.productId },
          select: { name: true, sellingPrice: true, taxRate: true },
        });

        if (product) {
          const itemTotal = Number(product.sellingPrice) * item.quantity;
          const itemTax   = itemTotal * (Number(product.taxRate) / 100);

          await prisma.returnItem.create({
            data: {
              returnId:    returnRecord.id,
              productId:   item.productId,
              productName: product.name,
              quantity:    item.quantity,
              price:       product.sellingPrice,
              total:       itemTotal + itemTax,
            },
          });
        }
      }

      const returnItems = await prisma.returnItem.findMany({
        where: { returnId: returnRecord.id },
      });
      const total = returnItems.reduce((sum, i) => sum + Number(i.total), 0);
      await prisma.return.update({
        where: { id: returnRecord.id },
        data:  { totalAmount: total, refundAmount: total },
      });
    }

    await prisma.auditLog.create({
      data: {
        companyId:  payload!.companyId,
        userId:     payload!.userId,
        action:     'create',
        module:     'returns',
        entityId:   returnRecord.id,
        entityType: 'return',
        details: {
          type,
          invoiceNumber: sale.invoiceNumber,
          returnNumber,
          reason,
          requestedBy: payload!.userId,
          itemsCount:  items?.length || 0,
        },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent:  request.headers.get('user-agent')      || 'unknown',
      },
    });

    const fullReturn = await prisma.return.findUnique({
      where: { id: returnRecord.id },
      include: {
        user:     { select: { fullName: true } },
        customer: { select: { id: true, name: true, phone: true } },
        branch:   { select: { id: true, name: true } },
        items: {
          include: {
            product: { select: { name: true, sku: true } },
          },
        },
      },
    });

    // نضيف بيانات الـ sale يدوياً
    return successResponse(
      { ...fullReturn, sale },
      type === 'sale_cancel' ? 'تم إرسال طلب إلغاء الفاتورة' : 'تم إرسال طلب الاسترجاع',
      201
    );
  } catch (error) {
    console.error('خطأ في إنشاء الطلب:', error);
    return errorResponse('حدث خطأ أثناء إرسال الطلب');
  }
}

// ============================================
// PUT — الموافقة أو الرفض
// ============================================
export async function PUT(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const body = await request.json();
    const { id, action, notes } = body;

    if (!id || !action) return errorResponse('يرجى تحديد الطلب والإجراء');
    if (action !== 'approve' && action !== 'reject') {
      return errorResponse('الإجراء يجب أن يكون approve أو reject');
    }

    // جيب الـ return مع الـ items فقط (مفيش علاقة sale في الـ schema)
    const returnRecord = await prisma.return.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            product: { select: { name: true } },
          },
        },
      },
    });

    if (!returnRecord) return notFoundResponse('الطلب غير موجود');

    if (returnRecord.status !== 'pending') {
      return errorResponse(
        `الطلب ${returnRecord.status === 'approved' ? 'مُوافق عليه بالفعل' : 'مرفوض بالفعل'}`
      );
    }

    if (payload!.role !== 'مدير النظام') {
      return errorResponse('فقط المدير يمكنه الموافقة أو الرفض', 403);
    }

    if (action === 'reject') {
      await prisma.return.update({
        where: { id },
        data:  { status: 'rejected', notes: notes || 'مرفوض من المدير' },
      });
      return successResponse(null, 'تم رفض الطلب');
    }

    // جيب الـ sale المرتبطة عن طريق referenceId
    const linkedSale = await prisma.sale.findUnique({
      where: { id: returnRecord.referenceId },
      select: { branchId: true, invoiceNumber: true },
    });

    if (!linkedSale) return notFoundResponse('الفاتورة المرتبطة غير موجودة');

    // ============= موافقة =============
    await prisma.$transaction(async (tx) => {
      await tx.return.update({
        where: { id },
        data:  { status: 'approved', notes: notes || null },
      });

      if (returnRecord.type === 'sale_cancel') {
        await tx.sale.update({
          where: { id: returnRecord.referenceId },
          data:  { status: 'cancelled' },
        });

        const saleItems = await tx.saleItem.findMany({
          where: { saleId: returnRecord.referenceId },
        });

        for (const item of saleItems) {
          const inv = await tx.inventory.findFirst({
            where: { productId: item.productId, branchId: linkedSale.branchId },
          });
          if (inv) {
            await tx.inventory.update({
              where: { id: inv.id },
              data:  { quantity: { increment: item.quantity } },
            });
            await tx.inventoryTransaction.create({
              data: {
                inventoryId: inv.id,
                type:        'return',
                quantity:    item.quantity,
                referenceId: id,
                notes:       `إلغاء فاتورة ${linkedSale.invoiceNumber}`,
              },
            });
          }
        }

      } else if (returnRecord.type === 'sale_return') {
        for (const item of returnRecord.items) {
          const inv = await tx.inventory.findFirst({
            where: { productId: item.productId, branchId: linkedSale.branchId },
          });
          if (inv) {
            await tx.inventory.update({
              where: { id: inv.id },
              data:  { quantity: { increment: item.quantity } },
            });
            await tx.inventoryTransaction.create({
              data: {
                inventoryId: inv.id,
                type:        'return',
                quantity:    item.quantity,
                referenceId: id,
                notes:       `استرجاع منتج - ${item.product?.name || ''} - ${returnRecord.returnNumber}`,
              },
            });
          }
        }
      }

      await tx.auditLog.create({
        data: {
          companyId:  payload!.companyId,
          userId:     payload!.userId,
          action:     'update',
          module:     'returns',
          entityId:   id,
          entityType: 'return',
          details: {
            action:        'approved',
            type:          returnRecord.type,
            invoiceNumber: linkedSale.invoiceNumber,
            returnNumber:  returnRecord.returnNumber,
            refundAmount:  returnRecord.refundAmount,
            approvedBy:    payload!.userId,
          },
          ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
          userAgent:  request.headers.get('user-agent')      || 'unknown',
        },
      });
    });

    return successResponse(
      null,
      returnRecord.type === 'sale_cancel'
        ? 'تم إلغاء الفاتورة وإرجاع المخزون'
        : 'تم الموافقة على الاسترجاع وإرجاع المخزون'
    );
  } catch (error) {
    console.error('خطأ في معالجة الطلب:', error);
    return errorResponse('حدث خطأ أثناء معالجة الطلب');
  }
}