const path = require('path');
const fs = require('fs');

/**
 * Extract text from a document based on its file type.
 * Supports PDF, DOCX, and images (via OCR).
 */
async function extractText(filePath, mimeType) {
  const ext = path.extname(filePath).toLowerCase();

  try {
    if (ext === '.pdf' || mimeType === 'application/pdf') {
      return await extractFromPdf(filePath);
    }

    if (ext === '.docx' || mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      return await extractFromDocx(filePath);
    }

    if (['.jpg', '.jpeg', '.png', '.tiff', '.bmp'].includes(ext) ||
        (mimeType && mimeType.startsWith('image/'))) {
      return await extractFromImage(filePath);
    }

    if (ext === '.txt' || ext === '.csv' || (mimeType && mimeType.startsWith('text/'))) {
      return fs.readFileSync(filePath, 'utf8');
    }

    return '';
  } catch (err) {
    console.error(`Text extraction failed for ${filePath}:`, err.message);
    return '';
  }
}

async function extractFromPdf(filePath) {
  const pdfParse = require('pdf-parse');
  const buffer = fs.readFileSync(filePath);
  const data = await pdfParse(buffer);
  return data.text || '';
}

async function extractFromDocx(filePath) {
  const mammoth = require('mammoth');
  const result = await mammoth.extractRawText({ path: filePath });
  return result.value || '';
}

async function extractFromImage(filePath) {
  try {
    const Tesseract = require('tesseract.js');
    const { data: { text } } = await Tesseract.recognize(filePath, 'eng', {
      logger: () => {} // suppress progress logs
    });
    return text || '';
  } catch (err) {
    console.error('OCR failed:', err.message);
    return '';
  }
}

module.exports = { extractText };
