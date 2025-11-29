export enum AppState {
  IDLE = 'IDLE',
  ANALYZING = 'ANALYZING',
  REVIEW_SOLUTIONS = 'REVIEW_SOLUTIONS',
  GENERATING_IMAGES = 'GENERATING_IMAGES',
  REVIEW_IMAGES = 'REVIEW_IMAGES',
  COMPLETED = 'COMPLETED'
}

export interface Solution {
  id: string;
  questionNumber: string;
  questionText: string;
  solutionText: string;
}

export interface GeneratedPage {
  id: string;
  solutionId: string;
  imageUrl: string;
  base64Data?: string; // For PDF generation
  status: 'pending' | 'generating' | 'completed' | 'failed';
}

export enum ImageRatio {
  PORTRAIT = '3:4',
  LANDSCAPE = '4:3',
  SQUARE = '1:1'
}