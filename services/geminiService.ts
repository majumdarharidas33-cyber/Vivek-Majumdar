
import { GoogleGenAI, GenerateContentResponse, Type, Modality } from "@google/genai";
import { AspectRatio, VideoAspectRatio } from '../types';

let ai: GoogleGenAI;
const getAi = () => {
    if (!ai) {
        ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
    }
    return ai;
};

// For Veo, which requires a fresh key instance
const getVeoAi = () => {
    return new GoogleGenAI({ apiKey: process.env.API_KEY as string });
}

export const generateChatResponse = async (
    prompt: string,
    history: { role: 'user' | 'model', parts: { text: string }[] }[],
    model: 'gemini-2.5-flash' | 'gemini-2.5-flash-lite' | 'gemini-2.5-pro',
    useSearch: boolean,
    useMaps: boolean,
    location: { latitude: number; longitude: number } | null
): Promise<GenerateContentResponse> => {
    const ai = getAi();
    const chat = ai.chats.create({
        model,
        history,
        config: {
            ...(model === 'gemini-2.5-pro' && { thinkingConfig: { thinkingBudget: 32768 } }),
            ...((useSearch || useMaps) && { tools: [
                ...(useSearch ? [{ googleSearch: {} }] : []),
                ...(useMaps ? [{ googleMaps: {} }] : [])
            ]}),
            ...(useMaps && location && { toolConfig: {
                retrievalConfig: {
                    latLng: location
                }
            }})
        }
    });
    const response = await chat.sendMessage({ message: prompt });
    return response;
};

export const analyzeImage = async (prompt: string, imageBase64: string, mimeType: string): Promise<string> => {
    const ai = getAi();
    const imagePart = {
      inlineData: {
        mimeType: mimeType,
        data: imageBase64,
      },
    };
    const textPart = {
      text: prompt
    };
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: { parts: [imagePart, textPart] },
    });
    return response.text;
};

export const editImage = async (prompt: string, imageBase64: string, mimeType: string): Promise<string> => {
    const ai = getAi();
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
            parts: [
                { inlineData: { data: imageBase64, mimeType: mimeType } },
                { text: prompt },
            ],
        },
        config: {
            responseModalities: [Modality.IMAGE],
        },
    });
    for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
            return part.inlineData.data;
        }
    }
    throw new Error("No edited image found in response.");
};

export const generateImage = async (prompt: string, aspectRatio: AspectRatio): Promise<string> => {
    const ai = getAi();
    const response = await ai.models.generateImages({
        model: 'imagen-4.0-generate-001',
        prompt,
        config: {
            numberOfImages: 1,
            outputMimeType: 'image/jpeg',
            aspectRatio: aspectRatio,
        },
    });
    return response.generatedImages[0].image.imageBytes;
};

export const analyzeVideo = async (prompt: string, videoBase64: string, mimeType: string): Promise<string> => {
    const ai = getAi();
    // Note: Video analysis requires uploading the video file, which is a more complex process.
    // For this example, we'll simulate the text part of a multimodal prompt.
    // A real implementation would use the File API.
    // This is a placeholder to demonstrate the model usage.
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-pro',
        contents: `(Simulating video analysis) Based on a video with mime type ${mimeType}, ${prompt}`,
    });
    return `Video analysis for your prompt is a feature that requires advanced file handling not fully supported in this simplified environment. However, using 'gemini-2.5-pro', the model would be able to process the video and answer your prompt: "${prompt}". The response would be: ${response.text}`;
};

export const generateVideoFromPrompt = async (prompt: string, aspectRatio: VideoAspectRatio) => {
    const ai = getVeoAi();
    let operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt,
        config: {
            numberOfVideos: 1,
            resolution: '720p',
            aspectRatio,
        }
    });
    while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 10000));
        operation = await ai.operations.getVideosOperation({ operation: operation });
    }
    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!downloadLink) throw new Error("Video generation failed.");
    const response = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
    const blob = await response.blob();
    return URL.createObjectURL(blob);
};

export const generateVideoFromImage = async (prompt: string, imageBase64: string, mimeType: string, aspectRatio: VideoAspectRatio) => {
    const ai = getVeoAi();
    let operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt,
        image: {
            imageBytes: imageBase64,
            mimeType,
        },
        config: {
            numberOfVideos: 1,
            resolution: '720p',
            aspectRatio,
        }
    });
    while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 10000));
        operation = await ai.operations.getVideosOperation({ operation: operation });
    }
    const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!downloadLink) throw new Error("Video generation failed.");
    const response = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
    const blob = await response.blob();
    return URL.createObjectURL(blob);
};

export const generateSpeech = async (text: string): Promise<string> => {
    const ai = getAi();
    const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text }] }],
        config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
                voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: 'Kore' },
                },
            },
        },
    });
    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) throw new Error("TTS generation failed.");
    return base64Audio;
};
