import React, { useState } from 'react';
import { 
  Upload, FileText, Image as ImageIcon, CheckCircle, 
  Loader2, Download, Wand2, Edit3 
} from 'lucide-react';
import { AppState, Solution, GeneratedPage, ImageRatio } from './types';
import { extractAndSolveQuestions, generateHandwrittenImage, editGeneratedImage } from './services/geminiService';
import { generatePDF, fileToBase64 } from './utils/pdfUtils';

const App: React.FC = () => {
  // State
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  
  // Inputs
  const [questionFile, setQuestionFile] = useState<File | null>(null);
  const [handwritingFile, setHandwritingFile] = useState<File | null>(null);
  
  // Data
  const [solutions, setSolutions] = useState<Solution[]>([]);
  const [generatedPages, setGeneratedPages] = useState<GeneratedPage[]>([]);
  
  // Config
  const [aspectRatio, setAspectRatio] = useState<ImageRatio>(ImageRatio.PORTRAIT);

  // Edit Modal State
  const [editingImageId, setEditingImageId] = useState<string | null>(null);
  const [editPrompt, setEditPrompt] = useState("");
  const [isEditing, setIsEditing] = useState(false);

  // --- Handlers ---

  const handleQuestionUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) setQuestionFile(e.target.files[0]);
  };

  const handleHandwritingUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) setHandwritingFile(e.target.files[0]);
  };

  const startAnalysis = async () => {
    if (!questionFile) return;
    setAppState(AppState.ANALYZING);
    try {
      const base64 = await fileToBase64(questionFile);
      // Simple mime type detection
      const mimeType = questionFile.type || (questionFile.name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
      
      const extractedSolutions = await extractAndSolveQuestions(base64, mimeType);
      setSolutions(extractedSolutions);
      setAppState(AppState.REVIEW_SOLUTIONS);
    } catch (error) {
      console.error(error);
      alert("Failed to analyze document. Please try again.");
      setAppState(AppState.IDLE);
    }
  };

  const updateSolutionText = (id: string, newText: string) => {
    setSolutions(prev => prev.map(s => s.id === id ? { ...s, solutionText: newText } : s));
  };

  const startGeneration = async () => {
    if (!handwritingFile) return;
    setAppState(AppState.GENERATING_IMAGES);
    
    // Initialize placeholders
    const newPages: GeneratedPage[] = solutions.map(sol => ({
      id: sol.id,
      solutionId: sol.id,
      imageUrl: '',
      status: 'pending'
    }));
    setGeneratedPages(newPages);

    const handwritingBase64 = await fileToBase64(handwritingFile);
    
    // Process one by one to avoid rate limits and manage state gracefully
    for (let i = 0; i < solutions.length; i++) {
      const solution = solutions[i];
      
      // Update status to generating
      setGeneratedPages(prev => prev.map(p => p.id === solution.id ? { ...p, status: 'generating' } : p));

      try {
        // Remove "data:image/xyz;base64," prefix from handwriting sample for the API if fileToBase64 didn't handle it cleanly enough for inlineData usage
        // Note: fileToBase64 returns raw base64 string, so we need to pass that.
        // The service adds the prefix for the final image source, but the API needs raw base64.
        
        // Wait for generation
        const generatedImageBase64 = await generateHandwrittenImage(
          solution, 
          handwritingBase64, 
          aspectRatio
        );

        setGeneratedPages(prev => prev.map(p => 
          p.id === solution.id ? { ...p, status: 'completed', imageUrl: generatedImageBase64 } : p
        ));
      } catch (error) {
        console.error(`Failed to generate solution ${solution.questionNumber}`, error);
        setGeneratedPages(prev => prev.map(p => 
          p.id === solution.id ? { ...p, status: 'failed' } : p
        ));
      }
    }
    setAppState(AppState.REVIEW_IMAGES);
  };

  const handleEditImage = async () => {
    if (!editingImageId || !editPrompt) return;
    setIsEditing(true);
    const page = generatedPages.find(p => p.id === editingImageId);
    if (!page) return;

    try {
      // Strip prefix for API call
      const base64Raw = page.imageUrl.split(',')[1];
      const newImage = await editGeneratedImage(base64Raw, editPrompt);
      
      setGeneratedPages(prev => prev.map(p => 
        p.id === editingImageId ? { ...p, imageUrl: newImage } : p
      ));
      setEditPrompt("");
      setEditingImageId(null);
    } catch (e) {
      alert("Failed to edit image. Try a different prompt.");
    } finally {
      setIsEditing(false);
    }
  };

  const handleDownloadPDF = () => {
    const blob = generatePDF(generatedPages);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'homework_solutions.pdf';
    a.click();
    URL.revokeObjectURL(url);
  };

  // --- Render Steps ---

  const renderUpload = () => (
    <div className="max-w-2xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="grid md:grid-cols-2 gap-6">
        {/* Question Upload */}
        <div className={`
          border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center text-center transition-all
          ${questionFile ? 'border-green-500 bg-green-50' : 'border-slate-300 hover:border-blue-400 bg-white'}
        `}>
          <input 
            type="file" 
            id="q-upload" 
            className="hidden" 
            accept=".pdf,image/*"
            onChange={handleQuestionUpload} 
          />
          <label htmlFor="q-upload" className="cursor-pointer w-full flex flex-col items-center">
            {questionFile ? (
              <>
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mb-3">
                  <CheckCircle className="w-6 h-6 text-green-600" />
                </div>
                <p className="font-semibold text-slate-800 truncate max-w-[200px]">{questionFile.name}</p>
                <span className="text-sm text-green-600 mt-1">Ready to analyze</span>
              </>
            ) : (
              <>
                <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mb-3">
                  <FileText className="w-6 h-6 text-slate-500" />
                </div>
                <p className="font-semibold text-slate-700">Question Paper</p>
                <span className="text-sm text-slate-500 mt-1">Upload PDF or Image</span>
              </>
            )}
          </label>
        </div>

        {/* Handwriting Upload */}
        <div className={`
          border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center text-center transition-all
          ${handwritingFile ? 'border-green-500 bg-green-50' : 'border-slate-300 hover:border-blue-400 bg-white'}
        `}>
          <input 
            type="file" 
            id="h-upload" 
            className="hidden" 
            accept="image/*"
            onChange={handleHandwritingUpload} 
          />
          <label htmlFor="h-upload" className="cursor-pointer w-full flex flex-col items-center">
            {handwritingFile ? (
              <>
                 <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mb-3">
                  <CheckCircle className="w-6 h-6 text-green-600" />
                </div>
                <p className="font-semibold text-slate-800 truncate max-w-[200px]">{handwritingFile.name}</p>
                <span className="text-sm text-green-600 mt-1">Style loaded</span>
              </>
            ) : (
              <>
                <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mb-3">
                  <ImageIcon className="w-6 h-6 text-slate-500" />
                </div>
                <p className="font-semibold text-slate-700">Handwriting Sample</p>
                <span className="text-sm text-slate-500 mt-1">Upload reference image</span>
              </>
            )}
          </label>
        </div>
      </div>

      <button 
        onClick={startAnalysis}
        disabled={!questionFile || !handwritingFile}
        className="w-full py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-bold text-lg shadow-lg shadow-blue-200 disabled:opacity-50 disabled:cursor-not-allowed hover:scale-[1.01] transition-all flex items-center justify-center gap-2"
      >
        <Wand2 className="w-5 h-5" />
        Analyze & Solve
      </button>
    </div>
  );

  const renderAnalyzing = () => (
    <div className="flex flex-col items-center justify-center py-20 animate-in fade-in">
      <Loader2 className="w-16 h-16 text-blue-600 animate-spin mb-6" />
      <h3 className="text-2xl font-bold text-slate-800 mb-2">Analyzing Questions...</h3>
      <p className="text-slate-500">Gemini is reading your document and preparing solutions.</p>
    </div>
  );

  const renderReviewSolutions = () => (
    <div className="max-w-4xl mx-auto animate-in fade-in">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-slate-800">Review Solutions</h2>
        <div className="flex gap-4">
           <button 
            onClick={startGeneration}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors shadow-md"
          >
            Generate Images
          </button>
        </div>
      </div>

      <div className="space-y-6">
        {solutions.map((solution, idx) => (
          <div key={solution.id} className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <div className="flex justify-between items-start mb-4">
              <span className="px-3 py-1 bg-blue-100 text-blue-700 text-sm font-bold rounded-full">
                Question {solution.questionNumber}
              </span>
            </div>
            <div className="mb-4 text-slate-600 font-medium">
              {solution.questionText}
            </div>
            <div className="relative">
              <label className="block text-xs font-bold text-slate-400 mb-1 uppercase tracking-wider">Solution Text</label>
              <textarea 
                className="w-full min-h-[100px] p-3 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 font-mono text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                value={solution.solutionText}
                onChange={(e) => updateSolutionText(solution.id, e.target.value)}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderGenerating = () => (
    <div className="max-w-4xl mx-auto py-12">
      <div className="text-center mb-12">
        <h2 className="text-2xl font-bold text-slate-800 mb-4">Writing your homework...</h2>
        <div className="w-full bg-slate-200 rounded-full h-2.5 mb-2 max-w-md mx-auto">
          <div 
            className="bg-blue-600 h-2.5 rounded-full transition-all duration-500"
            style={{ width: `${(generatedPages.filter(p => p.status === 'completed').length / solutions.length) * 100}%` }}
          ></div>
        </div>
        <p className="text-slate-500 text-sm">
          {generatedPages.filter(p => p.status === 'completed').length} of {solutions.length} pages completed
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
        {generatedPages.map((page, idx) => (
          <div key={page.id} className="aspect-[3/4] bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden relative group">
            {page.status === 'completed' ? (
              <img src={page.imageUrl} alt={`Page ${idx + 1}`} className="w-full h-full object-cover" />
            ) : page.status === 'failed' ? (
              <div className="flex flex-col items-center justify-center h-full text-red-500 p-4 text-center">
                <span className="font-bold">Generation Failed</span>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-slate-400 bg-slate-50">
                {page.status === 'generating' ? (
                  <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                ) : (
                  <span className="text-sm">Waiting...</span>
                )}
              </div>
            )}
            <div className="absolute top-2 left-2 px-2 py-1 bg-black/50 text-white text-xs rounded">
              Page {idx + 1}
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderReviewImages = () => (
    <div className="max-w-6xl mx-auto animate-in fade-in">
      <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
        <div>
          <h2 className="text-3xl font-bold text-slate-900">Final Review</h2>
          <p className="text-slate-500">Inspect your generated handwritten pages.</p>
        </div>
        <button 
          onClick={handleDownloadPDF}
          className="px-8 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold shadow-lg shadow-green-200 flex items-center gap-2 transition-transform hover:-translate-y-1"
        >
          <Download className="w-5 h-5" />
          Download PDF
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {generatedPages.map((page, idx) => (
          <div key={page.id} className="group relative bg-white rounded-xl shadow-md transition-shadow hover:shadow-xl overflow-hidden">
            <div className="aspect-[3/4] relative bg-slate-100">
               <img src={page.imageUrl} alt={`Solution ${idx + 1}`} className="w-full h-full object-cover" />
               
               {/* Overlay Actions */}
               <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-4">
                 <button 
                  onClick={() => setEditingImageId(page.id)}
                  className="p-3 bg-white text-slate-900 rounded-full hover:bg-blue-50 transition-colors"
                  title="Edit with AI"
                 >
                   <Edit3 className="w-5 h-5" />
                 </button>
               </div>
            </div>
            <div className="p-4 border-t border-slate-100">
              <h4 className="font-semibold text-slate-800">Page {idx + 1}</h4>
              <p className="text-xs text-slate-500">Question {solutions[idx]?.questionNumber}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  // --- Modal ---
  const renderEditModal = () => {
    if (!editingImageId) return null;
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
        <div className="bg-white w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200">
          <div className="p-6">
            <h3 className="text-xl font-bold text-slate-900 mb-2">Edit Page</h3>
            <p className="text-slate-500 text-sm mb-4">Describe what you want to change (e.g., "Add a coffee stain", "Make the ink darker").</p>
            
            <textarea
              value={editPrompt}
              onChange={(e) => setEditPrompt(e.target.value)}
              placeholder="Enter your edit instructions..."
              className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 focus:ring-2 focus:ring-blue-500 outline-none h-32 resize-none mb-4"
            />
            
            <div className="flex gap-3 justify-end">
              <button 
                onClick={() => { setEditingImageId(null); setEditPrompt(""); }}
                className="px-4 py-2 text-slate-600 font-medium hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button 
                onClick={handleEditImage}
                disabled={!editPrompt || isEditing}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
              >
                {isEditing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                {isEditing ? 'Editing...' : 'Apply Edit'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#FDFBF7] text-slate-900 pb-20">
      
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white">
              <FileText className="w-5 h-5" />
            </div>
            <h1 className="font-bold text-xl tracking-tight">Homework<span className="text-blue-600">Handwriter</span></h1>
          </div>
          <div className="flex items-center gap-4 text-sm font-medium text-slate-500">
            <span className={appState === AppState.IDLE ? 'text-blue-600' : ''}>1. Upload</span>
            <span className="text-slate-300">/</span>
            <span className={appState === AppState.REVIEW_SOLUTIONS ? 'text-blue-600' : ''}>2. Solve</span>
            <span className="text-slate-300">/</span>
            <span className={appState === AppState.REVIEW_IMAGES ? 'text-blue-600' : ''}>3. Download</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-6 py-12">
        {appState === AppState.IDLE && renderUpload()}
        {appState === AppState.ANALYZING && renderAnalyzing()}
        {appState === AppState.REVIEW_SOLUTIONS && renderReviewSolutions()}
        {appState === AppState.GENERATING_IMAGES && renderGenerating()}
        {appState === AppState.REVIEW_IMAGES && renderReviewImages()}
      </main>

      {renderEditModal()}
    </div>
  );
};

export default App;