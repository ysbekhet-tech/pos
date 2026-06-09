// ============================================
// دوال مساعدة لحسابات المبيعات
// ============================================

export function recalculateItemTotals(
  price: number,
  quantity: number,
  discountAmount: number,
  taxRate: number
) {
  const afterDiscount = price * quantity - discountAmount;
  const taxAmount = afterDiscount * (taxRate / 100);
  return { taxAmount, total: afterDiscount + taxAmount };
}

export function recalculateSaleTotals(
  items: Array<{
    price: number | string;
    quantity: number;
    discountAmount: number | string;
    taxRate: number | string;
  }>,
  discountType: string | null,
  generalDiscountValue: number | string
) {
  let subtotal = 0;
  let totalTax = 0;

  for (const item of items) {
    const price = Number(item.price);
    const discount = Number(item.discountAmount);
    const taxRate = Number(item.taxRate);
    const itemSubtotal = price * item.quantity - discount;
    const itemTax = itemSubtotal * (taxRate / 100);
    subtotal += itemSubtotal;
    totalTax += itemTax;
  }

  let generalDiscount = 0;
  const discVal = Number(generalDiscountValue);
  if (discountType === 'percentage' && discVal) {
    generalDiscount = (subtotal * discVal) / 100;
  } else if (discountType === 'fixed' && discVal) {
    generalDiscount = discVal;
  }

  const totalAmount = subtotal - generalDiscount + totalTax;
  return { subtotal, taxAmount: totalTax, discountAmount: generalDiscount, totalAmount };
}

export const saleDetailInclude = {
  items: { orderBy: { createdAt: 'asc' as const } },
  payments: {
    include: { paymentMethod: { select: { id: true, name: true, type: true } } },
  },
  customer: { select: { id: true, name: true, phone: true } },
  user: { select: { fullName: true } },
  branch: { select: { name: true } },
};
