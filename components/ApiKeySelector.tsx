import React, { useEffect, useState } from 'react';
import { Key } from 'lucide-react';

interface Props {
  onKeySelected: () => void;
}

export const ApiKeySelector: React.FC<Props> = ({ onKeySelected }) => {
  const [hasKey, setHasKey] = useState(false);
  const [loading, setLoading] = useState(true);

  const checkKey = async () => {
    try {
      if (window.aistudio && window.aistudio.hasSelectedApiKey) {
        const selected = await window.aistudio.hasSelectedApiKey();
        setHasKey(selected);
        if (selected) {
          onKeySelected();
        }
      }
    } catch (e) {
      console.error("Error checking API key", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkKey();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectKey = async () => {
    try {
      if (window.aistudio && window.aistudio.openSelectKey) {
        await window.aistudio.openSelectKey();
        // Assume success after dialog closes (race condition mitigation per instructions)
        setHasKey(true);
        onKeySelected();
      } else {
        alert("AI Studio environment not detected.");
      }
    } catch (e) {
      console.error("Error selecting API key", e);
      // If failed with specific error, reset
      setHasKey(false);
    }
  };

  if (loading) return <div className="p-4 text-center">Checking permissions...</div>;
  if (hasKey) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-white p-8 rounded-2xl shadow-2xl max-w-md w-full text-center border border-slate-200">
        <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <Key className="w-8 h-8 text-blue-600" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Connect Google AI</h2>
        <p className="text-slate-600 mb-6">
          To generate high-quality 4K handwritten solutions using Gemini 3 Pro, you need to connect your Google Cloud project.
        </p>
        <button
          onClick={handleSelectKey}
          className="w-full py-3 px-6 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-all shadow-lg shadow-blue-200 flex items-center justify-center gap-2"
        >
          Select API Key
        </button>
        <p className="mt-4 text-xs text-slate-400">
          This uses a paid billing project. See <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noreferrer" className="underline hover:text-blue-500">Billing Documentation</a> for details.
        </p>
      </div>
    </div>
  );
};
