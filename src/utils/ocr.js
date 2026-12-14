import { createWorker } from 'tesseract.js';

// 38 Kode Provinsi Resmi Kemendagri / Dukcapil (digunakan sebagai bobot prioritas, bukan pemblokir)
const KNOWN_PROVINCE_CODES = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21,
  31, 32, 33, 34, 35, 36,
  51, 52, 53,
  61, 62, 63, 64, 65,
  71, 72, 73, 74, 75, 76,
  81, 82,
  91, 92, 93, 94, 95, 96,
]);

// Pemetaan nama provinsi di header e-KTP ke 2 digit awal NIK
const PROVINCE_NAME_TO_CODE = [
  { pattern: /ACEH/i, code: '11' },
  { pattern: /SUMATERA\s*UTARA|SUMUT/i, code: '12' },
  { pattern: /SUMATERA\s*BARAT|SUMBAR/i, code: '13' },
  { pattern: /KEPULAUAN\s*RIAU|KEPRI/i, code: '21' },
  { pattern: /\bRIAU\b/i, code: '14' },
  { pattern: /JAMBI/i, code: '15' },
  { pattern: /SUMATERA\s*SELATAN|SUMSEL/i, code: '16' },
  { pattern: /BENGKULU/i, code: '17' },
  { pattern: /LAMPUNG/i, code: '18' },
  { pattern: /BANGKA\s*BELITUNG|BABEL/i, code: '19' },
  { pattern: /JAKARTA/i, code: '31' },
  { pattern: /JAWA\s*BARAT|JABAR/i, code: '32' },
  { pattern: /JAWA\s*TENGAH|JATENG/i, code: '33' },
  { pattern: /YOGYAKARTA/i, code: '34' },
  { pattern: /JAWA\s*TIMUR|JATIM/i, code: '35' },
  { pattern: /BANTEN/i, code: '36' },
  { pattern: /\bBALI\b/i, code: '51' },
  { pattern: /NUSA\s*TENGGARA\s*BARAT|NTB/i, code: '52' },
  { pattern: /NUSA\s*TENGGARA\s*TIMUR|NTT/i, code: '53' },
  { pattern: /KALIMANTAN\s*BARAT|KALBAR/i, code: '61' },
  { pattern: /KALIMANTAN\s*TENGAH|KALTENG/i, code: '62' },
  { pattern: /KALIMANTAN\s*SELATAN|KALSEL/i, code: '63' },
  { pattern: /KALIMANTAN\s*TIMUR|KALTIM/i, code: '64' },
  { pattern: /KALIMANTAN\s*UTARA|KALTARA/i, code: '65' },
  { pattern: /SULAWESI\s*UTARA|SULUT/i, code: '71' },
  { pattern: /SULAWESI\s*TENGAH|SULTENG/i, code: '72' },
  { pattern: /SULAWESI\s*SELATAN|SULSEL/i, code: '73' },
  { pattern: /SULAWESI\s*TENGGARA|SULTRA/i, code: '74' },
  { pattern: /GORONTALO/i, code: '75' },
  { pattern: /SULAWESI\s*BARAT|SULBAR/i, code: '76' },
  { pattern: /MALUKU\s*UTARA|MALUT/i, code: '82' },
  { pattern: /\bMALUKU\b/i, code: '81' },
  { pattern: /PAPUA\s*BARAT\s*DAYA/i, code: '96' },
  { pattern: /PAPUA\s*BARAT/i, code: '92' },
  { pattern: /PAPUA\s*SELATAN/i, code: '93' },
  { pattern: /PAPUA\s*TENGAH/i, code: '94' },
  { pattern: /PAPUA\s*PEGUNUNGAN/i, code: '95' },
  { pattern: /\bPAPUA\b/i, code: '91' },
];

// Daftar baku pekerjaan e-KTP Dukcapil agar noise kanan tidak ikut terbawa
const STANDARD_KTP_OCCUPATIONS = [
  { pattern: /PELAJAR\s*[/\\|1lI-]?\s*MAHASISWA/i, label: 'PELAJAR/MAHASISWA' },
  { pattern: /BELUM\s*[/\\|1lI-]?\s*TIDAK\s*BEKERJA/i, label: 'BELUM/TIDAK BEKERJA' },
  { pattern: /MENGURUS\s*RUMAH\s*TANGGA/i, label: 'MENGURUS RUMAH TANGGA' },
  { pattern: /KARYAWAN\s*SWASTA/i, label: 'KARYAWAN SWASTA' },
  { pattern: /KARYAWAN\s*BUMN/i, label: 'KARYAWAN BUMN' },
  { pattern: /KARYAWAN\s*BUMD/i, label: 'KARYAWAN BUMD' },
  { pattern: /KARYAWAN\s*HONORER/i, label: 'KARYAWAN HONORER' },
  { pattern: /PEGAWAI\s*NEGERI\s*SIPIL|\bPNS\b/i, label: 'PEGAWAI NEGERI SIPIL' },
  { pattern: /TENTARA\s*NASIONAL\s*INDONESIA|\bTNI\b/i, label: 'TENTARA NASIONAL INDONESIA' },
  { pattern: /KEPOLISIAN\s*RI|\bPOLRI\b/i, label: 'KEPOLISIAN RI' },
  { pattern: /BURUH\s*HARIAN\s*LEPAS/i, label: 'BURUH HARIAN LEPAS' },
  { pattern: /BURUH\s*TANI\s*[/\\|1lI-]?\s*PERKEBUNAN/i, label: 'BURUH TANI/PERKEBUNAN' },
  { pattern: /PETANI\s*[/\\|1lI-]?\s*PEKEBUN/i, label: 'PETANI/PEKEBUN' },
  { pattern: /NELAYAN\s*[/\\|1lI-]?\s*PERIKANAN/i, label: 'NELAYAN/PERIKANAN' },
  { pattern: /WIRASWASTA/i, label: 'WIRASWASTA' },
  { pattern: /PEDAGANG/i, label: 'PEDAGANG' },
  { pattern: /PENSIUNAN/i, label: 'PENSIUNAN' },
  { pattern: /\bGURU\b/i, label: 'GURU' },
  { pattern: /\bDOSEN\b/i, label: 'DOSEN' },
  { pattern: /\bDOKTER\b/i, label: 'DOKTER' },
  { pattern: /\bPERAWAT\b/i, label: 'PERAWAT' },
  { pattern: /\bBIDAN\b/i, label: 'BIDAN' },
  { pattern: /\bAPOTEKER\b/i, label: 'APOTEKER' },
  { pattern: /\bSOPIR\b/i, label: 'SOPIR' },
  { pattern: /\bMEKANIK\b/i, label: 'MEKANIK' },
  { pattern: /TUKANG\s*JAHIT/i, label: 'TUKANG JAHIT' },
  { pattern: /TUKANG\s*KAYU/i, label: 'TUKANG KAYU' },
  { pattern: /TUKANG\s*BATU/i, label: 'TUKANG BATU' },
  { pattern: /TUKANG\s*LAS/i, label: 'TUKANG LAS/PANDAI BESI' },
  { pattern: /\bPENDETA\b/i, label: 'PENDETA' },
  { pattern: /\bUSTADZ\b/i, label: 'USTADZ/MUBALIGH' },
  { pattern: /\bSENIMAN\b/i, label: 'SENIMAN' },
  { pattern: /\bWARTAWAN\b/i, label: 'WARTAWAN' },
  { pattern: /\bAKUNTAN\b/i, label: 'AKUNTAN' },
  { pattern: /\bKONSULTAN\b/i, label: 'KONSULTAN' },
  { pattern: /\bARSITEK\b/i, label: 'ARSITEK' },
  { pattern: /\bNOTARIS\b/i, label: 'NOTARIS' },
  { pattern: /\bPENGACARA\b/i, label: 'PENGACARA' },
];

function gaussianSmooth3x3(gray, width, height) {
  const out = new Uint8ClampedArray(gray.length);
  for (let y = 0; y < height; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(height - 1, y + 1);
    for (let x = 0; x < width; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(width - 1, x + 1);

      const sum =
        gray[ym * width + xm] * 1 +
        gray[ym * width + x] * 2 +
        gray[ym * width + xp] * 1 +
        gray[y * width + xm] * 2 +
        gray[y * width + x] * 4 +
        gray[y * width + xp] * 2 +
        gray[yp * width + xm] * 1 +
        gray[yp * width + x] * 2 +
        gray[yp * width + xp] * 1;

      out[y * width + x] = sum >> 4;
    }
  }
  return out;
}

// Normalisasi pencahayaan lokal (Flat-Field) agar bayangan redup & area terang menjadi putih seragam
function normalizeIlluminationFlatField(grayArray, width, height, radius = 32) {
  const integral = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      rowSum += grayArray[y * width + x];
      integral[(y + 1) * (width + 1) + (x + 1)] =
        integral[y * (width + 1) + (x + 1)] + rowSum;
    }
  }

  const output = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++) {
    const y1 = Math.max(0, y - radius);
    const y2 = Math.min(height - 1, y + radius);
    for (let x = 0; x < width; x++) {
      const x1 = Math.max(0, x - radius);
      const x2 = Math.min(width - 1, x + radius);
      const count = (x2 - x1 + 1) * (y2 - y1 + 1);
      const sum =
        integral[(y2 + 1) * (width + 1) + (x2 + 1)] -
        integral[y1 * (width + 1) + (x2 + 1)] -
        integral[(y2 + 1) * (width + 1) + x1] +
        integral[y1 * (width + 1) + x1];

      const localMean = Math.max(40, sum / count);
      const normalized = (grayArray[y * width + x] / localMean) * 248;
      output[y * width + x] = Math.max(0, Math.min(255, Math.round(normalized)));
    }
  }
  return output;
}

// Binarisasi global otomatis Otsu dengan bias aman agar batang tipis angka "1" tidak tergerus
function applyOtsuThreshold(grayArray, bias = 6) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < grayArray.length; i++) {
    hist[grayArray[i]]++;
  }

  const total = grayArray.length;
  let sumAll = 0;
  for (let t = 0; t < 256; t++) sumAll += t * hist[t];

  let sumB = 0;
  let wB = 0;
  let maxVar = 0;
  let threshold = 160;

  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;

    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sumAll - sumB) / wF;
    const betweenVar = wB * wF * (mB - mF) * (mB - mF);

    if (betweenVar > maxVar) {
      maxVar = betweenVar;
      threshold = t;
    }
  }

  const adjustedThreshold = Math.min(235, Math.max(40, threshold + bias));
  const out = new Uint8ClampedArray(total);
  for (let i = 0; i < total; i++) {
    out[i] = grayArray[i] < adjustedThreshold ? 0 : 255;
  }
  return out;
}

function applyLocalAdaptiveThreshold(grayArray, width, height, radius = 22, offset = 6, invert = true) {
  const integral = new Float64Array((width + 1) * (height + 1));

  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      rowSum += grayArray[y * width + x];
      integral[(y + 1) * (width + 1) + (x + 1)] =
        integral[y * (width + 1) + (x + 1)] + rowSum;
    }
  }

  const output = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++) {
    const y1 = Math.max(0, y - radius);
    const y2 = Math.min(height - 1, y + radius);
    for (let x = 0; x < width; x++) {
      const x1 = Math.max(0, x - radius);
      const x2 = Math.min(width - 1, x + radius);

      const count = (x2 - x1 + 1) * (y2 - y1 + 1);
      const sum =
        integral[(y2 + 1) * (width + 1) + (x2 + 1)] -
        integral[y1 * (width + 1) + (x2 + 1)] -
        integral[(y2 + 1) * (width + 1) + x1] +
        integral[y1 * (width + 1) + x1];

      const localMean = sum / count;
      const pixel = grayArray[y * width + x];

      if (invert) {
        output[y * width + x] = pixel > localMean + offset ? 0 : 255;
      } else {
        output[y * width + x] = pixel < localMean - offset ? 0 : 255;
      }
    }
  }

  return output;
}

function normalizeLocalBackground(grayArray, width, height, radius = 28) {
  const integral = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      rowSum += grayArray[y * width + x];
      integral[(y + 1) * (width + 1) + (x + 1)] =
        integral[y * (width + 1) + (x + 1)] + rowSum;
    }
  }

  const output = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++) {
    const y1 = Math.max(0, y - radius);
    const y2 = Math.min(height - 1, y + radius);
    for (let x = 0; x < width; x++) {
      const x1 = Math.max(0, x - radius);
      const x2 = Math.min(width - 1, x + radius);
      const count = (x2 - x1 + 1) * (y2 - y1 + 1);
      const sum =
        integral[(y2 + 1) * (width + 1) + (x2 + 1)] -
        integral[y1 * (width + 1) + (x2 + 1)] -
        integral[(y2 + 1) * (width + 1) + x1] +
        integral[y1 * (width + 1) + x1];

      const localMean = sum / count;
      const diff = grayArray[y * width + x] - localMean;
      const val = 255 - Math.max(0, Math.min(255, Math.round(diff * 4.5)));
      output[y * width + x] = val;
    }
  }
  return output;
}

function stretchContrast(gray, lowPct = 0.008, highPct = 0.85) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) {
    hist[gray[i]]++;
  }

  const total = gray.length;
  const lowTarget = Math.floor(total * lowPct);
  const highTarget = Math.floor(total * highPct);

  let cum = 0;
  let minVal = 0;
  for (let i = 0; i < 256; i++) {
    cum += hist[i];
    if (cum >= lowTarget) {
      minVal = i;
      break;
    }
  }

  cum = 0;
  let maxVal = 255;
  for (let i = 0; i < 256; i++) {
    cum += hist[i];
    if (cum >= highTarget) {
      maxVal = i;
      break;
    }
  }

  const range = Math.max(1, maxVal - minVal);
  const out = new Uint8ClampedArray(gray.length);
  for (let i = 0; i < gray.length; i++) {
    const scaled = ((gray[i] - minVal) * 255) / range;
    out[i] = Math.max(0, Math.min(255, Math.round(scaled)));
  }
  return out;
}

// Bangun crop zoom 2.5x khusus pita angka NIK dari leftStretched
function buildZoomedNikStrip(leftStretched, width, height) {
  const y0 = Math.floor(height * 0.12);
  const y1 = Math.floor(height * 0.28);
  const x0 = Math.floor(width * 0.22);
  const x1 = width - 4;
  const srcW = x1 - x0;
  const srcH = y1 - y0;
  if (srcW < 150 || srcH < 20) return null;

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = srcW;
  srcCanvas.height = srcH;
  const sCtx = srcCanvas.getContext('2d');
  const imgData = sCtx.createImageData(srcW, srcH);
  for (let y = 0; y < srcH; y++) {
    for (let x = 0; x < srcW; x++) {
      const v = leftStretched[(y0 + y) * width + (x0 + x)];
      const idx = (y * srcW + x) * 4;
      imgData.data[idx] = v;
      imgData.data[idx + 1] = v;
      imgData.data[idx + 2] = v;
      imgData.data[idx + 3] = 255;
    }
  }
  sCtx.putImageData(imgData, 0, 0);

  const scale = 2.4;
  const dstW = Math.round(srcW * scale);
  const dstH = Math.round(srcH * scale);
  const dstCanvas = document.createElement('canvas');
  dstCanvas.width = dstW;
  dstCanvas.height = dstH;
  const dCtx = dstCanvas.getContext('2d');
  dCtx.imageSmoothingEnabled = true;
  dCtx.imageSmoothingQuality = 'high';
  dCtx.drawImage(srcCanvas, 0, 0, dstW, dstH);

  return dstCanvas.toDataURL('image/png');
}

// Segmentasi 16 slot digit OCR-A dari ujung kanan baris NIK dan klasifikasi spesifik "1" vs "3"
function analyzeOcrAOneVsThree(leftOtsuData) {
  if (!leftOtsuData?.binary) return null;
  const { binary, width, height } = leftOtsuData;
  if (width < 400 || height < 200) return null;

  const yScanStart = Math.floor(height * 0.11);
  const yScanEnd = Math.floor(height * 0.30);
  const xScanStart = Math.floor(width * 0.18);
  const xScanEnd = width - 2;

  const minRowInk = Math.max(25, Math.round((xScanEnd - xScanStart) * 0.08));
  const bands = [];
  let startY = -1;
  for (let y = yScanStart; y <= yScanEnd; y++) {
    let cnt = 0;
    for (let x = xScanStart; x <= xScanEnd; x++) {
      if (binary[y * width + x] === 0) cnt++;
    }
    if (cnt >= minRowInk) {
      if (startY === -1) startY = y;
    } else if (startY !== -1) {
      if (y - startY >= 14) bands.push([startY, y - 1]);
      startY = -1;
    }
  }
  if (startY !== -1 && yScanEnd - startY >= 14) bands.push([startY, yScanEnd]);
  if (bands.length === 0) return null;

  let bestBand = bands[0];
  let bestSpan = -1;
  for (const [by0, by1] of bands) {
    let lx = xScanEnd;
    let rx = xScanStart;
    for (let y = by0; y <= by1; y++) {
      for (let x = xScanStart; x <= xScanEnd; x++) {
        if (binary[y * width + x] === 0) {
          if (x < lx) lx = x;
          if (x > rx) rx = x;
        }
      }
    }
    if (rx - lx > bestSpan) {
      bestSpan = rx - lx;
      bestBand = [by0, by1];
    }
  }

  const [yTop, yBottom] = bestBand;
  const charH = yBottom - yTop + 1;
  if (charH < 14 || charH > 85) return null;

  const minColInk = Math.max(4, Math.round(charH * 0.22));
  const runs = [];
  let rStart = -1;
  for (let x = xScanStart; x <= xScanEnd; x++) {
    let cnt = 0;
    for (let y = yTop; y <= yBottom; y++) {
      if (binary[y * width + x] === 0) cnt++;
    }
    if (cnt >= minColInk) {
      if (rStart === -1) rStart = x;
    } else if (rStart !== -1) {
      if (x - rStart >= 3) runs.push([rStart, x - 1]);
      rStart = -1;
    }
  }
  if (rStart !== -1 && xScanEnd - rStart + 1 >= 3) runs.push([rStart, xScanEnd]);
  if (runs.length === 0) return null;

  // Gabungkan hanya run dalam klaster 16-digit kanan (pisah setelah celah titik dua ":")
  const clusters = [];
  let cur = [...runs[0]];
  for (let i = 1; i < runs.length; i++) {
    if (runs[i][0] - cur[1] <= charH * 0.72) {
      cur[1] = runs[i][1];
    } else {
      clusters.push(cur);
      cur = [...runs[i]];
    }
  }
  clusters.push(cur);

  let digitCluster = clusters[clusters.length - 1];
  for (const c of clusters) {
    if (c[1] - c[0] > digitCluster[1] - digitCluster[0]) {
      digitCluster = c;
    }
  }

  const clusterRuns = runs.filter(
    ([a, b]) => a >= digitCluster[0] && b <= digitCluster[1] && b - a + 1 <= charH * 1.15
  );

  let digitBoxes = [];
  if (clusterRuns.length === 16) {
    digitBoxes = clusterRuns;
  } else {
    const [xLeft, xRight] = digitCluster;
    const span = xRight - xLeft + 1;
    const slotW = span / 16;
    if (slotW < charH * 0.42 || slotW > charH * 1.15) return null;
    for (let k = 0; k < 16; k++) {
      digitBoxes.push([
        Math.round(xLeft + k * slotW),
        Math.min(width - 1, Math.round(xLeft + (k + 1) * slotW)),
      ]);
    }
  }

  // Hitung klasifikasi '1' | '3' | null untuk setiap slot 0..15
  return digitBoxes.map(([sx, ex]) => {
    const slotW = ex - sx + 1;
    if (slotW < 6) return null;

    const cStart = sx + Math.floor(slotW * 0.35);
    const cEnd = sx + Math.ceil(slotW * 0.65);
    const rStart = sx + Math.floor(slotW * 0.72);
    const rEnd = ex;
    const lStart = sx;
    const lEnd = sx + Math.floor(slotW * 0.25);

    let centerRows = 0;
    let rightRows = 0;
    let leftRows = 0;
    let totalRows = 0;

    for (let y = yTop + Math.floor(charH * 0.20); y <= yBottom - Math.floor(charH * 0.20); y++) {
      const relY = (y - yTop) / charH;
      if (relY >= 0.44 && relY <= 0.56) continue;
      totalRows++;

      for (let x = cStart; x <= cEnd; x++) {
        if (binary[y * width + x] === 0) {
          centerRows++;
          break;
        }
      }
      for (let x = rStart; x <= rEnd; x++) {
        if (binary[y * width + x] === 0) {
          rightRows++;
          break;
        }
      }
      for (let x = lStart; x <= lEnd; x++) {
        if (binary[y * width + x] === 0) {
          leftRows++;
          break;
        }
      }
    }

    if (totalRows === 0) return null;
    const centerDensity = centerRows / totalRows;
    const rightDensity = rightRows / totalRows;
    const leftDensity = leftRows / totalRows;

    // Jika sisi kiri padat (> 0.35), ini digit bulat/kotak (0, 4, 5, 6, 8, 9), bukan 1 atau 3
    if (leftDensity > 0.35) return null;

    // OCR-A "1": batang tengah vertikal solid, sisi kanan atas & bawah kosong
    if (centerDensity >= 0.55 && centerDensity >= rightDensity + 0.15 && rightDensity <= 0.36) {
      return '1';
    }

    // OCR-A "3": dinding kanan atas+bawah padat, tengah vertikal berongga
    if (rightDensity >= 0.55 && centerDensity <= 0.45) {
      return '3';
    }

    return null;
  });
}

function resolveBestNik(nikCandidates, headerProvCode = '', expectedDateCode = '', leftOtsuData = null) {
  const validList = nikCandidates
    .map((n) => applyHeaderGuidedProvinceRepair(n, headerProvCode))
    .filter((n) => /^\d{16}$/.test(n));

  if (validList.length === 0) return '';

  const structuredList = validList.filter((n) => isValidIndonesianNIKStructure(n));
  const pool = structuredList.length > 0 ? structuredList : validList;

  // Urutkan kandidat terbaik sebagai baseline
  pool.sort(
    (a, b) =>
      scoreNikCandidate(b, headerProvCode, expectedDateCode, true) -
      scoreNikCandidate(a, headerProvCode, expectedDateCode, true)
  );
  const baseline = pool[0];
  const slotHints = analyzeOcrAOneVsThree(leftOtsuData);

  const chars = baseline.split('');
  for (let k = 0; k < 16; k++) {
    // 1. Kunci digit provinsi jika header terbaca jelas
    if (k < 2 && /^\d{2}$/.test(headerProvCode)) {
      chars[k] = headerProvCode[k];
      continue;
    }

    // 2. Kunci digit tanggal lahir jika TTL + Jenis Kelamin terbaca jelas
    if (
      k >= 6 &&
      k <= 11 &&
      /^\d{6}$/.test(expectedDateCode) &&
      baseline.slice(6, 12) === expectedDateCode
    ) {
      chars[k] = expectedDateCode[k - 6];
      continue;
    }

    // Kumpulkan semua kandidat digit di posisi ke-k dari seluruh pass
    const votes = new Map();
    for (const cand of pool) {
      const ch = cand[k];
      votes.set(ch, (votes.get(ch) || 0) + 1);
    }

    const hint = Array.isArray(slotHints) ? slotHints[k] : null;
    const involvesOneOrThree = votes.has('1') || votes.has('3');

    // Jika ada konflik antar-pass pada 1 vs 3 ATAU kandidat terbaca '3' padahal profil piksel adalah '1'
    if (involvesOneOrThree && (hint === '1' || hint === '3')) {
      const candidate = chars.slice(0, k).concat([hint], chars.slice(k + 1)).join('');
      if (isValidIndonesianNIKStructure(candidate)) {
        chars[k] = hint;
        continue;
      }
    }

    // Voting mayoritas antar-pass
    let bestChar = chars[k];
    let bestVotes = -1;
    for (const [ch, cnt] of votes.entries()) {
      if (cnt > bestVotes) {
        bestVotes = cnt;
        bestChar = ch;
      }
    }
    const votedCandidate = chars.slice(0, k).concat([bestChar], chars.slice(k + 1)).join('');
    if (isValidIndonesianNIKStructure(votedCandidate)) {
      chars[k] = bestChar;
    }
  }

  const finalNik = chars.join('');
  return isValidIndonesianNIKStructure(finalNik) ? finalNik : baseline;
}

function grayToCanvasDataUrl(gray, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const imgData = ctx.createImageData(width, height);
  const data = imgData.data;

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const v = gray[p];
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

function loadImageElement(source) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const isBlob = source instanceof Blob;
    const objectUrl = isBlob ? URL.createObjectURL(source) : source;

    img.onload = () => {
      if (isBlob) URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = (err) => {
      if (isBlob) URL.revokeObjectURL(objectUrl);
      reject(err);
    };
    img.src = objectUrl;
  });
}

// Deteksi sudut kemiringan baris teks KTP (-12° s/d +12°)
function detectKtpSkewAngle(sourceCanvas) {
  const dw = 360;
  const dh = Math.max(120, Math.round(sourceCanvas.height * (dw / sourceCanvas.width)));

  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = dw;
  smallCanvas.height = dh;
  const sCtx = smallCanvas.getContext('2d');
  sCtx.drawImage(sourceCanvas, 0, 0, dw, dh);

  const rgba = sCtx.getImageData(0, 0, dw, dh).data;
  const gray = new Uint8ClampedArray(dw * dh);
  for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
    gray[p] = Math.max(rgba[i], rgba[i + 1], rgba[i + 2]);
  }

  const integral = new Float64Array((dw + 1) * (dh + 1));
  for (let y = 0; y < dh; y++) {
    let rowSum = 0;
    for (let x = 0; x < dw; x++) {
      rowSum += gray[y * dw + x];
      integral[(y + 1) * (dw + 1) + (x + 1)] = integral[y * (dw + 1) + (x + 1)] + rowSum;
    }
  }

  const ink = new Float32Array(dw * dh);
  const r = 10;
  for (let y = 0; y < dh; y++) {
    const y1 = Math.max(0, y - r);
    const y2 = Math.min(dh - 1, y + r);
    for (let x = 0; x < dw; x++) {
      const x1 = Math.max(0, x - r);
      const x2 = Math.min(dw - 1, x + r);
      const count = (x2 - x1 + 1) * (y2 - y1 + 1);
      const sum =
        integral[(y2 + 1) * (dw + 1) + (x2 + 1)] -
        integral[y1 * (dw + 1) + (x2 + 1)] -
        integral[(y2 + 1) * (dw + 1) + x1] +
        integral[y1 * (width + 1) + x1];
      const diff = sum / count - gray[y * dw + x];
      ink[y * dw + x] = diff > 10 ? diff : 0;
    }
  }

  const xStart = Math.round(dw * 0.08);
  const xEnd = Math.round(dw * 0.70);
  const yStart = Math.round(dh * 0.12);
  const yEnd = Math.round(dh * 0.78);
  const maxBins = dw + dh + 20;
  const rowTotals = new Float64Array(maxBins);

  function scoreAngle(deg) {
    const rad = (deg * Math.PI) / 180;
    const sinA = Math.sin(rad);
    const cosA = Math.cos(rad);
    const offset = Math.round(dw * 0.5) + 10;
    rowTotals.fill(0);

    for (let y = yStart; y < yEnd; y++) {
      const yCos = y * cosA + offset;
      for (let x = xStart; x < xEnd; x++) {
        const w = ink[y * dw + x];
        if (w > 0) {
          const bin = Math.round(-x * sinA + yCos);
          if (bin >= 0 && bin < maxBins) {
            rowTotals[bin] += w;
          }
        }
      }
    }

    let energy = 0;
    for (let i = 0; i < maxBins; i++) {
      const v = rowTotals[i];
      energy += v * v;
    }
    return energy;
  }

  let bestDeg = 0;
  let bestScore = -1;

  for (let deg = -12; deg <= 12; deg += 0.5) {
    const sc = scoreAngle(deg);
    if (sc > bestScore) {
      bestScore = sc;
      bestDeg = deg;
    }
  }

  for (let deg = bestDeg - 0.6; deg <= bestDeg + 0.6; deg += 0.15) {
    const sc = scoreAngle(deg);
    if (sc > bestScore) {
      bestScore = sc;
      bestDeg = deg;
    }
  }

  return Math.abs(bestDeg) < 0.4 ? 0 : bestDeg;
}

// Deteksi batas tepi fisik kartu e-KTP
function detectKtpCardBounds(canvas) {
  const dw = 240;
  const dh = Math.max(120, Math.round(canvas.height * (dw / canvas.width)));

  const sCanvas = document.createElement('canvas');
  sCanvas.width = dw;
  sCanvas.height = dh;
  const ctx = sCanvas.getContext('2d');
  ctx.drawImage(canvas, 0, 0, dw, dh);

  const rgba = ctx.getImageData(0, 0, dw, dh).data;
  const rowBlue = new Uint32Array(dh);
  const colBlue = new Uint32Array(dw);

  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      const idx = (y * dw + x) * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      if (b - r >= 8 && g >= r && b >= 85) {
        rowBlue[y]++;
        colBlue[x]++;
      }
    }
  }

  let top = -1;
  let bottom = -1;
  const minRow = Math.round(dw * 0.25);
  for (let y = 0; y < dh; y++) {
    if (rowBlue[y] >= minRow) {
      if (top === -1) top = y;
      bottom = y;
    }
  }

  let left = -1;
  let right = -1;
  const minCol = Math.round(dh * 0.25);
  for (let x = 0; x < dw; x++) {
    if (colBlue[x] >= minCol) {
      if (left === -1) left = x;
      right = x;
    }
  }

  if (top === -1 || left === -1) {
    return { x: 0, y: 0, w: canvas.width, h: canvas.height };
  }

  const cardW = right - left + 1;
  const cardH = bottom - top + 1;

  if (cardW < dw * 0.45 || cardH < dh * 0.45) {
    return { x: 0, y: 0, w: canvas.width, h: canvas.height };
  }

  const padX = Math.round(dw * 0.01);
  const padY = Math.round(dh * 0.01);
  const x0 = Math.max(0, left - padX);
  const y0 = Math.max(0, top - padY);
  const x1 = Math.min(dw - 1, right + padX);
  const y1 = Math.min(dh - 1, bottom + padY);

  const sx = canvas.width / dw;
  const sy = canvas.height / dh;

  return {
    x: Math.round(x0 * sx),
    y: Math.round(y0 * sy),
    w: Math.round((x1 - x0 + 1) * sx),
    h: Math.round((y1 - y0 + 1) * sy),
  };
}

// Bangun variasi gambar area lebar yang tahan terhadap foto cepat lapangan
async function buildKtpPasses(source) {
  const img = await loadImageElement(source);

  const baseW = Math.min(1500, Math.max(1200, img.width));
  const baseH = Math.round(img.height * (baseW / img.width));

  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = baseW;
  baseCanvas.height = baseH;
  const baseCtx = baseCanvas.getContext('2d');
  baseCtx.imageSmoothingEnabled = true;
  baseCtx.imageSmoothingQuality = 'high';
  baseCtx.drawImage(img, 0, 0, baseW, baseH);

  // 1. Luruskan kemiringan kartu (Auto-Deskew)
  const skewDeg = detectKtpSkewAngle(baseCanvas);
  let alignedCanvas = baseCanvas;

  if (skewDeg !== 0) {
    alignedCanvas = document.createElement('canvas');
    alignedCanvas.width = baseW;
    alignedCanvas.height = baseH;
    const aCtx = alignedCanvas.getContext('2d');
    aCtx.fillStyle = '#ffffff';
    aCtx.fillRect(0, 0, baseW, baseH);
    aCtx.imageSmoothingEnabled = true;
    aCtx.imageSmoothingQuality = 'high';
    aCtx.translate(baseW / 2, baseH / 2);
    aCtx.rotate((-skewDeg * Math.PI) / 180);
    aCtx.drawImage(baseCanvas, -baseW / 2, -baseH / 2, baseW, baseH);
  }

  // 2. Kunci batas fisik kartu e-KTP
  const card = detectKtpCardBounds(alignedCanvas);

  function extractMaxRgbFromCard(relX, relY, relW, relH, targetWidth, rotate90 = false, leftPadPx = 0) {
    const sx = Math.max(0, Math.round(card.x + card.w * relX));
    const sy = Math.max(0, Math.round(card.y + card.h * relY));
    const sw = Math.max(40, Math.min(alignedCanvas.width - sx, Math.round(card.w * relW)));
    const sh = Math.max(40, Math.min(alignedCanvas.height - sy, Math.round(card.h * relH)));

    const scale = targetWidth / (rotate90 ? sh : sw);
    const contentW = rotate90 ? Math.max(40, Math.round(sh * scale)) : targetWidth;
    const dstW = contentW + leftPadPx;
    const dstH = rotate90 ? targetWidth : Math.max(40, Math.round(sh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = dstW;
    canvas.height = dstH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, dstW, dstH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (rotate90) {
      ctx.translate(dstW / 2, dstH / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(alignedCanvas, sx, sy, sw, sh, -dstH / 2, -contentW / 2, dstH, contentW);
    } else {
      ctx.drawImage(alignedCanvas, sx, sy, sw, sh, leftPadPx, 0, contentW, dstH);
    }

    const rgba = ctx.getImageData(0, 0, dstW, dstH).data;
    const cleanGray = new Uint8ClampedArray(dstW * dstH);
    for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
      cleanGray[p] = Math.max(rgba[i], rgba[i + 1], rgba[i + 2]);
    }
    return { cleanGray, width: dstW, height: dstH };
  }

  // Pass 1: Blok Teks Kiri Lengkap (x: 1%..74%, y: 1.5%..96%)
  const leftBlock = extractMaxRgbFromCard(0.01, 0.015, 0.73, 0.945, 1300, false, 16);
  const leftFlat = normalizeIlluminationFlatField(leftBlock.cleanGray, leftBlock.width, leftBlock.height, 34);
  const leftStretched = stretchContrast(leftFlat, 0.008, 0.85);
  const leftBlockUrl = grayToCanvasDataUrl(leftStretched, leftBlock.width, leftBlock.height);

  // Pass 2: Blok Teks Kiri Binarisasi Otsu Crisp (dengan bias +6 agar garis vertikal "1" tetap utuh)
  const leftOtsu = applyOtsuThreshold(leftStretched, 6);
  const leftOtsuUrl = grayToCanvasDataUrl(leftOtsu, leftBlock.width, leftBlock.height);

  // Pass 2B: Zoom khusus pita angka NIK (2.4x) untuk pembacaan single-line PSM 7
  const nikZoomUrl = buildZoomedNikStrip(leftStretched, leftBlock.width, leftBlock.height);

  // Pass 3: Value-Column Crop (x: 23%..73%, y: 22%..93%)
  const valCol = extractMaxRgbFromCard(0.23, 0.22, 0.50, 0.71, 1100, false, 24);
  const valFlat = normalizeIlluminationFlatField(valCol.cleanGray, valCol.width, valCol.height, 30);
  const valStretched = stretchContrast(valFlat, 0.008, 0.85);
  const valueColumnUrl = grayToCanvasDataUrl(valStretched, valCol.width, valCol.height);

  // Pass 4: Rotasi 90 derajat (hanya jika foto KTP diambil menyamping 90°)
  const rot = extractMaxRgbFromCard(0, 0, 1, 1, 1250, true, 0);
  const rotFlat = normalizeIlluminationFlatField(rot.cleanGray, rot.width, rot.height, 34);
  const rotStretched = stretchContrast(rotFlat, 0.01, 0.85);
  const rotatedUrl = grayToCanvasDataUrl(rotStretched, rot.width, rot.height);

  return {
    leftBlockUrl,
    leftOtsuUrl,
    nikZoomUrl,
    valueColumnUrl,
    rotatedUrl,
    leftOtsuData: {
      binary: leftOtsu,
      width: leftBlock.width,
      height: leftBlock.height,
    },
  };
}

function prepareImagesForOCR(dataUrl, mode = 'rekening') {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (mode !== 'rekening') {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const maxW = Math.min(1000, img.width);
        const scale = maxW / img.width;
        canvas.width = maxW;
        canvas.height = Math.round(img.height * scale);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve({ primaryUrl: canvas.toDataURL('image/png'), secondaryUrl: null });
        return;
      }

      const cropW = img.width;
      const cropH = Math.round(img.height * 0.70);

      const targetWidth = Math.min(1150, Math.max(900, cropW));
      const scale = targetWidth / cropW;
      const w = targetWidth;
      const h = Math.round(cropH * scale);

      const baseCanvas = document.createElement('canvas');
      baseCanvas.width = w;
      baseCanvas.height = h;
      const ctx = baseCanvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, cropW, cropH, 0, 0, w, h);

      const imgData = ctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      const redWeighted = new Uint8ClampedArray(w * h);

      for (let i = 0, p = 0; i < data.length; i += 4, p++) {
        redWeighted[p] = Math.round(0.55 * data[i] + 0.30 * data[i + 1] + 0.15 * data[i + 2]);
      }

      const smoothed = gaussianSmooth3x3(redWeighted, w, h);

      const binCanvas = document.createElement('canvas');
      binCanvas.width = w;
      binCanvas.height = h;
      const bCtx = binCanvas.getContext('2d');
      const bImgData = bCtx.createImageData(w, h);
      const bData = bImgData.data;
      const binary = applyLocalAdaptiveThreshold(smoothed, w, h, 22, 6, true);

      for (let i = 0, p = 0; i < bData.length; i += 4, p++) {
        const val = binary[p];
        bData[i] = val;
        bData[i + 1] = val;
        bData[i + 2] = val;
        bData[i + 3] = 255;
      }
      bCtx.putImageData(bImgData, 0, 0);

      const normCanvas = document.createElement('canvas');
      normCanvas.width = w;
      normCanvas.height = h;
      const nCtx = normCanvas.getContext('2d');
      const nImgData = nCtx.createImageData(w, h);
      const nData = nImgData.data;
      const normalized = normalizeLocalBackground(smoothed, w, h, 28);

      for (let i = 0, p = 0; i < nData.length; i += 4, p++) {
        const val = normalized[p];
        nData[i] = val;
        nData[i + 1] = val;
        nData[i + 2] = val;
        nData[i + 3] = 255;
      }
      nCtx.putImageData(nImgData, 0, 0);

      resolve({
        primaryUrl: binCanvas.toDataURL('image/png'),
        secondaryUrl: normCanvas.toDataURL('image/png'),
      });
    };
    img.onerror = () => resolve({ primaryUrl: dataUrl, secondaryUrl: null });
    img.src = dataUrl;
  });
}

function normalizeTokenLookalikes(token) {
  return (token || '')
    .replace(/[€£¥$%&*#@~^]/g, '')
    .replace(/[OoQqD]/g, '0')
    .replace(/[Iil|!]/g, '1')
    .replace(/[Zz]/g, '2')
    .replace(/[A]/g, '4')
    .replace(/[Ss]/g, '5')
    .replace(/[G]/g, '6')
    .replace(/[B]/g, '8');
}

function extractPureDigitsFromToken(token) {
  const stripped = (token || '').replace(/[^A-Za-z0-9|!€£¥$%&*#@~^]/g, '');
  if (!stripped) return '';
  const normalized = normalizeTokenLookalikes(stripped).replace(/\D/g, '');
  const rawMeaningfulLen = stripped.replace(/[^A-Za-z0-9]/g, '').length;
  if (!rawMeaningfulLen) return '';
  return normalized.length / rawMeaningfulLen >= 0.65 ? normalized : '';
}

export function isValidIndonesianNIKStructure(nik16) {
  if (!/^\d{16}$/.test(nik16)) return false;

  const prov = parseInt(nik16.slice(0, 2), 10);
  const kab = parseInt(nik16.slice(2, 4), 10);
  const kec = parseInt(nik16.slice(4, 6), 10);
  let day = parseInt(nik16.slice(6, 8), 10);
  const month = parseInt(nik16.slice(8, 10), 10);
  const seq = parseInt(nik16.slice(12, 16), 10);

  if (day > 40) day -= 40;

  if (prov < 11 || prov > 99) return false;
  if (kab < 1 || kec < 1 || seq < 1) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const maxDaysByMonth = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (day > maxDaysByMonth[month]) return false;

  return true;
}

export function isKnownIndonesianProvince(nik16) {
  if (!/^\d{16}$/.test(nik16)) return false;
  return KNOWN_PROVINCE_CODES.has(parseInt(nik16.slice(0, 2), 10));
}

function applyHeaderGuidedProvinceRepair(nik16, headerProvCode = '') {
  if (!/^\d{16}$/.test(nik16) || !/^\d{2}$/.test(headerProvCode)) return nik16;
  const currentProv = nik16.slice(0, 2);
  if (currentProv === headerProvCode) return nik16;

  const diffCount =
    (currentProv[0] !== headerProvCode[0] ? 1 : 0) +
    (currentProv[1] !== headerProvCode[1] ? 1 : 0);

  if (diffCount === 1) {
    const repaired = headerProvCode + nik16.slice(2);
    if (isValidIndonesianNIKStructure(repaired)) {
      return repaired;
    }
  }

  return nik16;
}

function extractProvinceCodeFromHeader(rawText) {
  for (const entry of PROVINCE_NAME_TO_CODE) {
    if (entry.pattern.test(rawText)) {
      return entry.code;
    }
  }
  return '';
}

function buildExpectedNikDateCode(birthDate, gender) {
  if (!birthDate) return '';
  const parts = birthDate.split('-');
  if (parts.length !== 3) return '';
  const yy = parts[0].slice(2, 4);
  const mm = parts[1];
  let ddNum = parseInt(parts[2], 10);
  if (isNaN(ddNum) || ddNum < 1 || ddNum > 31) return '';
  if (gender === 'Perempuan') ddNum += 40;
  return `${String(ddNum).padStart(2, '0')}${mm}${yy}`;
}

function scoreNikCandidate(nik16, headerProvCode, expectedDateCode, isExplicitLine) {
  if (!/^\d{16}$/.test(nik16)) return -999;
  let score = 0;
  if (isValidIndonesianNIKStructure(nik16)) score += 100;
  if (isKnownIndonesianProvince(nik16)) score += 45;
  if (isExplicitLine) score += 30;
  if (headerProvCode && nik16.slice(0, 2) === headerProvCode) score += 70;
  if (expectedDateCode && nik16.slice(6, 12) === expectedDateCode) score += 65;
  return score;
}

function extractBestNikFromDigitStream(
  digitStream,
  headerProvCode = '',
  expectedDateCode = '',
  isExplicitLine = false
) {
  if (!digitStream || digitStream.length < 16) return { valid: '', fallback: '', score: -999 };
  let bestValid = '';
  let bestScore = -999;
  let fallback = '';

  for (let i = 0; i <= digitStream.length - 16; i++) {
    const rawSub = digitStream.slice(i, i + 16);
    const candidate = applyHeaderGuidedProvinceRepair(rawSub, headerProvCode);
    const sc = scoreNikCandidate(candidate, headerProvCode, expectedDateCode, isExplicitLine);

    if (isValidIndonesianNIKStructure(candidate) && sc > bestScore) {
      bestScore = sc;
      bestValid = candidate;
    }
    if (!fallback) fallback = candidate;
  }

  return { valid: bestValid, fallback, score: bestScore };
}

function cleanKtpPunctuation(str) {
  return (str || '')
    .replace(/^['"‘’“”:;=\-.,|!l1€£¥$~\s]+/, '')
    .replace(/['"‘’“”|!;:,.\-_~*+=<>[\]{}€£¥$]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripNoiseChars(str) {
  return (str || '')
    .replace(/['"‘’“”|\\/=_~*+<>[\]{}:;€£¥$^`@#&%]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanAlphaField(str) {
  const recoveredI = (str || '')
    .replace(/([A-Za-z])[!|1]([A-Za-z])/g, '$1I$2')
    .replace(/([A-Za-z]{2,})[!|1](?=\s|$)/g, '$1I');

  let cleaned = stripNoiseChars(cleanKtpPunctuation(recoveredI));
  cleaned = cleaned
    .replace(/^[A-Za-z]\s+(?=[A-Za-z]{3,})/, '')
    .replace(/\s+[B-DF-HJ-NP-TV-Zb-df-hj-np-tv-z]$/, '');

  const words = cleaned
    .split(/\s+/)
    .map((word) => {
      const letterCount = (word.match(/[A-Za-z]/g) || []).length;
      if (letterCount >= 2) {
        return word
          .replace(/0/g, 'O')
          .replace(/1/g, 'I')
          .replace(/4/g, 'A')
          .replace(/5/g, 'S')
          .replace(/8/g, 'B')
          .replace(/[^A-Za-z.-]/g, '');
      }
      return word.replace(/[^A-Za-z.-]/g, '');
    })
    .filter((word) => {
      if (!word) return false;
      if (/([A-Za-z])\1\1/i.test(word)) return false;
      const lettersOnly = word.replace(/[^A-Za-z]/g, '');
      if (lettersOnly.length >= 6 && !/[AEIOUY]/i.test(lettersOnly)) return false;
      return true;
    });

  return words
    .join(' ')
    .replace(/^[.-]+|[.-]+$/g, '')
    .trim()
    .toUpperCase();
}

function containsKtpLabelWord(str) {
  const upper = (str || '').toUpperCase();
  return /\b(?:NIK|NAMA|NARNA|SAMA|TEMPAT|TORMPAT|TAMPAT|LAHIR|LAHLR|TANGGAL|TGL|JENIS|KELAMIN|GOL|DARAH|ALAMAT|ALARNAT|AIAMAT|DESA|KECAMATAN|AGAMA|STATUS|PERKAWINAN|PEKERJAAN|KEWARGANEGARAAN|BERLAKU|SEUMUR|HIDUP|PROVINSI|KABUPATEN|KOTA|WNI)\b/.test(
    upper
  );
}

function containsPlaceOrCityWord(str) {
  const upper = (str || '').toUpperCase();
  return /\b(?:BALIKPAPAN|BATAM|KOTABATAM|SERASAN|JAKARTA|BANDUNG|SURABAYA|MEDAN|MAKASSAR|SEMARANG|PALEMBANG|PEKANBARU|DENPASAR|YOGYAKARTA|SOLO|SURAKARTA|MALANG|BOGOR|DEPOK|TANGERANG|BEKASI|PONTIANAK|SAMARINDA|BANJARMASIN|MANADO|PALU|KENDARI|AMBON|JAYAPURA|KUPANG|MATARAM|SERANG|CILEGON|TANGERANG\s*SELATAN)\b/.test(
    upper
  );
}

function containsNonNameWord(str) {
  if (containsKtpLabelWord(str)) return true;
  if (containsPlaceOrCityWord(str)) return true;
  const upper = (str || '').toUpperCase();
  return /\b(?:PERUM|PERUMAHAN|BLOK|JL|JLN|JALAN|GG|GANG|KOMP|KOMPLEK|DUSUN|DSN|KP|KAMPUNG|LINGKUNGAN|BANJAR|JORONG|GAMPONG|RT|RW|KEL|KEC|KAB|NO|NOMOR|LAKI|PEREMPUAN|MALE|FEMALE|ISLAM|KRISTEN|CHRISTIAN|KATOLIK|CATHOLIC|HINDU|BUDDHA|KONGHUCU|KAWIN|BELUM|CERAI|PELAJAR|MAHASISWA|KARYAWAN|WIRASWASTA|PEDAGANG|PETANI|BURUH|NELAYAN|MENGURUS|RUMAH|TANGGA|SWASTA|NEGERI|HONORER|PENSIUNAN|TNI|POLRI)\b/.test(
    upper
  );
}

function scoreNameCandidate(name, authorityBonus = 0) {
  if (!name || name.length < 3 || name.length > 50) return -999;
  if (containsNonNameWord(name)) return -999;

  const words = name.split(/\s+/);
  if (words.length > 6) return -999;
  const singleLetters = words.filter((w) => w.length === 1).length;
  if (singleLetters >= 2) return -999;

  if (words.length === 1 && name.length <= 3) return -999;

  let score = authorityBonus;
  score += Math.min(name.length, 26);
  if (words.length >= 2) score += 20;
  if (/[^A-Z\s.-]/.test(name)) score -= 30;
  if (name.includes('-')) score -= 10;
  return score;
}

function parseDateParts(dStr, mStr, yStr) {
  const dd = normalizeTokenLookalikes(dStr).replace(/\D/g, '').padStart(2, '0');
  const mm = normalizeTokenLookalikes(mStr).replace(/\D/g, '').padStart(2, '0');
  const yyyy = normalizeTokenLookalikes(yStr).replace(/\D/g, '');
  const dayNum = parseInt(dd, 10);
  const monthNum = parseInt(mm, 10);

  if (dayNum >= 1 && dayNum <= 31 && monthNum >= 1 && monthNum <= 12 && yyyy.length === 4) {
    return `${yyyy}-${mm}-${dd}`;
  }
  return '';
}

function extractKtpBirthInfo(lines) {
  let ttlLineIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(
      /(?:T[eo]mp[ao]t\s*[/\\|1lI]?\s*(?:T[gq9][l1iI]|T[ao]ngg[ao][l1])\s*L[ao]h[i1l]r|T[eo]mp[ao]t\s+L[ao]h[i1l]r|T[gq9][l1iI]\s*L[ao]h[i1l]r)\s*[:;=\-.]?\s*(.+)$/i
    );
    if (!m) continue;

    ttlLineIdx = i;
    const val = m[1].trim();
    const dateMatch = val.match(
      /[,;./]?\s*([0-3OolI]\d)\s*[-/. ]\s*([01OolI]\d)\s*[-/. ]\s*((?:19|20)[0-9OolI]{2})/
    );

    if (dateMatch) {
      const rawPlace = val.slice(0, dateMatch.index);
      const birthPlace = cleanAlphaField(rawPlace);
      const birthDate = parseDateParts(dateMatch[1], dateMatch[2], dateMatch[3]);
      if (birthPlace && !containsKtpLabelWord(birthPlace)) {
        return { birthPlace, birthDate, ttlLineIdx };
      }
    }

    const partialDateMatch = val.match(/[,;./]?\s*\d{2}\s*[-/.]\s*\d{2}/);
    const rawPlace = partialDateMatch ? val.slice(0, partialDateMatch.index) : val;
    const birthPlace = cleanAlphaField(rawPlace);
    if (birthPlace && !containsKtpLabelWord(birthPlace)) {
      return { birthPlace, birthDate: '', ttlLineIdx };
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const pattern = line.match(
      /([A-Za-z][A-Za-z\s.'-]{2,25})[,;./]\s*([0-3OolI]\d)\s*[-/. ]\s*([01OolI]\d)\s*[-/. ]\s*((?:19|20)[0-9OolI]{2})/
    );
    if (!pattern) continue;

    const placePart = pattern[1].replace(/^.*(?:LAHIR|LAHLR|TGL|TANGGAL|TEMPAT|TORMPAT)\s*[:;=\-.]?\s*/i, '');
    const birthPlace = cleanAlphaField(placePart);
    const birthDate = parseDateParts(pattern[2], pattern[3], pattern[4]);

    if (birthPlace.length >= 3 && !containsKtpLabelWord(birthPlace)) {
      return { birthPlace, birthDate, ttlLineIdx: i };
    }
  }

  return { birthPlace: '', birthDate: '', ttlLineIdx };
}

function extractKtpName(lines, nikLineIdx, ttlLineIdx, isValueColumnCrop = false) {
  let bestName = '';
  let bestScore = -999;

  for (const line of lines) {
    const m = line.match(
      /(?:^|[^A-Za-z])(?:N[aA][rnm]{1,2}[aA]|H[aA][rnm][aA]|N[aA]m[oae])(?:\s+Lengkap)?\s*([:;=\-.]?)\s*(.+)$/i
    );
    if (!m) continue;
    const hasCleanSeparator = Boolean(m[1]);
    let rawVal = m[2].trim();

    if (!hasCleanSeparator && /^[RBIl1|;]\s*[A-Z]{3,}/i.test(rawVal)) {
      rawVal = rawVal.replace(/^[RBIl1|;]\s*/i, '');
    }

    const candidate = cleanAlphaField(rawVal);
    const sc = scoreNameCandidate(candidate, hasCleanSeparator ? 210 : 175);
    if (sc > bestScore) {
      bestScore = sc;
      bestName = candidate;
    }
  }

  if (bestName) {
    return { name: bestName, score: bestScore };
  }

  const dateLineIdx = lines.findIndex((l) =>
    /(?:\d{2}\s*[-/.]\s*\d{2}\s*[-/.]\s*(?:19|20)\d{2}|[A-Za-z]{3,}\s*,\s*\d{1,2}\s*[-/.])/.test(l)
  );

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!/^['"‘’“”:|]/.test(rawLine)) continue;
    if (dateLineIdx > 0 && i >= dateLineIdx) continue;
    const candidate = cleanAlphaField(rawLine);
    const sc = scoreNameCandidate(candidate, 145);
    if (sc > bestScore) {
      bestScore = sc;
      bestName = candidate;
    }
  }

  if (dateLineIdx > 0) {
    const beforeDateLine = lines[dateLineIdx - 1].trim();
    const candidate = cleanAlphaField(beforeDateLine);
    const sc = scoreNameCandidate(candidate, 130);
    if (sc > bestScore) {
      bestScore = sc;
      bestName = candidate;
    }
  }

  if (bestName) {
    return { name: bestName, score: bestScore };
  }

  if (isValueColumnCrop) {
    if (ttlLineIdx > 0) {
      const candidate = cleanAlphaField(lines[ttlLineIdx - 1]);
      const sc = scoreNameCandidate(candidate, 115);
      if (sc > bestScore) {
        bestScore = sc;
        bestName = candidate;
      }
    }
    if (!bestName) {
      for (let i = 0; i < Math.min(2, lines.length); i++) {
        if (/\d{2}[-/.]\d{2}[-/.]\d{4}/.test(lines[i])) break;
        const candidate = cleanAlphaField(lines[i]);
        const sc = scoreNameCandidate(candidate, 95);
        if (sc > bestScore) {
          bestScore = sc;
          bestName = candidate;
        }
      }
    }
    return { name: bestName, score: bestScore };
  }

  const candidateIndices = [];
  if (ttlLineIdx > 0) candidateIndices.push(ttlLineIdx - 1);
  if (nikLineIdx >= 0 && nikLineIdx + 1 < lines.length && nikLineIdx + 1 !== ttlLineIdx) {
    candidateIndices.push(nikLineIdx + 1);
  }

  for (const idx of candidateIndices) {
    const rawLine = lines[idx].trim();
    if (!rawLine) continue;

    const colonSplit = rawLine.split(/[:;=]/);
    const valuePart = colonSplit.length >= 2 ? colonSplit.slice(1).join(' ') : rawLine;
    const candidate = cleanAlphaField(valuePart);
    const sc = scoreNameCandidate(candidate, 45);
    if (sc > bestScore) {
      bestScore = sc;
      bestName = candidate;
    }
  }

  return { name: bestName, score: bestScore };
}

function extractKtpGender(lines) {
  for (const line of lines) {
    if (/PEREMPUAN|WANITA|\bFEMALE\b/i.test(line)) return 'Perempuan';
    if (/LAKI|\bMALE\b/i.test(line)) return 'Laki-laki';
  }
  return '';
}

function cleanStreetText(raw) {
  let cleaned = stripNoiseChars(cleanKtpPunctuation(raw))
    .replace(/^\s*\d{1,2}\s+(?=[A-Za-z]{2,})/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

  cleaned = cleaned.replace(/^(?:JA|J[1LI]|JLN)\.?\s+/, 'JL. ');
  cleaned = cleaned
    .replace(/([A-Z])NO\.?\s*(\d+)\b/g, '$1 NO. $2')
    .replace(/\bNO\.?\s*(\d+)\b/g, 'NO. $1');
  return cleaned;
}

function extractKtpAddress(lines, isValueColumnCrop = false) {
  let alamatIdx = -1;
  let firstStreet = '';

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/(?:^|[^A-Za-z])(?:A[l1I][ao][mn][ao]t|AIamat)\s*[:;=\-.]?\s*(.*)$/i);
    if (m) {
      alamatIdx = i;
      firstStreet = cleanStreetText(m[1]);
      break;
    }
  }

  if (alamatIdx === -1 && isValueColumnCrop) {
    for (let i = 0; i < lines.length; i++) {
      if (/PEREMPUAN|WANITA|\bFEMALE\b|LAKI|\bMALE\b/i.test(lines[i]) && i + 1 < lines.length) {
        alamatIdx = i + 1;
        firstStreet = cleanStreetText(lines[alamatIdx]);
        break;
      }
    }
  }

  const streetParts = firstStreet ? [firstStreet] : [];
  const subParts = [];

  const startIdx = alamatIdx !== -1 ? alamatIdx + 1 : 0;
  const endIdx = alamatIdx !== -1 ? Math.min(lines.length - 1, alamatIdx + 5) : lines.length - 1;

  for (let j = startIdx; j <= endIdx; j++) {
    const line = lines[j].trim();
    if (!line) continue;

    if (
      alamatIdx !== -1 &&
      /(?:^|[^A-Za-z])(?:Agama|Status|Perkawinan|Pekerjaan|Kewarganegaraan|Berlaku|ISLAM|KRISTEN|CHRISTIAN|KATOLIK|HINDU|BUDDHA|KONGHUCU|KAWIN|BELUM|CERAI)\b/i.test(
        line
      )
    ) {
      break;
    }

    const rtMatch = line.match(/(?:^|[^A-Za-z])(?:RT\s*[/\\|1lI]?\s*RW|RITRW|RTIRW)\s*[:;=\-.]?\s*(.*)$/i);
    if (rtMatch) {
      const rawRt = normalizeTokenLookalikes(rtMatch[1]);
      const pair = rawRt.match(/(\d{1,3})\s*[/\\|1lI-]?\s*(\d{1,3})/);
      if (pair) {
        subParts.push(`RT/RW ${pair[1].padStart(3, '0')}/${pair[2].padStart(3, '0')}`);
      } else {
        const cleanedRt = extractPureDigitsFromToken(rtMatch[1]);
        if (cleanedRt && cleanedRt.length >= 2) {
          subParts.push(`RT/RW ${cleanedRt}`);
        }
      }
      continue;
    }

    if (isValueColumnCrop) {
      const bareRt = normalizeTokenLookalikes(line).match(/^[:;=\-.|\s]*(\d{2,3})\s*[/\\|1lI-]\s*(\d{2,3})$/);
      if (bareRt) {
        subParts.push(`RT/RW ${bareRt[1].padStart(3, '0')}/${bareRt[2].padStart(3, '0')}`);
        continue;
      }
    }

    const kelMatch = line.match(
      /(?:^|[^A-Za-z])(?:Ke[l1I]\s*[/\\|1lI]?\s*Desa|KevDesa|KelDesa|Kelurahan|Desa)\s*[:;=\-.]?\s*(.+)$/i
    );
    if (kelMatch) {
      const kelVal = cleanAlphaField(kelMatch[1]);
      if (kelVal && !containsKtpLabelWord(kelVal)) subParts.push(`KEL. ${kelVal}`);
      continue;
    }

    const kecMatch = line.match(/(?:^|[^A-Za-z])(?:Kecamatan|Kec\.?)\s*[:;=\-.]?\s*(.+)$/i);
    if (kecMatch) {
      const kecVal = cleanAlphaField(kecMatch[1]);
      if (kecVal && !containsKtpLabelWord(kecVal)) subParts.push(`KEC. ${kecVal}`);
      continue;
    }

    if (isValueColumnCrop && subParts.length >= 1 && !containsKtpLabelWord(line)) {
      const bareArea = cleanAlphaField(line);
      if (bareArea.length >= 3) {
        if (subParts.length === 1) {
          subParts.push(`KEL. ${bareArea}`);
          continue;
        }
        if (subParts.length === 2) {
          subParts.push(`KEC. ${bareArea}`);
          continue;
        }
      }
    }

    if (
      alamatIdx !== -1 &&
      j === alamatIdx + 1 &&
      subParts.length === 0 &&
      !containsKtpLabelWord(line) &&
      !/\bRT\b|\bRW\b/i.test(line)
    ) {
      const cont = cleanStreetText(line);
      if (cont.length >= 3) {
        streetParts.push(cont);
      }
    }
  }

  const fullStreet = streetParts.join(' ').replace(/\s+/g, ' ').trim();
  return [fullStreet, ...subParts].filter(Boolean).join(', ');
}

function cleanOccupationValue(rawVal) {
  const rawUpper = (rawVal || '').toUpperCase();

  for (const entry of STANDARD_KTP_OCCUPATIONS) {
    if (entry.pattern.test(rawUpper)) {
      return entry.label;
    }
  }

  let cleaned = cleanKtpPunctuation(rawVal)
    .replace(/['"‘’“”|=_~*+<>[\]{}:;€£¥$^`@#&%]/g, ' ')
    .replace(/\s*\/\s*/g, '/')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

  cleaned = cleaned
    .replace(/^[A-Z]\s+(?=[A-Z]{3,})/, '')
    .replace(/\s+(?:[A-Z0-9]{1,2}|[0-9]+[A-Z]*)\s*$/, '')
    .trim();

  const parts = cleaned
    .split('/')
    .map((seg) => cleanAlphaField(seg))
    .filter(Boolean);

  return parts.join('/');
}

function extractKtpOccupation(lines) {
  let statusIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/Status\s*Perkawinan|Perkawinan|\b(?:KAWIN|BELUM\s*KAWIN|CERAI)\b/i.test(line)) {
      statusIdx = i;
    }

    const m = line.match(/(?:^|[^A-Za-z])P[eo]k[eo]rj[ao]{1,2}n\s*[:;=\-.]?\s*(.+)$/i);
    if (!m) continue;

    const val = cleanOccupationValue(m[1]);
    if (val.length >= 3 && !containsKtpLabelWord(val)) {
      return val;
    }
  }

  if (statusIdx >= 0 && statusIdx + 1 < lines.length) {
    const nextLine = lines[statusIdx + 1].trim();
    if (nextLine && !/Kewarganegaraan|WNI|WNA|Berlaku/i.test(nextLine)) {
      const colonSplit = nextLine.split(/[:;=]/);
      const rawVal = colonSplit.length >= 2 ? colonSplit.slice(1).join(' ') : nextLine;
      const val = cleanOccupationValue(rawVal);
      if (val.length >= 3 && !containsKtpLabelWord(val)) {
        return val;
      }
    }
  }

  return '';
}

function parseKtpFieldsFromText(
  rawText,
  knownHeaderProvCode = '',
  knownDateCode = '',
  isValueColumnCrop = false
) {
  const lines = rawText.split('\n').map((l) => l.trim()).filter(Boolean);
  const headerProvCode = extractProvinceCodeFromHeader(rawText) || knownHeaderProvCode;

  const { birthPlace, birthDate, ttlLineIdx } = extractKtpBirthInfo(lines);
  const gender = extractKtpGender(lines);
  const expectedDateCode = buildExpectedNikDateCode(birthDate, gender) || knownDateCode;

  let bestValidNik = '';
  let bestNikScore = -999;
  let fallback16 = '';
  let nikLineIdx = -1;

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    const labelMatch = line.match(/(?:N[I1l|]K|HIK)\s*[:;=\-.]?\s*(.+)$/i);
    if (!labelMatch) continue;

    const afterLabel = labelMatch[1].replace(/^[lIi|!1]\s+/, '');
    const tokens = afterLabel.trim().split(/\s+/);
    const digitTokens = tokens.map(extractPureDigitsFromToken).filter(Boolean);

    const joined = digitTokens.join('');
    const { valid, fallback, score } = extractBestNikFromDigitStream(
      joined,
      headerProvCode,
      expectedDateCode,
      true
    );
    if (valid && score > bestNikScore) {
      bestNikScore = score;
      bestValidNik = valid;
      nikLineIdx = idx;
    }
    if (fallback && !fallback16) {
      fallback16 = fallback;
      if (nikLineIdx === -1) nikLineIdx = idx;
    }
  }

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    const tokens = line.trim().split(/\s+/);
    const digitTokens = tokens
      .map(extractPureDigitsFromToken)
      .filter((d) => d.length >= 3);

    const joined = digitTokens.join('');
    const { valid, fallback, score } = extractBestNikFromDigitStream(
      joined,
      headerProvCode,
      expectedDateCode,
      false
    );
    if (valid && score > bestNikScore) {
      bestNikScore = score;
      bestValidNik = valid;
      if (nikLineIdx === -1) nikLineIdx = idx;
    }
    if (fallback && !fallback16) {
      fallback16 = fallback;
      if (nikLineIdx === -1) nikLineIdx = idx;
    }
  }

  const { name: customerName, score: nameScore } = extractKtpName(
    lines,
    nikLineIdx,
    ttlLineIdx,
    isValueColumnCrop
  );
  const address = extractKtpAddress(lines, isValueColumnCrop);
  const occupation = extractKtpOccupation(lines);

  return {
    nik: bestValidNik || fallback16 || '',
    nikScore: bestNikScore,
    headerProvCode,
    expectedDateCode,
    customerName,
    nameScore,
    birthPlace,
    birthDate,
    gender,
    address,
    occupation,
  };
}

function cleanAndFixAccountCandidate(rawDigits) {
  if (!rawDigits) return '';
  let acc = rawDigits;

  if (acc.length === 14 && acc.startsWith('11')) {
    acc = acc.slice(1);
  }
  if (acc.length === 14 && (acc.startsWith('1') || acc.startsWith('0'))) {
    acc = acc.slice(0, 13);
  }
  if (acc.length === 13 && acc.startsWith('19')) {
    acc = '13' + acc.slice(2);
  }

  return acc;
}

function parseRekeningFromText(rawText) {
  let detectedProduct = '';
  if (/simpel|pelajar/i.test(rawText)) {
    detectedProduct = 'Tabungan Simpanan Pelajar';
  } else if (/payroll/i.test(rawText)) {
    detectedProduct = 'Tabungan Payroll';
  } else if (/now/i.test(rawText)) {
    detectedProduct = 'Tabungan Now';
  }

  const lines = rawText.split('\n');
  let best13 = '';
  let fallbackDigits = '';

  for (const line of lines) {
    if (/rp/i.test(line)) continue;
    const tokens = line.trim().split(/\s+/);

    for (const rawToken of tokens) {
      const normalized = extractPureDigitsFromToken(rawToken);
      if (normalized.length < 10) continue;

      const fixed = cleanAndFixAccountCandidate(normalized);
      if (fixed.length === 13 && (fixed.startsWith('1') || fixed.startsWith('0'))) {
        best13 = fixed;
        break;
      }
      if (!fallbackDigits && fixed.length >= 10 && fixed.length <= 13) {
        fallbackDigits = fixed;
      }
    }
    if (best13) break;
  }

  if (!best13) {
    for (const line of lines) {
      if (/rp/i.test(line)) continue;
      const filteredTokens = line
        .trim()
        .split(/\s+/)
        .map(extractPureDigitsFromToken)
        .filter((d) => d.length >= 2);

      const joined = filteredTokens.join('');
      if (joined.length >= 10) {
        const fixed = cleanAndFixAccountCandidate(joined);
        if (fixed.length === 13 && (fixed.startsWith('1') || fixed.startsWith('0'))) {
          best13 = fixed;
          break;
        }
        if (!fallbackDigits && fixed.length >= 10) {
          fallbackDigits = fixed;
        }
      }
    }
  }

  return {
    accountNumber: best13 || fallbackDigits || '',
    detectedProduct,
  };
}

export async function extractTextFromImage(imageSource, mode = 'rekening', onProgress) {
  let worker = null;
  try {
    worker = await createWorker('eng', 1, {
      logger: (m) => {
        if (m.status === 'recognizing text' && onProgress) {
          onProgress(Math.round(m.progress * 100));
        }
      },
    });

    if (mode === 'ktp') {
      const {
        leftBlockUrl,
        leftOtsuUrl,
        nikZoomUrl,
        valueColumnUrl,
        rotatedUrl,
        leftOtsuData,
      } = await buildKtpPasses(imageSource);

      const best = {
        nik: '',
        customerName: '',
        birthPlace: '',
        birthDate: '',
        gender: '',
        address: '',
        occupation: '',
      };
      let bestNameScore = -999;
      let headerProvCode = '';
      let knownDateCode = '';
      const nikCandidates = [];

      const passes = [
        { name: 'Full Left Block', url: leftBlockUrl, psm: '6', whitelist: '', isValueCol: false },
        { name: 'Full Left Block (Otsu)', url: leftOtsuUrl, psm: '6', whitelist: '', isValueCol: false },
        { name: 'Value Column (Full Margin)', url: valueColumnUrl, psm: '6', whitelist: '', isValueCol: true },
        { name: 'Rotated 90deg', url: rotatedUrl, psm: '3', whitelist: '', isValueCol: false },
      ];

      for (const pass of passes) {
        if (
          pass.name === 'Rotated 90deg' &&
          best.customerName &&
          best.birthDate &&
          nikCandidates.length > 0
        ) {
          break;
        }

        try {
          await worker.setParameters({
            tessedit_pageseg_mode: pass.psm,
            tessedit_char_whitelist: pass.whitelist,
          });
        } catch {
          // Abaikan jika parameter tidak didukung
        }

        const { data } = await worker.recognize(pass.url);
        console.log(`[L-Rekap OCR KTP - ${pass.name}]:`, data.text);
        const parsed = parseKtpFieldsFromText(
          data.text || '',
          headerProvCode,
          knownDateCode,
          pass.isValueCol
        );

        if (parsed.headerProvCode && !headerProvCode) {
          headerProvCode = parsed.headerProvCode;
        }
        if (parsed.expectedDateCode && !knownDateCode) {
          knownDateCode = parsed.expectedDateCode;
        }

        if (parsed.nik && /^\d{16}$/.test(parsed.nik)) {
          nikCandidates.push(parsed.nik);
        }

        if (parsed.customerName && !containsPlaceOrCityWord(parsed.customerName) && parsed.nameScore > bestNameScore) {
          bestNameScore = parsed.nameScore;
          best.customerName = parsed.customerName;
        }
        if (parsed.birthPlace && !best.birthPlace) {
          best.birthPlace = parsed.birthPlace;
        }
        if (parsed.birthDate && !best.birthDate) {
          best.birthDate = parsed.birthDate;
        }
        if (parsed.gender && !best.gender) {
          best.gender = parsed.gender;
        }
        if (parsed.address && parsed.address.length > best.address.length) {
          best.address = parsed.address;
        }
        if (parsed.occupation && !best.occupation) {
          best.occupation = parsed.occupation;
        }
      }

      // Pass khusus Zoom Baris NIK (PSM 7 single line, whitelist angka) untuk memecahkan konflik 1 vs 3
      if (nikZoomUrl) {
        try {
          await worker.setParameters({
            tessedit_pageseg_mode: '7',
            tessedit_char_whitelist: '0123456789',
          });
          const { data } = await worker.recognize(nikZoomUrl);
          console.log('[L-Rekap OCR KTP - NIK Strip Zoom]:', data.text);
          const stream = (data.text || '').replace(/\D/g, '');
          const { valid } = extractBestNikFromDigitStream(
            stream,
            headerProvCode,
            knownDateCode,
            true
          );
          if (valid) nikCandidates.push(valid);
        } catch {
          // Abaikan jika gagal
        }
      }

      if (best.customerName) {
        best.customerName = cleanAlphaField(best.customerName);
        if (containsPlaceOrCityWord(best.customerName) || scoreNameCandidate(best.customerName, 100) < 0) {
          best.customerName = '';
        }
      }

      const finalDateCode = buildExpectedNikDateCode(best.birthDate, best.gender) || knownDateCode;
      best.nik = resolveBestNik(nikCandidates, headerProvCode, finalDateCode, leftOtsuData);

      return best;
    }

    const { primaryUrl, secondaryUrl } = await prepareImagesForOCR(imageSource, mode);

    if (mode === 'rekening') {
      const res1 = await worker.recognize(primaryUrl);
      console.log('[L-Rekap OCR Pass 1]:', res1.data.text);
      let parsed = parseRekeningFromText(res1.data.text || '');

      if (parsed.accountNumber.length !== 13 && secondaryUrl) {
        const res2 = await worker.recognize(secondaryUrl);
        console.log('[L-Rekap OCR Pass 2]:', res2.data.text);
        const parsed2 = parseRekeningFromText(res2.data.text || '');

        if (parsed2.accountNumber.length === 13) {
          parsed.accountNumber = parsed2.accountNumber;
        } else if (parsed2.accountNumber.length > parsed.accountNumber.length) {
          parsed.accountNumber = parsed2.accountNumber;
        }
        if (!parsed.detectedProduct && parsed2.detectedProduct) {
          parsed.detectedProduct = parsed2.detectedProduct;
        }
      }

      return parsed;
    }

    if (mode === 'outlet') {
      const { data } = await worker.recognize(primaryUrl);
      const rawText = data.text || '';
      const lines = rawText.split('\n').map((l) => l.trim().toUpperCase());
      const patternMatch = rawText.toUpperCase().match(/[A-Z]{2,5}-[A-Z0-9]{2,5}-\d{2,5}/);
      if (patternMatch) return patternMatch[0];

      const fallbackLine = lines.find((l) => l.length >= 5 && l.length <= 20 && /[A-Z0-9-]/.test(l));
      return fallbackLine || '';
    }

    return '';
  } catch (error) {
    console.error('OCR Error:', error);
    if (mode === 'ktp') {
      return {
        nik: '',
        customerName: '',
        birthPlace: '',
        birthDate: '',
        gender: '',
        address: '',
        occupation: '',
      };
    }
    return mode === 'rekening' ? { accountNumber: '', detectedProduct: '' } : '';
  } finally {
    if (worker) {
      await worker.terminate();
    }
  }
}