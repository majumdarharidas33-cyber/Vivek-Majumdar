
import React, { useState, useEffect, useCallback } from 'react';
import Spinner from './Spinner';

interface ApiKeySelectorProps {
  onKeySelected: () => void;
  children: React.ReactNode;
}

const ApiKeySelector: React.FC<ApiKeySelectorProps> = ({ onKeySelected, children }) => {
  const [hasKey, setHasKey] = useState<boolean | null>(null);

  const checkKey = useCallback(async () => {
    try {
        if (window.aistudio && typeof window.aistudio.hasSelectedApiKey === 'function') {
            const keyStatus = await window.aistudio.hasSelectedApiKey();
            setHasKey(keyStatus);
            if (keyStatus) {
                onKeySelected();
            }
        } else {
             // Fallback for environments where aistudio is not available
            setHasKey(true);
            onKeySelected();
        }
    } catch (e) {
        console.error("Error checking for API key:", e);
        setHasKey(true); // Assume key exists to not block in case of error
        onKeySelected();
    }
  }, [onKeySelected]);

  useEffect(() => {
    checkKey();
  }, [checkKey]);

  const handleSelectKey = async () => {
    try {
        if (window.aistudio && typeof window.aistudio.openSelectKey === 'function') {
            await window.aistudio.openSelectKey();
            // Assume success and optimistically update UI
            setHasKey(true);
            onKeySelected();
        }
    } catch (e) {
        console.error("Error opening API key selection:", e);
    }
  };

  if (hasKey === null) {
    return (
      <div className="flex flex-col items-center justify-center p-8 rounded-lg bg-gray-800 border border-gray-700">
        <Spinner className="w-8 h-8 text-blue-400" />
        <p className="mt-4 text-gray-300">Checking API key status...</p>
      </div>
    );
  }

  if (!hasKey) {
    return (
      <div className="flex flex-col items-center justify-center p-8 rounded-lg bg-gray-800 border border-gray-700 text-center">
        <h3 className="text-xl font-semibold text-white mb-2">API Key Required for Veo</h3>
        <p className="text-gray-400 mb-4">
          Video generation with Veo requires a project with billing enabled. Please select your API key to proceed.
        </p>
        <button
          onClick={handleSelectKey}
          className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg transition-colors duration-200"
        >
          Select API Key
        </button>
        <a
          href="https://ai.google.dev/gemini-api/docs/billing"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 text-sm text-blue-400 hover:text-blue-300"
        >
          Learn more about billing
        </a>
      </div>
    );
  }

  return <>{children}</>;
};

export default ApiKeySelector;
