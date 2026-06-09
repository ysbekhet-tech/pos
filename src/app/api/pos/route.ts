// ============================================
// واجهة نقاط البيع
// بحث سريع عن المنتجات + إنشاء عملية بيع
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

// ============================================
// بحث سريع عن المنتجات لشاشة البيع
// ============================================
export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const categoryId = searchParams.get('categoryId') || '';

    // بناء شروط البحث
    const where: Record<string, unknown> = {
      companyId: payload!.companyId,
      isActive: true,
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (categoryId) {
      where.categoryId = categoryId;
    }

    // جلب المنتجات مع مخزون الفرع الحالي
    const products = await prisma.product.findMany({
      where,
      include: {
        category: { select: { id: true, name: true } },
        inventory: {
          where: { branchId: payload!.branchId || undefined },
          select: { quantity: true },
          take: 1,
        },
      },
      orderBy: { name: 'asc' },
      take: 50,
    });

    const formatted = products.map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      barcode: p.barcode,
      sellingPrice: p.sellingPrice,
      taxRate: p.taxRate,
      unitType: p.unitType,
      category: p.category,
      stock: p.inventory[0]?.quantity || 0,
    }));

    return successResponse(formatted);
  } catch (error) {
    console.error('خطأ في بحث المنتجات:', error);
    return errorResponse('حدث خطأ أثناء البحث عن المنتجات');
  }
}

// ============================================
// إنشاء عملية بيع جديدة (مع التحقق من الشيفت)
// ============================================
export async function POST(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    // === 1. التحقق من وجود شيفت مفتوح (حارس الأمان) ===
    const activeShift = await prisma.shift.findFirst({
      where: {
        userId: payload!.userId,
        status: 'open',
      },
    });

    if (!activeShift) {
      return errorResponse('⚠️ لا يمكن إتمام البيع! لا توجد وردية مفتوحة. يرجى فتح الخزنة أولاً.');
    }
    // ==================================================

    const body = await request.json();
    const {
      items,
      customerId,
      discountType,
      discountAmount,
      payments,
      notes,
    } = body;

    // التحقق من وجود منتجات
    if (!items || items.length === 0) {
      return errorResponse('يرجى إضافة منتجات للفاتورة');
    }

    // حساب المجاميع
    let subtotal = 0;
    let totalTax = 0;

    const processedItems = items.map((item: {
      productId: string;
      quantity: number;
      price: number;
      taxRate: number;
      discountAmount?: number;
    }) => {
      const itemTotal = item.price * item.quantity;
      const itemDiscount = item.discountAmount || 0;
      const afterDiscount = itemTotal - itemDiscount;
      const itemTax = afterDiscount * (item.taxRate / 100);

      subtotal += afterDiscount;
      totalTax += itemTax;

      return {
        productId: item.productId,
        quantity: item.quantity,
        price: item.price,
        discountAmount: item.discountAmount || 0,
        taxRate: item.taxRate,
        taxAmount: itemTax,
        total: afterDiscount + itemTax,
      };
    });

    // حساب الخصم العام
    let generalDiscount = 0;
    if (discountType === 'percentage' && discountAmount) {
      generalDiscount = (subtotal * discountAmount) / 100;
    } else if (discountType === 'fixed' && discountAmount) {
      generalDiscount = discountAmount;
    }

    const totalAmount = subtotal - generalDiscount + totalTax;
    const paidAmount = payments?.reduce((sum: number, p: { amount: number }) => sum + p.amount, 0) || 0;
    const changeAmount = paidAmount > totalAmount ? paidAmount - totalAmount : 0;
    const remainingAmount = totalAmount - paidAmount;

    // إنشاء الفاتورة في عملية واحدة
    const sale = await prisma.$transaction(async (tx) => {
      // ١. إنشاء رقم الفاتورة
      const now = new Date();
      const invoiceNum = `SL-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`;

      // ٢. التحقق من المخزون وتحديثه
      for (const item of items) {
        const inv = await tx.inventory.findFirst({
          where: {
            productId: item.productId,
            branchId: payload!.branchId || undefined,
            companyId: payload!.companyId,
          },
        });

        if (!inv) {
          throw new Error(`المنتج غير موجود في مخزون هذا الفرع`);
        }

        if (inv.quantity < item.quantity) {
          const prod = await tx.product.findUnique({ where: { id: item.productId } });
          throw new Error(`الكمية المتاحة من "${prod?.name}" هي ${inv.quantity} فقط`);
        }
      }

      // ٣. إنشاء الفاتورة
      const newSale = await tx.sale.create({
        data: {
          companyId: payload!.companyId,
          branchId: payload!.branchId || '',
          userId: payload!.userId,
          customerId: customerId || null,
          invoiceNumber: invoiceNum,
          type: 'retail',
          status: 'completed',
          subtotal,
          discountAmount: generalDiscount,
          discountType: discountType || null,
          taxAmount: totalTax,
          totalAmount,
          paidAmount,
          changeAmount,
          remainingAmount: remainingAmount > 0 ? remainingAmount : 0,
          notes: notes || null,
          shiftId: activeShift.id, // <== ربط الفاتورة بالشيفت
        },
      });

      // ٤ و ٥. تفاصيل الفاتورة وخصم المخزون بنظام FIFO
      for (const item of processedItems) {
        // البحث عن دفعات المخزون لخصم الكميات وحساب التكلفة الفعلية
        let qtyToDeduct = item.quantity;
        let totalCostForThisItem = 0;

        const batches = await tx.inventoryBatch.findMany({
           where: { 
             productId: item.productId, 
             companyId: payload!.companyId,
             branchId: payload!.branchId || undefined,
             status: 'active', 
             remainingQty: { gt: 0 } 
           },
           orderBy: { createdAt: 'asc' }
        });

        for (const batch of batches) {
           if (qtyToDeduct <= 0) break;
           const deductFromBatch = Math.min(qtyToDeduct, batch.remainingQty);
           qtyToDeduct -= deductFromBatch;
           totalCostForThisItem += deductFromBatch * Number(batch.costPrice);

           await tx.inventoryBatch.update({
             where: { id: batch.id },
             data: {
               remainingQty: { decrement: deductFromBatch },
               status: (batch.remainingQty - deductFromBatch <= 0) ? 'exhausted' : 'active'
             }
           });
        }

        // إذا كان هناك كمية لم تجد دفعات كافية، نحسب الباقي بتكلفة المنتج الحالية
        if (qtyToDeduct > 0) {
           const prod = await tx.product.findUnique({ where: { id: item.productId } });
           totalCostForThisItem += qtyToDeduct * Number(prod?.costPrice || 0);
        }

        const exactCostPrice = item.quantity > 0 ? (totalCostForThisItem / item.quantity) : 0;

        // إضافة تفصيل الفاتورة بالتكلفة الدقيقة
        const product = await tx.product.findUnique({
          where: { id: item.productId },
          select: { name: true },
        });

        await tx.saleItem.create({
          data: {
            saleId: newSale.id,
            productId: item.productId,
            productName: product?.name || '',
            quantity: item.quantity,
            price: item.price,
            costPrice: exactCostPrice, // تكلفة FIFO الحقيقية
            discountAmount: item.discountAmount,
            taxRate: item.taxRate,
            taxAmount: item.taxAmount,
            total: item.total,
          },
        });

        // خصم المخزون الإجمالي
        await tx.inventory.updateMany({
          where: {
            productId: item.productId,
            branchId: payload!.branchId || undefined,
            companyId: payload!.companyId,
          },
          data: {
            quantity: { decrement: item.quantity },
          },
        });

        // تسجيل حركة المخزون
        const inv = await tx.inventory.findFirst({
          where: {
            productId: item.productId,
            branchId: payload!.branchId || undefined,
            companyId: payload!.companyId,
          },
        });

        if (inv) {
          await tx.inventoryTransaction.create({
            data: {
              inventoryId: inv.id,
              type: 'sale',
              quantity: -item.quantity,
              referenceId: newSale.id,
              notes: `بيع - فاتورة ${invoiceNum}`,
            },
          });
        }
      }

      // ٦. تسجيل كشف حساب العميل والمدفوعات
      if (customerId) {
        const customer = await tx.customer.update({
           where: { id: customerId },
           data: {
             balance: { increment: remainingAmount > 0 ? remainingAmount : 0 },
             totalPurchases: { increment: totalAmount },
           }
        });

        await tx.customerLedger.create({
           data: {
             companyId: payload!.companyId,
             customerId,
             type: 'invoice',
             amount: totalAmount,
             balanceAfter: Number(customer.balance) - Number(paidAmount),
             referenceId: newSale.id,
             description: `فاتورة مبيعات رقم ${invoiceNum}`
           }
        });

        if (paidAmount > 0) {
           await tx.customerLedger.create({
             data: {
               companyId: payload!.companyId,
               customerId,
               type: 'payment',
               amount: paidAmount,
               balanceAfter: Number(customer.balance),
               referenceId: newSale.id,
               description: `دفعة لفاتورة رقم ${invoiceNum}`
             }
           });
        }
      }

      // إضافة المدفوعات
      if (payments && payments.length > 0) {
        for (const pay of payments) {
          await tx.payment.create({
            data: {
              companyId: payload!.companyId,
              paymentMethodId: pay.paymentMethodId,
              saleId: newSale.id,
              amount: pay.amount,
              referenceNumber: pay.referenceNumber || null,
            },
          });
        }
      }

      // === ربط المدفوعات النقدية بالخزنة ===
      if (activeShift.cashRegisterId && payments && payments.length > 0) {
        const cashPaymentMethods = await tx.paymentMethod.findMany({
          where: {
            companyId: payload!.companyId,
            type: { in: ['cash', 'money'] },
          },
          select: { id: true },
        });
        const cashMethodIds = new Set(cashPaymentMethods.map(m => m.id));
        const totalCashPaid = payments
          .filter((p: { paymentMethodId: string; amount: number }) => cashMethodIds.has(p.paymentMethodId))
          .reduce((sum: number, p: { paymentMethodId: string; amount: number }) => sum + p.amount, 0);

        if (totalCashPaid > 0) {
          // زيادة رصيد خزنة الكاشير
          await tx.cashRegister.update({
            where: { id: activeShift.cashRegisterId },
            data: { balance: { increment: totalCashPaid } },
          });

          // تسجيل حركة الخزينة
          await tx.cashRegisterMovement.create({
            data: {
              companyId: payload!.companyId,
              toRegisterId: activeShift.cashRegisterId,
              type: 'sale',
              amount: totalCashPaid,
              balanceAfter: 0,
              description: `بيع نقدي - فاتورة ${invoiceNum}`,
              referenceType: 'sale',
              referenceId: newSale.id,
              createdBy: payload!.userId,
            },
          });
        }
      }

      // === ربط المدفوعات غير النقدية (فيزا/محفظة) بالحسابات المالية ===
      if (payments && payments.length > 0) {
        for (const pay of payments) {
          const method = await tx.paymentMethod.findUnique({
            where: { id: pay.paymentMethodId },
          });

          // لو طريقة الدفع مش نقدية (card, wallet)
          if (method && method.type !== 'cash' && method.type !== 'money') {
            // تحديد نوع الحساب المالي المناسب
            const accountType = method.type === 'card' ? 'bank' : 'mobile_wallet';

            const account = await tx.financialAccount.findFirst({
              where: {
                companyId: payload!.companyId,
                type: accountType,
                isActive: true,
              },
              orderBy: { createdAt: 'asc' },
            });

            if (account) {
              // زيادة رصيد الحساب البنكي/المحفظة
              await tx.financialAccount.update({
                where: { id: account.id },
                data: { balance: { increment: pay.amount } },
              });

              // تسجيل حركة مالية
              await tx.financialTransaction.create({
                data: {
                  companyId: payload!.companyId,
                  accountId: account.id,
                  type: 'deposit',
                  amount: pay.amount,
                  referenceType: 'sale',
                  referenceId: newSale.id,
                  description: `بيع ${method.name} - فاتورة ${invoiceNum}`,
                },
              });
            }
          }
        }
      }

      return newSale;
    });

    // جلب الفاتورة الكاملة مع تفاصيلها
    const fullSale = await prisma.sale.findUnique({
      where: { id: sale.id },
      include: {
        items: true,
        payments: {
          include: {
            paymentMethod: { select: { name: true } },
          },
        },
        customer: { select: { name: true, phone: true } },
        user: { select: { fullName: true } },
        branch: { select: { name: true } },
      },
    });

    // تسجيل المراجعة
    await prisma.auditLog.create({
      data: {
        companyId: payload!.companyId,
        userId: payload!.userId,
        action: 'create',
        module: 'pos',
        entityId: sale.id,
        entityType: 'sale',
        details: {
          invoiceNumber: sale.invoiceNumber,
          totalAmount: sale.totalAmount,
          itemsCount: items.length,
          paymentMethod: payments?.[0]?.paymentMethodId || 'cash',
        },
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
      },
    });

    return successResponse(fullSale, 'تم إتمام عملية البيع بنجاح', 201);
  } catch (error: unknown) {
    console.error('خطأ في إنشاء عملية البيع:', error);
    const message = error instanceof Error ? error.message : 'حدث خطأ أثناء إنشاء عملية البيع';
    return errorResponse(message);
  }
}