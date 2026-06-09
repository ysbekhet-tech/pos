// ============================================
// API بحث المنتجات - يُستخدم في فواتير البيع والشراء
// يدعم البحث في المتغيرات أيضاً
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
    const query = searchParams.get('q') || '';
    const limit = parseInt(searchParams.get('limit') || '10');

    if (!query || query.length < 2) {
      return successResponse([]);
    }

    // البحث في المنتجات الأصلية
    const products = await prisma.product.findMany({
      where: {
        companyId: payload!.companyId,
        isActive: true,
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { barcode: { contains: query, mode: 'insensitive' } },
          { sku: { contains: query, mode: 'insensitive' } },
        ],
      },
      include: {
        inventory: {
          where: { branchId: payload!.branchId || undefined, variantId: null },
          select: { quantity: true },
        },
        variants: {
          where: { isActive: true },
          include: {
            inventory: {
              where: { branchId: payload!.branchId || undefined },
              select: { quantity: true },
            },
          },
        },
      },
      take: limit,
    });

    // البحث في المتغيرات مباشرة (للمنتجات ذات المتغيرات)
    const variantMatches = await prisma.productVariant.findMany({
      where: {
        isActive: true,
        product: {
          companyId: payload!.companyId,
          isActive: true,
          hasVariants: true,
        },
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          { sku: { contains: query, mode: 'insensitive' } },
          { barcode: { contains: query, mode: 'insensitive' } },
        ],
        // لا تكرر ما وجدناه من خلال المنتج
        productId: {
          notIn: products.filter((p) => p.hasVariants).map((p) => p.id),
        },
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            taxRate: true,
            sku: true,
          },
        },
        inventory: {
          where: { branchId: payload!.branchId || undefined },
          select: { quantity: true },
        },
      },
      take: limit,
    });

    const results: unknown[] = [];

    for (const p of products) {
      if (p.hasVariants && p.variants.length > 0) {
        // لكل variant أضف item منفصل
        for (const v of p.variants) {
          // فلتر: لو الـ query يطابق المنتج الأصلي نضيف كل المتغيرات
          // لو الـ query يطابق variant محدد فقط نضيف ذلك الـ variant
          const variantMatchesQuery =
            v.name.toLowerCase().includes(query.toLowerCase()) ||
            v.sku.toLowerCase().includes(query.toLowerCase()) ||
            (v.barcode && v.barcode.toLowerCase().includes(query.toLowerCase()));

          const productMatchesQuery =
            p.name.toLowerCase().includes(query.toLowerCase()) ||
            p.sku.toLowerCase().includes(query.toLowerCase()) ||
            (p.barcode && p.barcode.toLowerCase().includes(query.toLowerCase()));

          if (variantMatchesQuery || productMatchesQuery) {
            results.push({
              id: v.id,
              productId: p.id,
              variantId: v.id,
              isVariant: true,
              name: `${p.name} - ${v.name}`,
              sku: v.sku,
              barcode: v.barcode,
              costPrice: Number(v.costPrice),
              sellingPrice: Number(v.sellingPrice),
              taxRate: Number(p.taxRate),
              stock: v.inventory[0]?.quantity || 0,
              image: null,
            });
          }
        }
      } else if (!p.hasVariants) {
        // منتج عادي بدون متغيرات
        results.push({
          id: p.id,
          productId: p.id,
          variantId: null,
          isVariant: false,
          name: p.name,
          barcode: p.barcode,
          sku: p.sku,
          costPrice: Number(p.costPrice),
          sellingPrice: Number(p.sellingPrice),
          taxRate: Number(p.taxRate),
          stock: p.inventory[0]?.quantity || 0,
          image: p.image,
        });
      }
    }

    // إضافة نتائج بحث المتغيرات المباشرة
    for (const v of variantMatches) {
      results.push({
        id: v.id,
        productId: v.product.id,
        variantId: v.id,
        isVariant: true,
        name: `${v.product.name} - ${v.name}`,
        sku: v.sku,
        barcode: v.barcode,
        costPrice: Number(v.costPrice),
        sellingPrice: Number(v.sellingPrice),
        taxRate: Number(v.product.taxRate),
        stock: v.inventory[0]?.quantity || 0,
        image: null,
      });
    }

    return successResponse(results.slice(0, limit));
  } catch (error) {
    console.error('خطأ في البحث عن المنتجات:', error);
    return errorResponse('حدث خطأ أثناء البحث عن المنتجات');
  }
}
