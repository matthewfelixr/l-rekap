import * as XLSX from 'xlsx';
import JSZip from 'jszip';

function dataUrlToBlob(dataUrl) {
  const arr = dataUrl.split(',');
  const mime = arr[0].match(/:(.*?);/)[1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new Blob([u8arr], { type: mime });
}

function sanitizeFilename(str) {
  return (str || 'TANPA_NAMA').replace(/[^a-zA-Z0-9_-]/g, '_').toUpperCase();
}

function formatDateTag() {
  const d = new Date();
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
}

function buildLivinBulkWorksheet(livinItems) {
  const rows = livinItems.map((item) => ({
    'Nomor Identitas': item.nik || '',
    'Nama Nasabah': (item.customerName || '').toUpperCase(),
    'Nomor Telepon': item.phone || '',
    'Nama Produk': item.productName || 'Tabungan Now',
    'Inisiatif': item.initiative || 'Digital Saving',
    'Sub Initiatif': item.subInitiative || 'Akuisisi Baru',
    'Key Validation': item.accountNumber || '',
  }));

  const ws = XLSX.utils.json_to_sheet(rows, {
    header: [
      'Nomor Identitas',
      'Nama Nasabah',
      'Nomor Telepon',
      'Nama Produk',
      'Inisiatif',
      'Sub Initiatif',
      'Key Validation',
    ],
  });

  ws['!cols'] = [
    { wch: 20 }, // Nomor Identitas
    { wch: 28 }, // Nama Nasabah
    { wch: 16 }, // Nomor Telepon
    { wch: 28 }, // Nama Produk
    { wch: 18 }, // Inisiatif
    { wch: 18 }, // Sub Initiatif
    { wch: 18 }, // Key Validation
  ];

  return ws;
}

function buildMerchantWorksheet(merchantItems, salesName) {
  const rows = merchantItems.map((item, idx) => ({
    'No': idx + 1,
    'Tanggal': new Date(item.createdAt || Date.now()).toLocaleDateString('id-ID'),
    'ID Outlet': item.outletId || '',
    'Bundling No Rekening': item.linkedAccountNumber || '-',
    'Sales': salesName,
  }));

  return XLSX.utils.json_to_sheet(rows);
}

// Ekspor Excel Bulk khusus Livin' (mengambil sejumlah targetBatch, misal 20 data terlama)
export function exportLivinBulkExcel(readyLivinRecords, batchSize = 20, withProofs = false) {
  // Urutkan dari yang paling awal diinput
  const sorted = [...readyLivinRecords].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  const selected = sorted.slice(0, batchSize);

  if (selected.length === 0) return Promise.resolve([]);

  const wb = XLSX.utils.book_new();
  const ws = buildLivinBulkWorksheet(selected);
  XLSX.utils.book_append_sheet(wb, ws, 'Bulk_Livin');

  const dateTag = formatDateTag();
  const fileBase = `Bulk_Livin_${selected.length}Data_${dateTag}`;

  if (!withProofs) {
    XLSX.writeFile(wb, `${fileBase}.xlsx`);
    return Promise.resolve(selected.map((r) => r.id));
  }

  return (async () => {
    const zip = new JSZip();
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    zip.file(`${fileBase}.xlsx`, excelBuffer);

    const imgFolder = zip.folder('Bukti_Foto_Livin');
    selected.forEach((item, idx) => {
      const prefix = `${String(idx + 1).padStart(2, '0')}_${item.accountNumber || 'NOREK'}_${sanitizeFilename(item.customerName)}`;
      if (item.photo1) {
        imgFolder.file(`${prefix}_1_Rekening.jpg`, dataUrlToBlob(item.photo1));
      }
      if (item.photo2) {
        imgFolder.file(`${prefix}_2_Dokumentasi.jpg`, dataUrlToBlob(item.photo2));
      }
    });

    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileBase}_Lengkap.zip`;
    a.click();
    URL.revokeObjectURL(url);

    return selected.map((r) => r.id);
  })();
}

// Ekspor khusus data Livin' Merchant (tetap terpisah)
export async function exportMerchantData(readyMerchantRecords, salesName, withProofs = false) {
  if (readyMerchantRecords.length === 0) return [];

  const wb = XLSX.utils.book_new();
  const ws = buildMerchantWorksheet(readyMerchantRecords, salesName);
  XLSX.utils.book_append_sheet(wb, ws, 'Livin_Merchant');

  const dateTag = formatDateTag();
  const fileBase = `Rekap_Merchant_${dateTag}`;

  if (!withProofs) {
    XLSX.writeFile(wb, `${fileBase}.xlsx`);
    return readyMerchantRecords.map((r) => r.id);
  }

  const zip = new JSZip();
  const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  zip.file(`${fileBase}.xlsx`, excelBuffer);

  const imgFolder = zip.folder('Bukti_Foto_Merchant');
  readyMerchantRecords.forEach((item, idx) => {
    const prefix = `${String(idx + 1).padStart(2, '0')}_${sanitizeFilename(item.outletId)}`;
    if (item.photo1) {
      imgFolder.file(`${prefix}_1_Outlet.jpg`, dataUrlToBlob(item.photo1));
    }
    if (item.photo2) {
      imgFolder.file(`${prefix}_2_QRIS.jpg`, dataUrlToBlob(item.photo2));
    }
  });

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileBase}_Lengkap.zip`;
  a.click();
  URL.revokeObjectURL(url);

  return readyMerchantRecords.map((r) => r.id);
}