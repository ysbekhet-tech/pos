// ============================================
// واجهة برمجية للتقارير
// تجلب: المبيعات - المشتريات - المخزون - الموظفين - الأرباح
// ============================================

import { NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { Prisma } from '@prisma/client';
import { authenticateRequest } from '@/lib/auth/middleware';
import { successResponse, errorResponse } from '@/lib/utils/response';

export async function GET(request: NextRequest) {
  const { payload, response } = authenticateRequest(request);
  if (response) return response;

  try {
    const { searchParams } = new URL(request.url);
    const period = searchParams.get('period') || '30';
    const branchId = searchParams.get('branchId') || '';
    const companyId = payload!.companyId;

    // حساب تاريخ البداية
    const days = parseInt(period);
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    startDate.setHours(0, 0, 0, 0);

    const endDate = new Date();
    endDate.setHours(23, 59, 59, 999);

    // فلتر الفرع
    const branchFilter = branchId ? { branchId } : {};

    // ============================================
    // ١. إحصائيات المبيعات العامة
    // ============================================
    const salesStats = await prisma.sale.aggregate({
      where: {
        companyId,
        ...branchFilter,
        status: 'completed',
        createdAt: { gte: startDate, lte: endDate },
      },
      _sum: {
        totalAmount: true,
        taxAmount: true,
        discountAmount: true,
        paidAmount: true,
      },
      _count: { id: true },
      _avg: { totalAmount: true },
    });

    // ============================================
    // ٢. إحصائيات المشتريات
    // ============================================
    const purchasesStats = await prisma.purchase.aggregate({
      where: {
        companyId,
        ...branchFilter,
        createdAt: { gte: startDate, lte: endDate },
      },
      _sum: { totalAmount: true },
      _count: { id: true },
    });

    // ============================================
    // ٣. إحصائيات المرتجعات
    // ============================================
    const returnsStats = await prisma.return.aggregate({
      where: {
        companyId,
        ...branchFilter,
        createdAt: { gte: startDate, lte: endDate },
      },
      _sum: { totalAmount: true },
      _count: { id: true },
    });

    // ============================================
    // ٤. المبيعات اليومية (للرسم البياني)
    // ============================================
    const dailySalesRaw = await prisma.sale.groupBy({
      by: ['createdAt'],
      where: {
        companyId,
        ...branchFilter,
        status: 'completed',
        createdAt: { gte: startDate, lte: endDate },
      },
      _sum: { totalAmount: true },
      _count: { id: true },
    });

    // تجميع المبيعات حسب اليوم
    const dailySalesMap: Record<string, { amount: number; count: number }> = {};
    dailySalesRaw.forEach((sale) => {
      const dateKey = new Date(sale.createdAt).toLocaleDateString('ar-EG', {
        day: '2-digit',
        month: '2-digit',
      });
      if (!dailySalesMap[dateKey]) {
        dailySalesMap[dateKey] = { amount: 0, count: 0 };
      }
      dailySalesMap[dateKey].amount += Number(sale._sum.totalAmount || 0);
      dailySalesMap[dateKey].count += sale._count.id;
    });

    // إنشاء مصفوفة الأيام الكاملة
    const dailySales = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateKey = d.toLocaleDateString('ar-EG', { day: '2-digit', month: '2-digit' });
      dailySales.push({
        date: dateKey,
        amount: dailySalesMap[dateKey]?.amount || 0,
        count: dailySalesMap[dateKey]?.count || 0,
      });
    }

    // ============================================
    // ٥. أكثر المنتجات مبيعاً
    // ============================================
    const topProductsRaw = await prisma.saleItem.groupBy({
      by: ['productId', 'productName'],
      where: {
        sale: {
          companyId,
          ...branchFilter,
          status: 'completed',
          createdAt: { gte: startDate, lte: endDate },
        },
      },
      _sum: { quantity: true, total: true },
      orderBy: { _sum: { total: 'desc' } },
      take: 10,
    });

    const topProducts = topProductsRaw.map((p) => ({
      productId: p.productId,
      productName: p.productName,
      totalQuantity: p._sum.quantity || 0,
      totalAmount: Number(p._sum.total || 0),
    }));

    // ============================================
    // ٦. المبيعات حسب التصنيف
    // ============================================
    const salesByCategory = await prisma.saleItem.groupBy({
      by: ['productId'],
      where: {
        sale: {
          companyId,
          ...branchFilter,
          status: 'completed',
          createdAt: { gte: startDate, lte: endDate },
        },
      },
      _sum: { total: true },
    });

    const productIds = salesByCategory.map((s) => s.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds } },
      include: { category: { select: { name: true } } },
    });

    const categoryMap: Record<string, number> = {};
    salesByCategory.forEach((sale) => {
      const product = products.find((p) => p.id === sale.productId);
      const categoryName = product?.category?.name || 'غير مصنف';
      categoryMap[categoryName] = (categoryMap[categoryName] || 0) + Number(sale._sum.total || 0);
    });

    const salesByCategoryFormatted = Object.entries(categoryMap).map(([name, value]) => ({
      name,
      value: Math.round(value),
    }));

    // ============================================
    // ٧. المخزون المنخفض - بدون raw query معقدة
    // ============================================
    const inventoryWhere: Prisma.InventoryWhereInput = {
      companyId,
      ...(branchId ? { branchId } : {}),
    };

    const allInventory = await prisma.inventory.findMany({
      where: inventoryWhere,
      include: {
        product: { select: { name: true, sku: true } },
        branch: { select: { name: true } },
      },
      orderBy: { quantity: 'asc' },
    });

    // فلترة الكميات المنخفضة في JavaScript
    const lowStock = allInventory
      .filter((inv) => inv.quantity <= inv.minStock)
      .slice(0, 10)
      .map((inv) => ({
        product_name: inv.product.name,
        sku: inv.product.sku,
        branch_name: inv.branch.name,
        quantity: inv.quantity,
        min_stock: inv.minStock,
      }));

    // ============================================
    // ٨. إحصائيات الموظفين
    // ============================================
    const totalEmployees = await prisma.employee.count({
      where: { companyId, isActive: true },
    });

    const payrollStats = await prisma.payroll.aggregate({
      where: { companyId, status: 'paid' },
      _sum: { netSalary: true },
      _count: { id: true },
    });

    const pendingAdvances = await prisma.salaryAdvance.aggregate({
      where: { companyId, status: 'approved' },
      _sum: { remainingAmount: true },
      _count: { id: true },
    });

    // ============================================
    // ٩. إحصائيات الحضور
    // ============================================
    const attendanceStats = await prisma.attendance.groupBy({
      by: ['status'],
      where: {
        companyId,
        date: { gte: startDate, lte: endDate },
      },
      _count: { id: true },
    });

    const attendanceMap = { present: 0, absent: 0, late: 0, leave: 0 };
    attendanceStats.forEach((a) => {
      if (a.status in attendanceMap) {
        attendanceMap[a.status as keyof typeof attendanceMap] = a._count.id;
      }
    });

    // ============================================
    // ١٠. حساب تكلفة البضاعة المباعة (COGS) بدون raw query
    // ============================================
    const totalRevenue = Number(salesStats._sum.totalAmount || 0);

    const cogsAgg = await prisma.saleItem.findMany({
      where: {
        sale: {
          companyId,
          ...branchFilter,
          status: 'completed',
          createdAt: { gte: startDate, lte: endDate },
        },
      },
      select: { costPrice: true, quantity: true },
    });

    const cogs = cogsAgg.reduce(
      (sum, item) => sum + Number(item.costPrice) * item.quantity,
      0
    );

    const grossProfit = totalRevenue - cogs;
    const totalPurchases = Number(purchasesStats._sum.totalAmount || 0);

    // ============================================
    // ١١. آخر ١٠ مبيعات
    // ============================================
    const recentSales = await prisma.sale.findMany({
      where: {
        companyId,
        ...branchFilter,
        status: 'completed',
      },
      include: {
        customer: { select: { name: true } },
        user: { select: { fullName: true } },
        branch: { select: { name: true } },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    // ============================================
    // ١٢. الفروع الأكثر مبيعاً
    // ============================================
    const salesByBranch = await prisma.sale.groupBy({
      by: ['branchId'],
      where: {
        companyId,
        status: 'completed',
        createdAt: { gte: startDate, lte: endDate },
      },
      _sum: { totalAmount: true },
      _count: { id: true },
    });

    const branchIds = salesByBranch.map((s) => s.branchId);
    const branches = await prisma.branch.findMany({
      where: { id: { in: branchIds } },
      select: { id: true, name: true },
    });

    const salesByBranchFormatted = salesByBranch.map((s) => ({
      branchName: branches.find((b) => b.id === s.branchId)?.name || 'غير معروف',
      totalAmount: Number(s._sum.totalAmount || 0),
      count: s._count.id,
    }));

    // ============================================
    // إرسال كل البيانات في رد واحد
    // ============================================
    return successResponse({
      period: days,
      summary: {
        totalRevenue,
        totalSalesCount: salesStats._count.id,
        avgOrderValue: Number(salesStats._avg.totalAmount || 0),
        totalTax: Number(salesStats._sum.taxAmount || 0),
        totalDiscount: Number(salesStats._sum.discountAmount || 0),
        totalPurchases,
        totalPurchasesCount: purchasesStats._count.id,
        totalReturns: Number(returnsStats._sum.totalAmount || 0),
        totalReturnsCount: returnsStats._count.id,
        grossProfit,
        cogs,
        netProfit: grossProfit,
      },
      dailySales,
      topProducts,
      salesByCategory: salesByCategoryFormatted,
      lowStock,
      hr: {
        totalEmployees,
        totalPayroll: Number(payrollStats._sum.netSalary || 0),
        totalAdvances: Number(pendingAdvances._sum.remainingAmount || 0),
        attendance: attendanceMap,
      },
      recentSales: recentSales.map((s) => ({
        id: s.id,
        invoiceNumber: s.invoiceNumber,
        totalAmount: Number(s.totalAmount),
        customerName: s.customer?.name || 'عميل نقدي',
        userName: s.user.fullName,
        branchName: s.branch.name,
        itemsCount: s._count.items,
        createdAt: s.createdAt,
      })),
      salesByBranch: salesByBranchFormatted,
    });
  } catch (error) {
    console.error('خطأ في التقارير:', error);
    return errorResponse('حدث خطأ أثناء جلب بيانات التقارير');
  }
}
