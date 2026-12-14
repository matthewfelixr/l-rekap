import { createWorker } from 'tesseract.js';

// Blur Gaussian 3x3 ringan untuk melebur garis piksel LCD monitor tanpa menghilangkan garis tipis angka 4/3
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

      out[y * width + x] = sum >> 4; // dibagi 16
    }
  }
  return out;
}

// Local Adaptive Thresholding menggunakan Integral Image
function applyLocalAdaptiveThreshold(grayArray, width, height, radius = 22, offset = 6) {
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
      // Teks putih (> localMean + offset) menjadi hitam (0), latar menjadi putih (255)
      output[y * width + x] = pixel > localMean + offset ? 0 : 255;
    }
  }

  return output;
}

// Normalisasi latar lokal agar foto layar kontras rendah tetap bersih di Pass 2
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
      // Petakan selisih positif (teks terang) menjadi gelap di atas latar putih 255
      const val = 255 - Math.max(0, Math.min(255, Math.round(diff * 4.5)));
      output[y * width + x] = val;
    }
  }
  return output;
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

      // Ambil dari tepi paling atas (y=0) hingga 70% tinggi agar posisi mepet atas tidak terpotong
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

      // Channel merah dominan (0.55*R + 0.30*G + 0.15*B) memisahkan teks putih dari layar biru/cyan
      for (let i = 0, p = 0; i < data.length; i += 4, p++) {
        redWeighted[p] = Math.round(0.55 * data[i] + 0.30 * data[i + 1] + 0.15 * data[i + 2]);
      }

      // Haluskan grid LCD monitor dengan Gaussian 3x3
      const smoothed = gaussianSmooth3x3(redWeighted, w, h);

      // PASS 1: Local Adaptive Binary (radius=22, offset=6)
      const binCanvas = document.createElement('canvas');
      binCanvas.width = w;
      binCanvas.height = h;
      const bCtx = binCanvas.getContext('2d');
      const bImgData = bCtx.createImageData(w, h);
      const bData = bImgData.data;
      const binary = applyLocalAdaptiveThreshold(smoothed, w, h, 22, 6);

      for (let i = 0, p = 0; i < bData.length; i += 4, p++) {
        const val = binary[p];
        bData[i] = val;
        bData[i + 1] = val;
        bData[i + 2] = val;
        bData[i + 3] = 255;
      }
      bCtx.putImageData(bImgData, 0, 0);

      // PASS 2: Local-Normalized Grayscale (cadangan jika Pass 1 belum mendapat 13 digit)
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
  return token
    .replace(/[OoQqD]/g, '0')
    .replace(/[Iil|!]/g, '1')
    .replace(/[Zz]/g, '2')
    .replace(/[A]/g, '4')
    .replace(/[Ss]/g, '5')
    .replace(/[G]/g, '6')
    .replace(/[B]/g, '8');
}

function cleanAndFixAccountCandidate(rawDigits) {
  if (!rawDigits) return '';
  let acc = rawDigits;

  // Jika 14 digit diawali '11' (garis tepi layar terbaca '1' di depan 13 digit Mandiri), buang '1' depan
  if (acc.length === 14 && acc.startsWith('11')) {
    acc = acc.slice(1);
  }

  // Jika 14 digit diawali '1' atau '0' (ikon Copy di kanan menempel tanpa spasi), ambil 13 digit awal
  if (acc.length === 14 && (acc.startsWith('1') || acc.startsWith('0'))) {
    acc = acc.slice(0, 13);
  }

  // Koreksi prefix 13 digit Mandiri jika '3' tipis terbaca '9'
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
    // Lewati baris nominal saldo (Rp ...)
    if (/rp/i.test(line)) continue;

    // Pecah per spasi agar ikon Copy di sebelah kanan tidak ikut digabung
    const tokens = line.trim().split(/\s+/);

    for (const rawToken of tokens) {
      const stripped = rawToken.replace(/[^A-Za-z0-9|!]/g, '');
      if (stripped.length < 10) continue;

      // Hanya konversi huruf mirip angka jika token didominasi angka (>= 70% digit)
      const digitCount = (stripped.match(/\d/g) || []).length;
      if (digitCount / stripped.length < 0.7) continue;

      const normalized = normalizeTokenLookalikes(stripped).replace(/\D/g, '');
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

  // Fallback jika nomor rekening terpecah spasi di tengah (misal "121001 4980498")
  if (!best13) {
    for (const line of lines) {
      if (/rp/i.test(line)) continue;
      // Buang token pendek non-angka di ujung kanan (ikon Copy) sebelum menggabungkan
      const filteredTokens = line
        .trim()
        .split(/\s+/)
        .filter((t) => {
          const clean = t.replace(/[^A-Za-z0-9]/g, '');
          if (!clean) return false;
          const d = (clean.match(/\d/g) || []).length;
          return d >= 2 && d / clean.length >= 0.6;
        });

      const joined = normalizeTokenLookalikes(filteredTokens.join('')).replace(/\D/g, '');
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

export async function extractTextFromImage(imageDataUrl, mode = 'rekening', onProgress) {
  let worker = null;
  try {
    const { primaryUrl, secondaryUrl } = await prepareImagesForOCR(imageDataUrl, mode);

    worker = await createWorker('eng', 1, {
      logger: (m) => {
        if (m.status === 'recognizing text' && onProgress) {
          onProgress(Math.round(m.progress * 100));
        }
      },
    });

    if (mode === 'rekening') {
      // PASS 1: Red-Channel + Gaussian Anti-Moire + Local Adaptive Binary
      const res1 = await worker.recognize(primaryUrl);
      console.log('[L-Rekap OCR Pass 1]:', res1.data.text);
      let parsed = parseRekeningFromText(res1.data.text || '');

      // PASS 2: Local-Normalized Grayscale (jika Pass 1 belum dapat 13 digit penuh)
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
    return mode === 'rekening' ? { accountNumber: '', detectedProduct: '' } : '';
  } finally {
    if (worker) {
      await worker.terminate();
    }
  }
}

// SOFAR INI YG PALING GG