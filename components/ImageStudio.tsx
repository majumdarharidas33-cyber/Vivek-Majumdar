
import React, { useState, useCallback } from 'react';
import { generateImage, analyzeImage, editImage } from '../services/geminiService';
import { fileToBase64 } from '../utils/fileUtils';
import { AspectRatio } from '../types';
import Spinner from './common/Spinner';

type ImageMode = 'generate' | 'analyze' | 'edit';

const ImageStudio: React.FC = () => {
    const [mode, setMode] = useState<ImageMode>('generate');
    const [prompt, setPrompt] = useState('');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imageUrl, setImageUrl] = useState<string | null>(null);
    const [generatedImage, setGeneratedImage] = useState<string | null>(null);
    const [analysisResult, setAnalysisResult] = useState<string | null>(null);
    const [editedImage, setEditedImage] = useState<string | null>(null);
    const [aspectRatio, setAspectRatio] = useState<AspectRatio>('1:1');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setImageFile(file);
            setImageUrl(URL.createObjectURL(file));
            setAnalysisResult(null);
            setEditedImage(null);
        }
    };

    const handleRun = useCallback(async () => {
        if (!prompt || isLoading) return;
        setIsLoading(true);
        setError(null);
        setGeneratedImage(null);
        setAnalysisResult(null);
        setEditedImage(null);

        try {
            if (mode === 'generate') {
                const base64Image = await generateImage(prompt, aspectRatio);
                setGeneratedImage(`data:image/jpeg;base64,${base64Image}`);
            } else if ((mode === 'analyze' || mode === 'edit') && imageFile) {
                const base64Image = await fileToBase64(imageFile);
                if (mode === 'analyze') {
                    const result = await analyzeImage(prompt, base64Image, imageFile.type);
                    setAnalysisResult(result);
                } else { // edit
                    const resultBase64 = await editImage(prompt, base64Image, imageFile.type);
                    setEditedImage(`data:image/png;base64,${resultBase64}`);
                }
            } else {
                 setError('Please provide the required inputs.');
            }
        } catch (e: any) {
            setError(`An error occurred: ${e.message}`);
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    }, [prompt, isLoading, mode, aspectRatio, imageFile]);
    
    const ModeButton = ({ currentMode, targetMode, children }: { currentMode: ImageMode, targetMode: ImageMode, children?: React.ReactNode }) => (
        <button
            onClick={() => setMode(targetMode)}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${currentMode === targetMode ? 'bg-blue-600 text-white' : 'bg-gray-700 hover:bg-gray-600'}`}
        >
            {children}
        </button>
    );

    return (
        <div className="max-w-4xl mx-auto">
            <div className="flex justify-center gap-2 mb-6 p-1 bg-gray-800 rounded-lg">
                <ModeButton currentMode={mode} targetMode="generate">Generate</ModeButton>
                <ModeButton currentMode={mode} targetMode="analyze">Analyze</ModeButton>
                <ModeButton currentMode={mode} targetMode="edit">Edit</ModeButton>
            </div>
            
            <div className="grid md:grid-cols-2 gap-8">
                {/* Input Column */}
                <div className="space-y-6">
                    {(mode === 'analyze' || mode === 'edit') && (
                         <div>
                            <label className="block text-sm font-medium text-gray-300 mb-2">Upload Image</label>
                            <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-600 border-dashed rounded-md">
                                <div className="space-y-1 text-center">
                                    {imageUrl ? (
                                        <img src={imageUrl} alt="Upload preview" className="mx-auto h-40 rounded-md"/>
                                    ) : (
                                        <svg className="mx-auto h-12 w-12 text-gray-500" stroke="currentColor" fill="none" viewBox="0 0 48 48" aria-hidden="true">
                                            <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                        </svg>
                                    )}
                                    <div className="flex text-sm text-gray-400">
                                        <label htmlFor="file-upload" className="relative cursor-pointer bg-gray-700 rounded-md font-medium text-blue-400 hover:text-blue-300 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-offset-gray-900 focus-within:ring-blue-500 px-2">
                                            <span>Upload a file</span>
                                            <input id="file-upload" name="file-upload" type="file" className="sr-only" onChange={handleFileChange} accept="image/*" />
                                        </label>
                                        <p className="pl-1">or drag and drop</p>
                                    </div>
                                    <p className="text-xs text-gray-500">PNG, JPG, GIF up to 10MB</p>
                                </div>
                            </div>
                        </div>
                    )}

                    <div>
                        <label htmlFor="prompt" className="block text-sm font-medium text-gray-300">Prompt</label>
                        <textarea
                            id="prompt"
                            rows={4}
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            placeholder={
                                mode === 'generate' ? "e.g., A photo of a cat astronaut on Mars" :
                                mode === 'analyze' ? "e.g., What's in this image?" :
                                "e.g., Add a retro filter"
                            }
                            className="mt-1 block w-full bg-gray-700 rounded-md border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                        />
                    </div>

                    {mode === 'generate' && (
                        <div>
                           <label htmlFor="aspect-ratio" className="block text-sm font-medium text-gray-300">Aspect Ratio</label>
                           <select
                                id="aspect-ratio"
                                value={aspectRatio}
                                onChange={e => setAspectRatio(e.target.value as AspectRatio)}
                                className="mt-1 block w-full pl-3 pr-10 py-2 text-base bg-gray-700 border-gray-600 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
                           >
                               <option>1:1</option>
                               <option>16:9</option>
                               <option>9:16</option>
                               <option>4:3</option>
                               <option>3:4</option>
                           </select>
                        </div>
                    )}

                    <button
                        onClick={handleRun}
                        disabled={isLoading || !prompt || (mode !== 'generate' && !imageFile)}
                        className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                    >
                        {isLoading ? <Spinner /> : 'Run'}
                    </button>
                    {error && <p className="text-red-400 text-center">{error}</p>}
                </div>
                {/* Output Column */}
                <div className="bg-gray-800 p-4 rounded-lg flex items-center justify-center min-h-[300px]">
                    {isLoading && <div className="text-center"><Spinner className="w-10 h-10 mx-auto" /><p className="mt-2">Processing...</p></div>}
                    {!isLoading && (
                        <>
                            {mode === 'generate' && generatedImage && <img src={generatedImage} alt="Generated" className="max-h-full max-w-full rounded-md" />}
                            {mode === 'analyze' && analysisResult && <p className="whitespace-pre-wrap">{analysisResult}</p>}
                            {mode === 'edit' && editedImage && <img src={editedImage} alt="Edited" className="max-h-full max-w-full rounded-md" />}
                            {!generatedImage && !analysisResult && !editedImage && <p className="text-gray-500">Output will appear here</p>}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ImageStudio;