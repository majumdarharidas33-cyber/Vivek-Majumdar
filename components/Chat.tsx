
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { generateChatResponse } from '../services/geminiService';
import { ChatMessage, ChatRole, GroundingSource } from '../types';
import Spinner from './common/Spinner';
import { SparkIcon, UserIcon } from './icons';
import useGeolocation from '../hooks/useGeolocation';

const Chat: React.FC = () => {
    const [messages, setMessages] = useState<ChatMessage[]>([
        { role: ChatRole.MODEL, text: "Hello! I'm your Gemini-powered assistant. How can I help you today?" }
    ]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [model, setModel] = useState<'gemini-2.5-flash' | 'gemini-2.5-flash-lite' | 'gemini-2.5-pro'>('gemini-2.5-flash');
    const [useSearch, setUseSearch] = useState(false);
    const [useMaps, setUseMaps] = useState(false);

    const { coordinates, error: geoError } = useGeolocation(useMaps);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(scrollToBottom, [messages]);

    const handleSend = useCallback(async () => {
        if (!input.trim() || isLoading) return;

        const userMessage: ChatMessage = { role: ChatRole.USER, text: input };
        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setIsLoading(true);
        setError(null);

        const history = messages.map(msg => ({
            role: msg.role === ChatRole.USER ? 'user' : 'model',
            parts: [{ text: msg.text }]
        })).slice(1); // Exclude initial greeting

        try {
            const response = await generateChatResponse(input, history, model, useSearch, useMaps, coordinates);
            const modelMessage: ChatMessage = { 
                role: ChatRole.MODEL, 
                text: response.text,
                sources: response.candidates?.[0]?.groundingMetadata?.groundingChunks?.map((chunk: any) => ({
                    uri: chunk.web?.uri || chunk.maps?.uri,
                    title: chunk.web?.title || chunk.maps?.title,
                })).filter(source => source.uri) as GroundingSource[]
            };
            setMessages(prev => [...prev, modelMessage]);
        } catch (e: any) {
            setError('Failed to get response. Please try again.');
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    }, [input, isLoading, messages, model, useSearch, useMaps, coordinates]);
    
    return (
        <div className="flex flex-col h-full max-w-4xl mx-auto">
            <div className="flex-1 overflow-y-auto space-y-6 pr-4">
                {messages.map((msg, index) => (
                    <div key={index} className={`flex items-start gap-4 ${msg.role === ChatRole.USER ? 'justify-end' : ''}`}>
                         {msg.role === ChatRole.MODEL && <div className="p-2 bg-blue-500 rounded-full"><SparkIcon className="w-6 h-6 text-white"/></div>}
                        <div className={`max-w-xl p-4 rounded-2xl ${msg.role === ChatRole.MODEL ? 'bg-gray-800' : 'bg-blue-600'}`}>
                           <p className="whitespace-pre-wrap">{msg.text}</p>
                           {msg.sources && msg.sources.length > 0 && (
                                <div className="mt-4 pt-3 border-t border-gray-600">
                                    <h4 className="text-xs font-semibold text-gray-400 mb-2">Sources:</h4>
                                    <div className="flex flex-wrap gap-2">
                                        {msg.sources.map((source, i) => (
                                            <a key={i} href={source.uri} target="_blank" rel="noopener noreferrer" className="text-xs bg-gray-700 hover:bg-gray-600 text-blue-300 px-2 py-1 rounded-md transition-colors">
                                                {source.title || new URL(source.uri).hostname}
                                            </a>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                        {msg.role === ChatRole.USER && <div className="p-2 bg-gray-700 rounded-full"><UserIcon className="w-6 h-6 text-white"/></div>}
                    </div>
                ))}
                {isLoading && (
                    <div className="flex items-start gap-4">
                         <div className="p-2 bg-blue-500 rounded-full"><SparkIcon className="w-6 h-6 text-white"/></div>
                         <div className="max-w-xl p-4 rounded-2xl bg-gray-800 flex items-center">
                            <Spinner className="w-5 h-5 mr-3"/> Thinking...
                         </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {error && <p className="text-red-400 text-center my-2">{error}</p>}
            {geoError && useMaps && <p className="text-yellow-400 text-center my-2 text-sm">Could not get location. Maps results may be less accurate.</p>}

            <div className="mt-6 p-4 bg-gray-800 rounded-lg shadow-lg">
                <div className="flex flex-col md:flex-row gap-4">
                    <textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && (handleSend(), e.preventDefault())}
                        placeholder="Ask Gemini anything..."
                        className="flex-1 p-3 bg-gray-700 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none"
                        rows={2}
                        disabled={isLoading}
                    />
                    <button onClick={handleSend} disabled={isLoading || !input.trim()} className="px-6 py-2 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors flex items-center justify-center">
                        {isLoading ? <Spinner /> : 'Send'}
                    </button>
                </div>
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-4">
                    <div className="flex items-center gap-2">
                        <label htmlFor="model-select" className="text-sm font-medium text-gray-300">Model:</label>
                        <select id="model-select" value={model} onChange={e => setModel(e.target.value as any)} className="bg-gray-700 text-white text-sm rounded-md p-1 border-transparent focus:border-blue-500 focus:ring-blue-500">
                            <option value="gemini-2.5-flash">Flash</option>
                            <option value="gemini-2.5-flash-lite">Flash Lite (Fast)</option>
                            <option value="gemini-2.5-pro">Pro (Complex)</option>
                        </select>
                    </div>
                    <div className="flex items-center gap-2">
                        <input type="checkbox" id="search-check" checked={useSearch} onChange={e => setUseSearch(e.target.checked)} className="w-4 h-4 text-blue-600 bg-gray-700 border-gray-600 rounded focus:ring-blue-500" />
                        <label htmlFor="search-check" className="text-sm font-medium text-gray-300">Google Search</label>
                    </div>
                    <div className="flex items-center gap-2">
                        <input type="checkbox" id="maps-check" checked={useMaps} onChange={e => setUseMaps(e.target.checked)} className="w-4 h-4 text-blue-600 bg-gray-700 border-gray-600 rounded focus:ring-blue-500" />
                        <label htmlFor="maps-check" className="text-sm font-medium text-gray-300">Google Maps</label>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Chat;
