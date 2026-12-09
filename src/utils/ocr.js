import { createWorker } from 'tesseract.js';

function preprocessImageForOCR(dataUrl, mode = 'rekening') {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      if (mode === 'rekening') {
        // Ambil area tengah yang aman untuk foto wide/jarak sedang
        const cropX = Math.round(img.width * 0.15);
        const cropY = Math.round(img.height * 0.15);
        const cropW = Math.round(img.width * 0.75);
        const cropH = Math.round(img.height * 0.55);

        // Kunci lebar maksimal 900px agar tidak melewati batas memori canvas di browser HP
        const targetWidth = Math.min(900, Math.round(cropW * 1.5));
        const scale = targetWidth / cropW;
        canvas.width = targetWidth;
        canvas.height = Math.round(cropH * scale);

        // Matikan smoothing agar piksel angka tetap tajam di HP maupun laptop
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, canvas.width, canvas.height);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;

        // Hitung rata-rata kecerahan (luminance) khusus area dalam crop
        let sum = 0;
        let count = 0;
        for (let i = 0; i < data.length; i += 16) {
          const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          // Abaikan piksel casing hitam pekat (< 50)
          if (lum > 50) {
            sum += lum;
            count++;
          }
        }
        const avgScreenLum = count > 0 ? sum / count : 130;

        // Teks nomor rekening di layar Livin' selalu lebih terang (+18 poin) dari rata-rata background layarnya
        const threshold = avgScreenLum + 18;

        for (let i = 0; i < data.length; i += 4) {
          const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          // Invert biner adaptif: teks terang jadi hitam pekat (0), background layar jadi putih bersih (255)
          const val = lum > threshold ? 0 : 255;
          data[i] = val;
          data[i + 1] = val;
          data[i + 2] = val;
        }

        ctx.putImageData(imageData, 0, 0);
      } else {
        // Mode Outlet (plang/stiker)
        const maxOutletWidth = Math.min(1000, img.width);
        const outletScale = maxOutletWidth / img.width;
        canvas.width = maxOutletWidth;
        canvas.height = Math.round(img.height * outletScale);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        const contrast = 1.5;
        const intercept = 128 * (1 - contrast);

        for (let i = 0; i < data.length; i += 4) {
          const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          const adjusted = Math.min(255, Math.max(0, gray * contrast + intercept));
          data[i] = adjusted;
          data[i + 1] = adjusted;
          data[i + 2] = adjusted;
        }
        ctx.putImageData(imageData, 0, 0);
      }

      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export async function extractTextFromImage(imageDataUrl, mode = 'rekening', onProgress) {
  let worker = null;
  try {
    const processedUrl = await preprocessImageForOCR(imageDataUrl, mode);

    worker = await createWorker('eng', 1, {
      logger: (m) => {
        if (m.status === 'recognizing text' && onProgress) {
          onProgress(Math.round(m.progress * 100));
        }
      },
    });

    if (mode === 'rekening') {
      // Cara resmi Tesseract.js v5 mengunci pengenalan khusus angka
      await worker.setParameters({
        tessedit_char_whitelist: '0123456789',
      });
    }

    const { data } = await worker.recognize(processedUrl);
    const rawText = data.text || '';
    console.log('[L-Rekap OCR Raw]:', rawText);

    if (mode === 'rekening') {
      const lines = rawText.split('\n');

      for (const line of lines) {
        const digitsOnly = line.replace(/\D/g, '');
        if (digitsOnly.length < 10) continue;

        // Prioritas 1: Nomor rekening Mandiri 13 digit (diawali 1 atau 0, potong ikon copy di kanan)
        const mandiri13 = digitsOnly.match(/[01]\d{12}/);
        if (mandiri13) return mandiri13[0];

        // Prioritas 2: Deretan 10-13 digit angka lainnya
        const generalMatch = digitsOnly.match(/\d{10,13}/);
        if (generalMatch) return generalMatch[0];
      }

      // Fallback seluruh teks
      const allDigits = rawText.replace(/\D/g, '');
      const fallback13 = allDigits.match(/[01]\d{12}/);
      if (fallback13) return fallback13[0];

      const fallbackAny = allDigits.match(/\d{10,13}/);
      return fallbackAny ? fallbackAny[0] : '';
    }

    if (mode === 'outlet') {
      const lines = rawText.split('\n').map((l) => l.trim().toUpperCase());
      const patternMatch = rawText.toUpperCase().match(/[A-Z]{2,5}-[A-Z0-9]{2,5}-\d{2,5}/);
      if (patternMatch) return patternMatch[0];

      const fallbackLine = lines.find((l) => l.length >= 5 && l.length <= 20 && /[A-Z0-9-]/.test(l));
      return fallbackLine || '';
    }

    return '';
  } catch (error) {
    console.error('OCR Error:', error);
    return '';
  } finally {
    if (worker) {
      await worker.terminate();
    }
  }
}