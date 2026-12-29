import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { ExportFormat, ExportPreviewData } from '../components/ExportPreviewModal';
import { Order, Product, StockOpnameRecord } from '../types';
import { formatDateTime, formatRupiah } from './constants';

export function exportOrderReceiptPDF(order: Order): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  doc.setFillColor(25, 28, 33);
  doc.rect(0, 0, 210, 32, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('AR_2', 16, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Upgrade gayamu tanpa harus bayar mahal.', 16, 23);

  doc.setFontSize(11);
  doc.text('STRUK PESANAN', 194, 15, { align: 'right' });
  doc.setFont('helvetica', 'bold');
  doc.text(order.id, 194, 22, { align: 'right' });

  doc.setTextColor(25, 28, 33);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Informasi Pelanggan', 16, 44);

  doc.setFont('helvetica', 'normal');
  doc.text(`Nama       : ${order.customerName}`, 16, 51);
  doc.text(`Telepon    : ${order.phone}`, 16, 57);
  doc.text(`Alamat     : ${order.address}`, 16, 63, { maxWidth: 110 });

  doc.setFont('helvetica', 'bold');
  doc.text('Detail Transaksi', 132, 44);
  doc.setFont('helvetica', 'normal');
  doc.text(`Tanggal    : ${formatDateTime(order.createdAt)}`, 132, 51);
  doc.text(`Status     : ${order.status}`, 132, 57);
  doc.text(`Pembayaran : ${order.paymentMethod}`, 132, 63);
  if (order.bankAccount) {
    doc.text(`Rekening   : ${order.bankAccount}`, 132, 69, { maxWidth: 64 });
  }

  autoTable(doc, {
    startY: 78,
    head: [['Produk', 'Varian / Opsi', 'Qty', 'Harga', 'Subtotal']],
    body: order.items.map((item) => [
      item.name,
      [item.variantLabel, item.selectedOption].filter(Boolean).join(' · ') || '-',
      String(item.qty),
      formatRupiah(item.price),
      formatRupiah(item.subtotal),
    ]),
    styles: { fontSize: 9.5, cellPadding: 4 },
    headStyles: { fillColor: [25, 28, 33], textColor: [255, 255, 255] },
    columnStyles: {
      2: { halign: 'center', cellWidth: 16 },
      3: { halign: 'right', cellWidth: 32 },
      4: { halign: 'right', cellWidth: 34 },
    },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
  const summaryX = 128;

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Subtotal', summaryX, finalY + 12);
  doc.text(formatRupiah(order.subtotal), 194, finalY + 12, { align: 'right' });

  doc.text(`Diskon${order.promoCode ? ` (${order.promoCode})` : ''}`, summaryX, finalY + 19);
  doc.text(`- ${formatRupiah(order.discount)}`, 194, finalY + 19, { align: 'right' });

  doc.text('Ongkos Kirim', summaryX, finalY + 26);
  doc.text(order.shippingFee === 0 ? 'GRATIS' : formatRupiah(order.shippingFee), 194, finalY + 26, {
    align: 'right',
  });

  doc.setDrawColor(210, 210, 210);
  doc.line(summaryX, finalY + 30, 194, finalY + 30);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Total Bayar', summaryX, finalY + 38);
  doc.text(formatRupiah(order.total), 194, finalY + 38, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(110, 115, 125);
  doc.text('Terima kasih telah berbelanja di AR_2. Simpan struk ini sebagai bukti pesanan.', 105, 280, {
    align: 'center',
  });

  doc.save(`Struk-${order.id}.pdf`);
}

export function exportOrdersReportPDF(orders: Order[]): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(25, 28, 33);
  doc.text('AR_2 — Laporan Rekapan Pesanan', 14, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`Dicetak: ${formatDateTime(new Date().toISOString())} · Total Pesanan: ${orders.length}`, 14, 22);

  const totalRevenue = orders.reduce((s, o) => s + o.total, 0);
  const totalDiscount = orders.reduce((s, o) => s + o.discount, 0);

  autoTable(doc, {
    startY: 28,
    head: [['Order ID', 'Tanggal', 'Pelanggan', 'Telepon', 'Pembayaran', 'Status', 'Subtotal', 'Diskon', 'Ongkir', 'Total']],
    body: orders.map((o) => [
      o.id,
      formatDateTime(o.createdAt),
      o.customerName,
      o.phone,
      o.paymentMethod,
      o.status,
      formatRupiah(o.subtotal),
      formatRupiah(o.discount),
      formatRupiah(o.shippingFee),
      formatRupiah(o.total),
    ]),
    foot: [['', '', '', '', '', 'TOTAL', '', formatRupiah(totalDiscount), '', formatRupiah(totalRevenue)]],
    styles: { fontSize: 8.5, cellPadding: 3 },
    headStyles: { fillColor: [25, 28, 33], textColor: [255, 255, 255] },
    footStyles: { fillColor: [242, 240, 236], textColor: [25, 28, 33], fontStyle: 'bold' },
  });

  doc.save(`AR2-Laporan-Pesanan-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function exportOrdersExcel(orders: Order[]): void {
  const rows = orders.map((o) => ({
    'Order ID': o.id,
    Tanggal: formatDateTime(o.createdAt),
    'Nama Pelanggan': o.customerName,
    'No. Telepon': o.phone,
    Alamat: o.address,
    'Metode Pembayaran': o.paymentMethod,
    Rekening: o.bankAccount || '-',
    'Kode Promo': o.promoCode || '-',
    Status: o.status,
    Item: o.items.map((i) => `${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ''} x${i.qty}`).join('; '),
    Subtotal: o.subtotal,
    Diskon: o.discount,
    Ongkir: o.shippingFee,
    Total: o.total,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Pesanan');
  XLSX.writeFile(wb, `AR2-Pesanan-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportOpnameExcel(record: StockOpnameRecord): void {
  const rows = record.items.map((item) => ({
    SKU: item.productId,
    'Nama Produk': item.name,
    Kategori: item.category,
    'Stok Sistem': item.systemStock,
    'Stok Fisik': item.physicalStock,
    'Selisih Unit': item.diffUnits,
    'Harga Modal': item.unitCost,
    'Nilai Selisih': item.diffValue,
    Catatan: item.note || '-',
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Stok Opname');
  XLSX.writeFile(wb, `AR2-Opname-${record.opnameDate}.xlsx`);
}

export function exportOpnamePDF(record: StockOpnameRecord): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('AR_2 — Berita Acara Stok Opname', 14, 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`ID: ${record.id} · Tanggal: ${record.opnameDate} · Pemeriksa: ${record.checkerName}`, 14, 22);
  doc.text(
    `Total SKU: ${record.totalSku} · Item Selisih: ${record.mismatchCount} · Selisih Unit: ${record.totalDiffUnits} · Nilai Selisih: ${formatRupiah(record.totalDiffValue)}`,
    14,
    28
  );

  autoTable(doc, {
    startY: 34,
    head: [['Produk', 'Kategori', 'Sistem', 'Fisik', 'Selisih', 'Nilai Selisih']],
    body: record.items.map((item) => [
      item.name,
      item.category,
      String(item.systemStock),
      String(item.physicalStock),
      item.diffUnits > 0 ? `+${item.diffUnits}` : String(item.diffUnits),
      formatRupiah(item.diffValue),
    ]),
    styles: { fontSize: 8.5, cellPadding: 3 },
    headStyles: { fillColor: [25, 28, 33], textColor: [255, 255, 255] },
  });

  doc.save(`AR2-Opname-${record.opnameDate}.pdf`);
}

export function exportFinancialExcel(products: Product[], orders: Order[]): void {
  const productMap = new Map(products.map((p) => [p.id, p]));
  let totalOmzet = 0;
  let totalHPP = 0;
  let totalDiskon = 0;
  let totalOngkir = 0;

  const orderRows = orders.map((o) => {
    const orderHpp = o.items.reduce((sum, item) => {
      const unitCost = item.costPrice ?? productMap.get(item.productId)?.costPrice ?? Math.round(item.price * 0.55);
      return sum + unitCost * item.qty;
    }, 0);
    const grossProfit = o.subtotal - o.discount - orderHpp;
    totalOmzet += o.subtotal;
    totalHPP += orderHpp;
    totalDiskon += o.discount;
    totalOngkir += o.shippingFee;

    return {
      'Order ID': o.id,
      Tanggal: formatDateTime(o.createdAt),
      Pelanggan: o.customerName,
      Status: o.status,
      'Penjualan Kotor': o.subtotal,
      Diskon: o.discount,
      Ongkir: o.shippingFee,
      'Total Dibayar': o.total,
      'Estimasi HPP': orderHpp,
      'Laba Kotor': grossProfit,
    };
  });

  const summaryRows = [
    { Metrik: 'Total Penjualan Kotor (Subtotal)', Nilai: totalOmzet },
    { Metrik: 'Total Diskon Promo', Nilai: totalDiskon },
    { Metrik: 'Total Ongkos Kirim', Nilai: totalOngkir },
    { Metrik: 'Estimasi Total HPP / Modal', Nilai: totalHPP },
    { Metrik: 'Estimasi Laba Kotor', Nilai: totalOmzet - totalDiskon - totalHPP },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Ringkasan');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(orderRows), 'Detail Transaksi');
  XLSX.writeFile(wb, `AR2-Laporan-Keuangan-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportProductsExcel(products: Product[]): void {
  const rows = products.map((p) => ({
    SKU: p.id,
    'Nama Produk': p.name,
    Kategori: p.category,
    'Harga Jual': p.price,
    'Harga Coret': p.originalPrice ?? 0,
    'Harga Modal (HPP)': p.costPrice ?? Math.round(p.price * 0.55),
    'Estimasi Margin': p.price - (p.costPrice ?? Math.round(p.price * 0.55)),
    Stok: p.stock,
    Terlaris: p.isBestseller ? 'Ya' : 'Tidak',
    'Jumlah Varian': p.variants?.length ?? 0,
    'Opsi Warna/Rasa': (p.customOptions ?? []).join(', ') || '-',
    Deskripsi: p.description,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Master Produk');
  XLSX.writeFile(wb, `AR2-Master-Produk-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportFinancialPDF(products: Product[], orders: Order[]): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const productMap = new Map(products.map((p) => [p.id, p]));

  let totalSubtotal = 0;
  let totalDiscount = 0;
  let totalShipping = 0;
  let totalHpp = 0;

  const bodyRows = orders.map((o) => {
    const orderHpp = o.items.reduce((sum, item) => {
      const unitCost =
        item.costPrice ?? productMap.get(item.productId)?.costPrice ?? Math.round(item.price * 0.55);
      return sum + unitCost * item.qty;
    }, 0);
    const grossProfit = o.subtotal - o.discount - orderHpp;
    totalSubtotal += o.subtotal;
    totalDiscount += o.discount;
    totalShipping += o.shippingFee;
    totalHpp += orderHpp;

    return [
      o.id,
      formatDateTime(o.createdAt),
      o.customerName,
      o.status,
      formatRupiah(o.subtotal - o.discount),
      formatRupiah(orderHpp),
      formatRupiah(grossProfit),
    ];
  });

  const netSales = totalSubtotal - totalDiscount;
  const totalProfit = netSales - totalHpp;
  const marginPct = netSales > 0 ? ((totalProfit / netSales) * 100).toFixed(1) : '0.0';

  doc.setFillColor(25, 28, 33);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('AR_2 — Laporan Keuangan & Laba Rugi', 14, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Dicetak: ${formatDateTime(new Date().toISOString())} · ${orders.length} transaksi · ${products.length} produk`,
    14,
    21
  );

  doc.setTextColor(25, 28, 33);
  autoTable(doc, {
    startY: 34,
    head: [['Komponen Ringkasan Keuangan', 'Nilai']],
    body: [
      ['Penjualan Kotor (Subtotal)', formatRupiah(totalSubtotal)],
      ['Total Diskon Promo', `- ${formatRupiah(totalDiscount)}`],
      ['Penjualan Bersih (Net Sales)', formatRupiah(netSales)],
      ['Total Ongkos Kirim', formatRupiah(totalShipping)],
      ['Estimasi Total HPP / Modal', formatRupiah(totalHpp)],
      ['Estimasi Laba Kotor', `${formatRupiah(totalProfit)} (${marginPct}%)`],
    ],
    styles: { fontSize: 9.5, cellPadding: 3.5 },
    headStyles: { fillColor: [25, 28, 33], textColor: [255, 255, 255] },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold', cellWidth: 55 } },
  });

  const nextY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 90;

  if (bodyRows.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Rincian Laba Kotor per Transaksi', 14, nextY + 10);

    autoTable(doc, {
      startY: nextY + 14,
      head: [['Order ID', 'Tanggal', 'Pelanggan', 'Status', 'Net Sales', 'Est. HPP', 'Laba']],
      body: bodyRows,
      styles: { fontSize: 8, cellPadding: 2.8 },
      headStyles: { fillColor: [25, 28, 33], textColor: [255, 255, 255] },
      columnStyles: {
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right', fontStyle: 'bold' },
      },
    });
  }

  doc.save(`AR2-Laporan-Keuangan-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function buildOrderReceiptPreview(order: Order): ExportPreviewData {
  return {
    format: 'pdf',
    title: `Struk Pesanan ${order.id}`,
    subtitle: `${order.customerName} · ${order.phone} · ${formatDateTime(order.createdAt)}`,
    fileName: `Struk-${order.id}.pdf`,
    summary: [
      { label: 'Status', value: order.status },
      { label: 'Metode Bayar', value: order.paymentMethod },
      { label: 'Subtotal', value: formatRupiah(order.subtotal) },
      { label: 'Diskon', value: `- ${formatRupiah(order.discount)}` },
      { label: 'Ongkos Kirim', value: order.shippingFee === 0 ? 'GRATIS' : formatRupiah(order.shippingFee) },
      { label: 'Total Bayar', value: formatRupiah(order.total) },
      { label: 'Alamat & Kurir', value: order.address },
    ],
    columns: ['Produk', 'Varian / Opsi', 'Qty', 'Harga', 'Subtotal'],
    rows: order.items.map((item) => [
      item.name,
      [item.variantLabel, item.selectedOption].filter(Boolean).join(' · ') || '-',
      item.qty,
      formatRupiah(item.price),
      formatRupiah(item.subtotal),
    ]),
    onConfirmDownload: () => exportOrderReceiptPDF(order),
  };
}

export function buildOrdersReportPreview(orders: Order[], format: ExportFormat): ExportPreviewData {
  const dateStr = new Date().toISOString().slice(0, 10);
  const totalRevenue = orders.reduce((s, o) => s + o.total, 0);
  const totalDiscount = orders.reduce((s, o) => s + o.discount, 0);
  const totalShipping = orders.reduce((s, o) => s + o.shippingFee, 0);
  return {
    format,
    title: 'Laporan Rekapan Pesanan AR_2',
    subtitle: `Menampilkan ${orders.length} transaksi pesanan · Dicetak ${formatDateTime(new Date().toISOString())}`,
    fileName:
      format === 'pdf'
        ? `AR2-Laporan-Pesanan-${dateStr}.pdf`
        : `AR2-Pesanan-${dateStr}.xlsx`,
    summary: [
      { label: 'Total Pesanan', value: `${orders.length} transaksi` },
      { label: 'Total Pendapatan', value: formatRupiah(totalRevenue) },
      { label: 'Total Diskon', value: formatRupiah(totalDiscount) },
      { label: 'Total Ongkir', value: formatRupiah(totalShipping) },
    ],
    columns: ['Order ID', 'Tanggal', 'Pelanggan', 'Pembayaran', 'Status', 'Total'],
    rows: orders.map((o) => [
      o.id,
      formatDateTime(o.createdAt),
      o.customerName,
      o.paymentMethod,
      o.status,
      formatRupiah(o.total),
    ]),
    onConfirmDownload: () =>
      format === 'pdf' ? exportOrdersReportPDF(orders) : exportOrdersExcel(orders),
  };
}

export function buildProductsExcelPreview(products: Product[]): ExportPreviewData {
  const dateStr = new Date().toISOString().slice(0, 10);
  const totalStock = products.reduce((s, p) => s + p.stock, 0);
  const totalValue = products.reduce(
    (s, p) => s + p.stock * (p.costPrice ?? Math.round(p.price * 0.55)),
    0
  );
  return {
    format: 'excel',
    title: 'Master Data Produk AR_2',
    subtitle: `Daftar ${products.length} SKU produk aktif beserta harga, modal (HPP), dan stok terkini.`,
    fileName: `AR2-Master-Produk-${dateStr}.xlsx`,
    summary: [
      { label: 'Jumlah SKU', value: `${products.length} produk` },
      { label: 'Total Unit Stok', value: `${totalStock} unit` },
      { label: 'Nilai Modal Stok', value: formatRupiah(totalValue) },
      { label: 'Terlaris', value: `${products.filter((p) => p.isBestseller).length} produk` },
    ],
    columns: ['SKU', 'Nama Produk', 'Kategori', 'Harga Jual', 'HPP', 'Stok'],
    rows: products.map((p) => [
      p.id,
      p.name,
      p.category,
      formatRupiah(p.price),
      formatRupiah(p.costPrice ?? Math.round(p.price * 0.55)),
      p.stock,
    ]),
    onConfirmDownload: () => exportProductsExcel(products),
  };
}

export function buildOpnamePreview(record: StockOpnameRecord, format: ExportFormat): ExportPreviewData {
  return {
    format,
    title: `Berita Acara Stok Opname`,
    subtitle: `ID: ${record.id} · Tanggal: ${record.opnameDate} · Pemeriksa: ${record.checkerName}`,
    fileName: `AR2-Opname-${record.opnameDate}.${format === 'pdf' ? 'pdf' : 'xlsx'}`,
    summary: [
      { label: 'Total SKU', value: `${record.totalSku} SKU` },
      { label: 'Item Selisih', value: `${record.mismatchCount} item` },
      { label: 'Selisih Unit', value: record.totalDiffUnits > 0 ? `+${record.totalDiffUnits}` : String(record.totalDiffUnits) },
      { label: 'Nilai Selisih', value: formatRupiah(record.totalDiffValue) },
    ],
    columns: ['Produk', 'Kategori', 'Sistem', 'Fisik', 'Selisih', 'Nilai Selisih'],
    rows: record.items.map((item) => [
      item.name,
      item.category,
      item.systemStock,
      item.physicalStock,
      item.diffUnits > 0 ? `+${item.diffUnits}` : String(item.diffUnits),
      formatRupiah(item.diffValue),
    ]),
    onConfirmDownload: () =>
      format === 'pdf' ? exportOpnamePDF(record) : exportOpnameExcel(record),
  };
}

export function buildFinancialPreview(
  products: Product[],
  orders: Order[],
  format: ExportFormat
): ExportPreviewData {
  const dateStr = new Date().toISOString().slice(0, 10);
  const productMap = new Map(products.map((p) => [p.id, p]));
  let totalSubtotal = 0;
  let totalDiscount = 0;
  let totalShipping = 0;
  let totalHpp = 0;

  const rows = orders.map((o) => {
    const orderHpp = o.items.reduce((sum, item) => {
      const unitCost =
        item.costPrice ?? productMap.get(item.productId)?.costPrice ?? Math.round(item.price * 0.55);
      return sum + unitCost * item.qty;
    }, 0);
    const grossProfit = o.subtotal - o.discount - orderHpp;
    totalSubtotal += o.subtotal;
    totalDiscount += o.discount;
    totalShipping += o.shippingFee;
    totalHpp += orderHpp;
    return [
      o.id,
      formatDateTime(o.createdAt),
      o.customerName,
      formatRupiah(o.subtotal - o.discount),
      formatRupiah(orderHpp),
      formatRupiah(grossProfit),
    ];
  });

  const netSales = totalSubtotal - totalDiscount;
  const totalProfit = netSales - totalHpp;
  const marginPct = netSales > 0 ? ((totalProfit / netSales) * 100).toFixed(1) : '0.0';

  return {
    format,
    title: 'Laporan Keuangan & Laba Rugi AR_2',
    subtitle: `Ringkasan penjualan bersih, HPP/modal, dan estimasi laba kotor dari ${orders.length} transaksi.`,
    fileName: `AR2-Laporan-Keuangan-${dateStr}.${format === 'pdf' ? 'pdf' : 'xlsx'}`,
    summary: [
      { label: 'Penjualan Bersih', value: formatRupiah(netSales) },
      { label: 'Total Diskon', value: formatRupiah(totalDiscount) },
      { label: 'Estimasi HPP', value: formatRupiah(totalHpp) },
      { label: 'Laba Kotor', value: `${formatRupiah(totalProfit)} (${marginPct}%)` },
      { label: 'Total Ongkir', value: formatRupiah(totalShipping) },
    ],
    columns: ['Order ID', 'Tanggal', 'Pelanggan', 'Net Sales', 'Est. HPP', 'Laba Kotor'],
    rows,
    onConfirmDownload: () =>
      format === 'pdf'
        ? exportFinancialPDF(products, orders)
        : exportFinancialExcel(products, orders),
  };
}


