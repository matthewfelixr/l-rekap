import Tesseract from 'tesseract.js';

export async function extractTextFromImage(imageDataUrl, mode = 'rekening', onProgress) {
  try {
    const result = await Tesseract.recognize(imageDataUrl, 'eng', {
      logger: (m) => {
        if (m.status === 'recognizing text' && onProgress) {
          onProgress(Math.round(m.progress * 100));
        }
      },
    });

    const rawText = result.data.text || '';

    if (mode === 'rekening') {
      const cleaned = rawText.replace(/[\s-]/g, '');
      const match = cleaned.match(/\d{10,13}/);
      return match ? match[0] : '';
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
  }
}
