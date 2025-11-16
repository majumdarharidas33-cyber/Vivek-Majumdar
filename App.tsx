
import React, { useState } from 'react';
import Chat from './components/Chat';
import ImageStudio from './components/ImageStudio';
import VideoStudio from './components/VideoStudio';
import AudioStudio from './components/AudioStudio';
import { ChatIcon, ImageStudioIcon, VideoStudioIcon, AudioStudioIcon, SparkIcon } from './components/icons';
import { Tab } from './types';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>(Tab.CHAT);

  const renderTabContent = () => {
    switch (activeTab) {
      case Tab.CHAT:
        return <Chat />;
      case Tab.IMAGE:
        return <ImageStudio />;
      case Tab.VIDEO:
        return <VideoStudio />;
      case Tab.AUDIO:
        return <AudioStudio />;
      default:
        return <Chat />;
    }
  };

  const NavButton = ({ tab, label, icon }: { tab: Tab, label: string, icon: React.ReactNode }) => (
    <button
      onClick={() => setActiveTab(tab)}
      className={`flex-1 flex flex-col sm:flex-row items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-all duration-200 ease-in-out border-b-2 sm:border-b-0 sm:border-t-2
        ${activeTab === tab ? 'text-blue-400 border-blue-400 bg-gray-800' : 'text-gray-400 border-transparent hover:bg-gray-700/50 hover:text-blue-300'}`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );

  return (
    <div className="flex flex-col h-screen font-sans bg-gray-900 text-gray-100">
      <header className="flex items-center justify-center p-4 bg-gray-900/80 backdrop-blur-sm border-b border-gray-700 shadow-lg">
        <SparkIcon className="w-8 h-8 text-blue-400 mr-3" />
        <h1 className="text-2xl font-bold tracking-wider text-white">Gemini AI Studio</h1>
      </header>
      
      <main className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {renderTabContent()}
        </div>
      </main>

      <nav className="flex bg-gray-800/90 backdrop-blur-sm border-t border-gray-700 shadow-inner">
        <NavButton tab={Tab.CHAT} label="Chat" icon={<ChatIcon />} />
        <NavButton tab={Tab.IMAGE} label="Image Studio" icon={<ImageStudioIcon />} />
        <NavButton tab={Tab.VIDEO} label="Video Studio" icon={<VideoStudioIcon />} />
        <NavButton tab={Tab.AUDIO} label="Audio Studio" icon={<AudioStudioIcon />} />
      </nav>
    </div>
  );
};

export default App;