import type { SaleInvoiceData } from '@/components/pos/SaleInvoiceModal';

export function mapSaleToInvoiceData(sale: {
  id: string;
  invoiceNumber: string;
  status: string;
  totalAmount: string | number;
  paidAmount: string | number;
  changeAmount: string | number;
  createdAt: string;
  items?: Array<{
    id: string;
    productId: string;
    productName: string;
    quantity: number;
    price: string | number;
  }>;
  payments?: Array<{ paymentMethod?: { name: string } }>;
  user?: { fullName: string };
  branch?: { name: string };
}): SaleInvoiceData {
  return {
    invoiceId: sale.id,
    invoiceNumber: sale.invoiceNumber,
    status: sale.status,
    totalAmount: parseFloat(String(sale.totalAmount)),
    paidAmount: parseFloat(String(sale.paidAmount)),
    changeAmount: parseFloat(String(sale.changeAmount)),
    paymentMethod: sale.payments?.[0]?.paymentMethod?.name || 'نقدي',
    saleItems: (sale.items || []).map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      price: parseFloat(String(item.price)),
    })),
    createdAt: sale.createdAt,
    cashierName: sale.user?.fullName,
    branchName: sale.branch?.name,
  };
}
