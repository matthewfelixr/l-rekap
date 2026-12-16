import * as XLSX from 'xlsx';
import JSZip from 'jszip';

function dataUrlToBlob(dataUrl) {
  const [header, base64] = dataUrl.split(',');
  const mime = header.match(/:(.*?);/)?.[1] || 'image/jpeg';
  const binary = atob(base64);
  const array = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    array[i] = binary.charCodeAt(i);
  }
  return new Blob([array], { type: mime });
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function getDateStamp() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}

// Kunci format sel sebagai Text ('@') & atur lebar kolom otomatis
function applyExcelProtectionAndWidth(worksheet, rows) {
  if (!rows || rows.length === 0 || !worksheet['!ref']) return;
  const headers = Object.keys(rows[0]);

  worksheet['!cols'] = headers.map((key) => {
    const maxLen = Math.max(
      key.length,
      ...rows.map((row) => String(row[key] ?? '').length)
    );
    return { wch: Math.min(40, maxLen + 4) };
  });

  const range = XLSX.utils.decode_range(worksheet['!ref']);
  for (let R = range.s.r + 1; R <= range.e.r; ++R) {
    for (let C = range.s.c; C <= range.e.c; ++C) {
      if (headers[C] === 'No') continue;
      const cellRef = XLSX.utils.encode_cell({ r: R, c: C });
      const cell = worksheet[cellRef];
      if (cell) {
        cell.t = 's';
        cell.z = '@';
        cell.v = String(cell.v ?? '');
      }
    }
  }
}

export async function exportLivinBulkExcel(records, count, withProofs = false) {
  const slice = records.slice(0, count);
  if (slice.length === 0) return [];

  const rows = slice.map((r) => ({
    'Nomor Identitas': r.nik || '',
    'Nama Nasabah': r.customerName || '',
    'Nomor Telepon': r.phone || '',
    'Nama Produk': r.productName || 'Tabungan Now',
    'Inisiatif': r.initiative || 'Digital Saving',
    'Sub Initiatif': r.subInitiative || 'Akuisisi Baru',
    'Key Validation': r.accountNumber || '',
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  applyExcelProtectionAndWidth(worksheet, rows);

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Bulk Akuisisi');

  const stamp = getDateStamp();
  const excelFilename = `Bulk_Livin_${slice.length}Data_${stamp}.xlsx`;

  if (!withProofs) {
    XLSX.writeFile(workbook, excelFilename);
    return slice.map((r) => r.id);
  }

  const zip = new JSZip();
  const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  zip.file(excelFilename, excelBuffer);

  const imgFolder = zip.folder('Bukti_Foto_Livin');
  slice.forEach((r, idx) => {
    const safeName = (r.customerName || `Nasabah_${idx + 1}`).replace(/[^A-Za-z0-9_-]/g, '_');
    const prefix = `${String(idx + 1).padStart(2, '0')}_${r.accountNumber || 'NoRek'}_${safeName}`;
    if (r.photo1) {
      imgFolder.file(`${prefix}_1_Rekening.jpg`, dataUrlToBlob(r.photo1));
    }
    if (r.photo2) {
      imgFolder.file(`${prefix}_2_Dokumentasi.jpg`, dataUrlToBlob(r.photo2));
    }
  });

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(zipBlob, `Rekap_Livin_${slice.length}Data_${stamp}.zip`);
  return slice.map((r) => r.id);
}

export async function exportMerchantData(records, salesName = 'Sales', withProofs = false) {
  if (records.length === 0) return [];

  const rows = records.map((r, idx) => ({
    'No': idx + 1,
    'Sales': salesName,
    'ID Outlet / Merchant ID': r.outletId || r.merchantId || '',
    'MID (jika berbeda)': r.outletId && r.merchantId ? r.merchantId : '',
    'Tipe Identitas': r.idType || 'NPWP',
    'Nomor Identitas (NPWP/NIB)': r.nik || '',
    'Nama Outlet': r.customerName || '',
    'Level Outlet': r.outletType || '',
    'Nomor Handphone Outlet': r.phone || '',
    'Tanggal PT Berdiri': r.birthDate || '',
    'Tempat PT Berdiri': r.birthPlace || '',
    'Email Outlet': r.email || '',
    'Status Verifikasi Email': r.emailVerificationStatus || '',
    'Alamat Outlet': r.address || '',
    'Jenis Usaha': r.occupation || '',
    'Skala Usaha': r.businessScale || '',
    'Kategori Usaha': r.businessCategory || '',
    'Status Registrasi': r.registrationStatus || '',
    'Nama Pemilik Rekening': r.settlementAccountHolder || '',
    'No Rekening Penampungan': r.settlementAccountNumber || '',
    'No Rekening Bundling (data lama)': r.linkedAccountNumber || '',
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  applyExcelProtectionAndWidth(worksheet, rows);

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Livin Merchant');

  const stamp = getDateStamp();
  const excelFilename = `Rekap_Merchant_${records.length}Data_${stamp}.xlsx`;

  if (!withProofs) {
    XLSX.writeFile(workbook, excelFilename);
    return records.map((r) => r.id);
  }

  const zip = new JSZip();
  const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  zip.file(excelFilename, excelBuffer);

  const imgFolder = zip.folder('Bukti_Foto_Merchant');
  records.forEach((r, idx) => {
    const safeName = (r.customerName || r.outletId || `Merchant_${idx + 1}`).replace(/[^A-Za-z0-9_-]/g, '_');
    const prefix = `${String(idx + 1).padStart(2, '0')}_${r.outletId || r.merchantId || 'Outlet'}_${safeName}`;
    if (r.photo1) {
      imgFolder.file(`${prefix}_1_Outlet.jpg`, dataUrlToBlob(r.photo1));
    }
    if (r.photo2) {
      imgFolder.file(`${prefix}_2_QRIS.jpg`, dataUrlToBlob(r.photo2));
    }
  });

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(zipBlob, `Rekap_Merchant_${records.length}Data_${stamp}.zip`);
  return records.map((r) => r.id);
}