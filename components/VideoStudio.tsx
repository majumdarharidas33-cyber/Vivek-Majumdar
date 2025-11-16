
import React, { useState, useCallback } from 'react';
import { generateVideoFromPrompt, generateVideoFromImage, analyzeVideo } from '../services/geminiService';
import { fileToBase64 } from '../utils/fileUtils';
import { VideoAspectRatio } from '../types';
import Spinner from './common/Spinner';
import ApiKeySelector from './common/ApiKeySelector';

type VideoMode = 'generatePrompt' | 'generateImage' | 'analyze';

const VideoStudio: React.FC = () => {
    const [mode, setMode] = useState<VideoMode>('generatePrompt');
    const [prompt, setPrompt] = useState('');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imageUrl, setImageUrl] = useState<string | null>(null);
    const [videoFile, setVideoFile] = useState<File | null>(null);
    const [videoUrl, setVideoUrl] = useState<string | null>(null);
    const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
    const [analysisResult, setAnalysisResult] = useState<string | null>(null);
    const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>('16:9');
    const [isLoading, setIsLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isKeyReady, setIsKeyReady] = useState(false);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, type: 'image' | 'video') => {
        const file = e.target.files?.[0];
        if (file) {
            if (type === 'image') {
                setImageFile(file);
                setImageUrl(URL.createObjectURL(file));
            } else {
                setVideoFile(file);
                setVideoUrl(URL.createObjectURL(file));
                setAnalysisResult(null);
            }
        }
    };

    const handleRun = useCallback(async () => {
        if (isLoading) return;

        setIsLoading(true);
        setError(null);
        setGeneratedVideoUrl(null);
        setAnalysisResult(null);
        setLoadingMessage('Initializing generation...');

        try {
            if (mode === 'generatePrompt') {
                if (!prompt) {
                    setError('Prompt is required for video generation.');
                    setIsLoading(false);
                    return;
                }
                setLoadingMessage('Generating video from prompt... This can take a few minutes.');
                const url = await generateVideoFromPrompt(prompt, aspectRatio);
                setGeneratedVideoUrl(url);
            } else if (mode === 'generateImage' && imageFile) {
                setLoadingMessage('Animating image... This can take a few minutes.');
                const base64Image = await fileToBase64(imageFile);
                const url = await generateVideoFromImage(prompt, base64Image, imageFile.type, aspectRatio);
                setGeneratedVideoUrl(url);
            } else if (mode === 'analyze' && videoFile) {
                setLoadingMessage('Analyzing video...');
                const base64Video = await fileToBase64(videoFile);
                const result = await analyzeVideo(prompt, base64Video, videoFile.type);
                setAnalysisResult(result);
            } else {
                setError('Please provide the required inputs.');
            }
        } catch (e: any) {
            const errorMessage = e.message || 'An unknown error occurred.';
            setError(`Generation failed: ${errorMessage}`);
            if (errorMessage.includes("Requested entity was not found")) {
                setError("API key not found or invalid. Please re-select your key.");
                setIsKeyReady(false);
            }
            console.error(e);
        } finally {
            setIsLoading(false);
            setLoadingMessage('');
        }
    }, [prompt, isLoading, mode, aspectRatio, imageFile, videoFile]);
    
    const ModeButton = ({ currentMode, targetMode, children }: { currentMode: VideoMode, targetMode: VideoMode, children?: React.ReactNode }) => (
        <button
            onClick={() => setMode(targetMode)}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${currentMode === targetMode ? 'bg-blue-600 text-white' : 'bg-gray-700 hover:bg-gray-600'}`}
        >
            {children}
        </button>
    );

    const renderContent = () => (
        <div className="grid md:grid-cols-2 gap-8">
            <div className="space-y-6">
                {(mode === 'generateImage') && (
                    <FileInput label="Upload Image" onFileChange={(e) => handleFileChange(e, 'image')} accept="image/*" previewUrl={imageUrl} type="image"/>
                )}
                {(mode === 'analyze') && (
                    <FileInput label="Upload Video" onFileChange={(e) => handleFileChange(e, 'video')} accept="video/*" previewUrl={videoUrl} type="video" />
                )}

                <div>
                    <label htmlFor="prompt" className="block text-sm font-medium text-gray-300">Prompt</label>
                    <textarea
                        id="prompt" rows={4} value={prompt} onChange={(e) => setPrompt(e.target.value)}
                        placeholder={
                            mode === 'generatePrompt' ? "e.g., A cinematic shot of a futuristic city" :
                            mode === 'generateImage' ? "e.g., Animate this image with a gentle breeze (optional)" :
                            "e.g., Describe the main events in this video."
                        }
                        className="mt-1 block w-full bg-gray-700 rounded-md border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm"
                    />
                </div>

                {(mode === 'generatePrompt' || mode === 'generateImage') && (
                    <div>
                        <label htmlFor="aspect-ratio" className="block text-sm font-medium text-gray-300">Aspect Ratio</label>
                        <select id="aspect-ratio" value={aspectRatio} onChange={e => setAspectRatio(e.target.value as VideoAspectRatio)} className="mt-1 block w-full pl-3 pr-10 py-2 text-base bg-gray-700 border-gray-600 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md">
                            <option value="16:9">16:9 (Landscape)</option>
                            <option value="9:16">9:16 (Portrait)</option>
                        </select>
                    </div>
                )}
                
                <button
                    onClick={handleRun}
                    disabled={isLoading}
                    className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                >
                    {isLoading ? <Spinner /> : 'Run'}
                </button>
                {error && <p className="text-red-400 text-center">{error}</p>}
            </div>

            <div className="bg-gray-800 p-4 rounded-lg flex items-center justify-center min-h-[300px]">
                {isLoading && <div className="text-center"><Spinner className="w-10 h-10 mx-auto" /><p className="mt-2">{loadingMessage}</p></div>}
                {!isLoading && (
                    <>
                        {(mode === 'generatePrompt' || mode === 'generateImage') && generatedVideoUrl && <video src={generatedVideoUrl} controls autoPlay loop className="max-h-full max-w-full rounded-md" />}
                        {mode === 'analyze' && analysisResult && <p className="whitespace-pre-wrap">{analysisResult}</p>}
                        {!generatedVideoUrl && !analysisResult && <p className="text-gray-500">Output will appear here</p>}
                    </>
                )}
            </div>
        </div>
    );

    return (
        <div className="max-w-4xl mx-auto">
            <div className="flex justify-center gap-2 mb-6 p-1 bg-gray-800 rounded-lg">
                <ModeButton currentMode={mode} targetMode="generatePrompt">Generate from Prompt</ModeButton>
                <ModeButton currentMode={mode} targetMode="generateImage">Animate Image</ModeButton>
                <ModeButton currentMode={mode} targetMode="analyze">Analyze Video</ModeButton>
            </div>
            
             {(mode === 'generatePrompt' || mode === 'generateImage') ? (
                <ApiKeySelector onKeySelected={() => setIsKeyReady(true)}>
                    {isKeyReady ? renderContent() : null}
                </ApiKeySelector>
            ) : (
                renderContent()
            )}
        </div>
    );
};

const FileInput = ({ label, onFileChange, accept, previewUrl, type }: { label: string, onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void, accept: string, previewUrl: string | null, type: 'image' | 'video' }) => (
    <div>
        <label className="block text-sm font-medium text-gray-300 mb-2">{label}</label>
        <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-600 border-dashed rounded-md">
            <div className="space-y-1 text-center">
                {previewUrl ? (
                    type === 'image' ? 
                    <img src={previewUrl} alt="Preview" className="mx-auto h-24 rounded-md"/> :
                    <video src={previewUrl} controls className="mx-auto h-24 rounded-md"/>
                ) : (
                    <svg className="mx-auto h-12 w-12 text-gray-500" stroke="currentColor" fill="none" viewBox="0 0 48 48" aria-hidden="true">
                        <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                )}
                <div className="flex text-sm text-gray-400">
                    <label htmlFor="file-upload-video" className="relative cursor-pointer bg-gray-700 rounded-md font-medium text-blue-400 hover:text-blue-300 px-2">
                        <span>Upload a file</span>
                        <input id="file-upload-video" name="file-upload-video" type="file" className="sr-only" onChange={onFileChange} accept={accept} />
                    </label>
                </div>
            </div>
        </div>
    </div>
);

export default VideoStudio;