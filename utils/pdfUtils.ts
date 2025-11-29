import jsPDF from 'jspdf';
import { GeneratedPage } from '../types';

export const generatePDF = (pages: GeneratedPage[]): Blob => {
  // A4 size in mm: 210 x 297
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = 210;
  const pageHeight = 297;

  pages.forEach((page, index) => {
    if (index > 0) {
      doc.addPage();
    }

    if (page.imageUrl) {
      // Scale image to fit page with some margin
      const margin = 10;
      const maxWidth = pageWidth - (margin * 2);
      const maxHeight = pageHeight - (margin * 2);

      // We assume the image is roughly A4 ratio or we fit it 'contain' style
      doc.addImage(page.imageUrl, 'PNG', margin, margin, maxWidth, maxHeight, undefined, 'FAST');
    }
  });

  return doc.output('blob');
};

export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      // Remove data URL prefix (e.g., "data:image/jpeg;base64,")
      const base64 = result.split(',')[1];
      resolve(base64);
    };
    reader.onerror = error => reject(error);
  });
};
