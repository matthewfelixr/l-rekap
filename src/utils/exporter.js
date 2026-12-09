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

function buildWorkbook(records, salesName) {
  const rows = records.map((item, index) => {
    const identifier = item.type === 'livin' ? item.accountNumber : item.outletId;
    const isBundled = item.linkedAccountNumber ? `Bundling (Rek: ${item.linkedAccountNumber})` : 'Mandiri';

    return {
      No: index + 1,
      Tanggal: new Date(item.updatedAt).toLocaleDateString('id-ID'),
      Waktu: new Date(item.updatedAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      'Unit Kerja': 'KC Falatehan',
      'Nama Sales': salesName || '-',
      'Jenis Akuisisi': item.type === 'livin' ? "Livin' (TapNow)" : "Livin' Merchant (QRIS)",
      'No Rekening': item.type === 'livin' ? item.accountNumber : (item.linkedAccountNumber || '-'),
      'ID Outlet': item.type === 'merchant' ? item.outletId : '-',
      'Keterangan Alur': isBundled,
      'Nama File Bukti 1': item.photo1 ? `${identifier}_${item.type === 'livin' ? 'Rekening' : 'Outlet'}.jpg` : '-',
      'Nama File Bukti 2': item.photo2 ? `${identifier}_${item.type === 'livin' ? 'Dokumentasi' : 'QRIS'}.jpg` : '-',
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Rekap Harian');
  return workbook;
}

export function exportExcelOnly(records, salesName) {
  const readyRecords = records.filter((r) => r.status === 'ready');
  if (readyRecords.length === 0) return false;

  const wb = buildWorkbook(readyRecords, salesName);
  const dateStr = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Rekap_KCFalatehan_${dateStr}.xlsx`);
  return true;
}

export async function exportExcelWithProofs(records, salesName) {
  const readyRecords = records.filter((r) => r.status === 'ready');
  if (readyRecords.length === 0) return false;

  const zip = new JSZip();
  const dateStr = new Date().toISOString().slice(0, 10);

  const wb = buildWorkbook(readyRecords, salesName);
  const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  zip.file(`Rekap_KCFalatehan_${dateStr}.xlsx`, excelBuffer);

  const folderLivin = zip.folder('Bukti_Livin');
  const folderMerchant = zip.folder('Bukti_Livin_Merchant');

  readyRecords.forEach((item) => {
    const safeId = (item.type === 'livin' ? item.accountNumber : item.outletId)
      ?.replace(/[^a-zA-Z0-9-_]/g, '_') || item.id;

    if (item.type === 'livin') {
      if (item.photo1) {
        folderLivin.file(`${safeId}_Rekening.jpg`, dataUrlToBlob(item.photo1));
      }
      if (item.photo2) {
        folderLivin.file(`${safeId}_Dokumentasi.jpg`, dataUrlToBlob(item.photo2));
      }
    } else {
      if (item.photo1) {
        folderMerchant.file(`${safeId}_Outlet.jpg`, dataUrlToBlob(item.photo1));
      }
      if (item.photo2) {
        folderMerchant.file(`${safeId}_QRIS.jpg`, dataUrlToBlob(item.photo2));
      }
    }
  });

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(zipBlob);
  link.download = `Paket_Laporan_KCFalatehan_${dateStr}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}
