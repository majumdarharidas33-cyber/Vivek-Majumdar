
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Blob as GenaiBlob } from "@google/genai";
import { generateSpeech } from '../services/geminiService';
import Spinner from './common/Spinner';

// Base64 encoding/decoding helpers
const encode = (bytes: Uint8Array) => {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
};

const decode = (base64: string) => {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
};

async function decodeAudioData(
    data: Uint8Array,
    ctx: AudioContext,
    sampleRate: number,
    numChannels: number,
): Promise<AudioBuffer> {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
    for (let channel = 0; channel < numChannels; channel++) {
        const channelData = buffer.getChannelData(channel);
        for (let i = 0; i < frameCount; i++) {
            channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
        }
    }
    return buffer;
}


const AudioStudio: React.FC = () => {
    const [isLive, setIsLive] = useState(false);
    const [isConnecting, setIsConnecting] = useState(false);
    const [transcription, setTranscription] = useState<{ user: string, model: string }[]>([]);
    const [currentTurn, setCurrentTurn] = useState({ user: '', model: '' });

    const sessionPromiseRef = useRef<Promise<any> | null>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);

    const [ttsText, setTtsText] = useState('');
    const [isTtsLoading, setIsTtsLoading] = useState(false);
    const [ttsError, setTtsError] = useState('');

    const connectLive = useCallback(async () => {
        if (isLive || isConnecting) return;
        setIsConnecting(true);
        setTranscription([]);
        setCurrentTurn({ user: '', model: '' });

        try {
            const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
            
            let outputAudioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
            let nextStartTime = 0;
            const sources = new Set<AudioBufferSourceNode>();

            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaStreamRef.current = stream;

            const inputAudioContext = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
            audioContextRef.current = inputAudioContext;
            
            sessionPromiseRef.current = ai.live.connect({
                model: 'gemini-2.5-flash-native-audio-preview-09-2025',
                callbacks: {
                    onopen: () => {
                        setIsConnecting(false);
                        setIsLive(true);
                        const source = inputAudioContext.createMediaStreamSource(stream);
                        const scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
                        scriptProcessorRef.current = scriptProcessor;
                        
                        scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
                            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
                            const l = inputData.length;
                            const int16 = new Int16Array(l);
                            for (let i = 0; i < l; i++) int16[i] = inputData[i] * 32768;
                            const pcmBlob: GenaiBlob = {
                                data: encode(new Uint8Array(int16.buffer)),
                                mimeType: 'audio/pcm;rate=16000',
                            };
                            
                            if (sessionPromiseRef.current) {
                                sessionPromiseRef.current.then((session) => {
                                    session.sendRealtimeInput({ media: pcmBlob });
                                });
                            }
                        };
                        source.connect(scriptProcessor);
                        scriptProcessor.connect(inputAudioContext.destination);
                    },
                    onmessage: async (message: LiveServerMessage) => {
                        // Handle transcription
                        if (message.serverContent?.inputTranscription) {
                            setCurrentTurn(prev => ({...prev, user: prev.user + message.serverContent.inputTranscription.text}));
                        }
                        if (message.serverContent?.outputTranscription) {
                            setCurrentTurn(prev => ({...prev, model: prev.model + message.serverContent.outputTranscription.text}));
                        }
                        if (message.serverContent?.turnComplete) {
                            setTranscription(prev => [...prev, currentTurn]);
                            setCurrentTurn({ user: '', model: '' });
                        }

                        // Handle audio playback
                        const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData.data;
                        if (base64Audio) {
                            nextStartTime = Math.max(nextStartTime, outputAudioContext.currentTime);
                            const audioBuffer = await decodeAudioData(decode(base64Audio), outputAudioContext, 24000, 1);
                            const source = outputAudioContext.createBufferSource();
                            source.buffer = audioBuffer;
                            source.connect(outputAudioContext.destination);
                            source.addEventListener('ended', () => sources.delete(source));
                            source.start(nextStartTime);
                            nextStartTime += audioBuffer.duration;
                            sources.add(source);
                        }
                    },
                    onerror: (e: ErrorEvent) => {
                        console.error('Live connection error:', e);
                        disconnectLive();
                    },
                    onclose: () => {
                        disconnectLive();
                    },
                },
                config: {
                    responseModalities: [Modality.AUDIO],
                    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } } },
                    inputAudioTranscription: {},
                    outputAudioTranscription: {}
                },
            });

        } catch (error) {
            console.error('Failed to start live session:', error);
            setIsConnecting(false);
        }
    }, [isLive, isConnecting]);

    const disconnectLive = useCallback(() => {
        setIsLive(false);
        setIsConnecting(false);
        if (sessionPromiseRef.current) {
            sessionPromiseRef.current.then(session => session.close());
            sessionPromiseRef.current = null;
        }
        if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach(track => track.stop());
            mediaStreamRef.current = null;
        }
        if(scriptProcessorRef.current) {
            scriptProcessorRef.current.disconnect();
            scriptProcessorRef.current = null;
        }
        if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
            audioContextRef.current.close();
            audioContextRef.current = null;
        }
    }, []);

    useEffect(() => {
        return () => {
            disconnectLive();
        };
    }, [disconnectLive]);

    const handleTts = async () => {
        if(!ttsText || isTtsLoading) return;
        setIsTtsLoading(true);
        setTtsError('');
        try {
            const base64Audio = await generateSpeech(ttsText);
            const audioData = decode(base64Audio);
            const audioContext = new (window.AudioContext || window.webkitAudioContext)({sampleRate: 24000});
            const buffer = await decodeAudioData(audioData, audioContext, 24000, 1);
            const source = audioContext.createBufferSource();
            source.buffer = buffer;
            source.connect(audioContext.destination);
            source.start();
        } catch(e: any) {
            setTtsError(`TTS failed: ${e.message}`);
        } finally {
            setIsTtsLoading(false);
        }
    }

    return (
        <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-8">
            {/* Live Conversation */}
            <div className="bg-gray-800 p-6 rounded-lg">
                <h2 className="text-xl font-bold mb-4">Conversational AI</h2>
                <button
                    onClick={isLive ? disconnectLive : connectLive}
                    disabled={isConnecting}
                    className={`w-full py-3 px-4 rounded-lg font-semibold text-white transition-colors flex items-center justify-center ${isLive ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'} ${isConnecting ? 'bg-gray-600 cursor-not-allowed' : ''}`}
                >
                    {isConnecting && <Spinner className="mr-2"/>}
                    {isConnecting ? 'Connecting...' : (isLive ? 'Stop Conversation' : 'Start Conversation')}
                </button>
                <div className="mt-4 h-64 overflow-y-auto bg-gray-900 p-4 rounded-md space-y-4">
                    {transcription.map((turn, index) => (
                        <div key={index}>
                            <p><strong className="text-blue-400">You:</strong> {turn.user}</p>
                            <p><strong className="text-green-400">Gemini:</strong> {turn.model}</p>
                        </div>
                    ))}
                     {(currentTurn.user || currentTurn.model) && (
                        <div>
                            {currentTurn.user && <p><strong className="text-blue-400">You:</strong> <span className="text-gray-400 italic">{currentTurn.user}</span></p>}
                            {currentTurn.model && <p><strong className="text-green-400">Gemini:</strong> <span className="text-gray-400 italic">{currentTurn.model}</span></p>}
                        </div>
                    )}
                    {!isLive && transcription.length === 0 && <p className="text-gray-500">Conversation transcript will appear here.</p>}
                </div>
            </div>

            {/* Text to Speech */}
            <div className="bg-gray-800 p-6 rounded-lg">
                <h2 className="text-xl font-bold mb-4">Text-to-Speech</h2>
                <textarea
                    rows={4}
                    value={ttsText}
                    onChange={(e) => setTtsText(e.target.value)}
                    placeholder="Enter text to generate speech..."
                    className="w-full p-2 bg-gray-700 rounded-md focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
                <button
                    onClick={handleTts}
                    disabled={isTtsLoading || !ttsText}
                    className="w-full mt-4 py-3 px-4 rounded-lg font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 flex items-center justify-center transition-colors"
                >
                    {isTtsLoading ? <Spinner className="mr-2"/> : 'Generate & Play Speech'}
                </button>
                {ttsError && <p className="text-red-400 mt-2">{ttsError}</p>}
            </div>
        </div>
    );
};

export default AudioStudio;
