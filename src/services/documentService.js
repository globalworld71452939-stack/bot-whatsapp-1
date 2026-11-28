import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger.js';

const TEMP_DIR = path.join(process.cwd(), 'temp');

export const documentService = {
  async createPdf(text, filename = 'document.pdf') {
    if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true });
    const filepath = path.join(TEMP_DIR, filename);

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument();
      const stream = fs.createWriteStream(filepath);

      doc.pipe(stream);
      doc.fontSize(12).text(text, 50, 50);
      doc.end();

      stream.on('finish', () => resolve(filepath));
      stream.on('error', reject);
    });
  },

  async convertToDocx(text, filename = 'document.docx') {
    // Note: Pour Word (.docx), nous utiliserons une approche simple de texte formatté
    // ou une librairie comme `docx`. Pour l'instant, on génère un fichier texte renommé
    // ou un wrapper basique.
    if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true });
    const filepath = path.join(TEMP_DIR, filename);
    fs.writeFileSync(filepath, text); // Simple version
    return filepath;
  }
};
