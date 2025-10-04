import React, { useState } from 'react';
import { User, MessageSquare, Copy } from 'lucide-react';
import { Personality } from '../types';
import { TransitionLink } from './TransitionRouter';

interface PersonalityCardProps {
  personality: Personality;
  showToast: (message: string) => void;
}

const PersonalityCard: React.FC<PersonalityCardProps> = ({ personality, showToast }) => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);

  const fallbackCopyToClipboard = (text: string) => {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.opacity = '0';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    document.execCommand('copy');
    document.body.removeChild(textArea);
  };

  const handleCopyToClipboard = (e: React.MouseEvent, text: string) => {
    e.stopPropagation();
    e.preventDefault();
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => showToast('✅ Copied to clipboard!'))
        .catch(() => { fallbackCopyToClipboard(text); showToast('✅ Copied to clipboard!'); });
    } else {
      fallbackCopyToClipboard(text);
      showToast('✅ Copied to clipboard!');
    }
  };

  const getCreatorDisplay = (creator: string) => {
    if (creator === 'Anonymous') return creator;
    // Check if it looks like a wallet address
    if (creator && creator.length > 20) {
      return `${creator.slice(0, 6)}...${creator.slice(-4)}`;
    }
    return creator;
  };

  return (
    <TransitionLink
      to={`/agent/${personality.id}`}
      // Pass personality object in state to allow AgentPage to render instantly,
      // improving the transition experience.
      state={{ personality }}
      className="group relative bg-slate-800 border border-slate-700/80 rounded-2xl p-6 hover:bg-slate-700/50 hover:border-blue-500/30 transition-all duration-300 transform hover:scale-[1.02] hover:shadow-lg hover:shadow-blue-500/10 cursor-pointer"
    >
      {/* Personality Image */}
      <div className="flex items-center space-x-4 mb-4">
        <div className="relative">
          {!imageLoaded && !imageError && (
            <div className="w-16 h-16 rounded-xl bg-slate-700 border-2 border-slate-700 group-hover:border-blue-500 transition-all duration-300 animate-pulse flex items-center justify-center">
              </div>
          )}
          {(personality.imageJobStatus === 'pending' || personality.imageJobStatus === 'generating') && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-200/50 rounded-xl z-10">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
            </div>
          )}
          {!imageError && (
            <img
              src={`/api/personality-image/${personality.id}`}
              alt={personality.name}
              onLoad={() => setImageLoaded(true)}
              onError={() => setImageError(true)}
              style={{ viewTransitionName: `personality-image-${personality.id}` }}
              className={`w-16 h-16 rounded-xl object-cover object-top border-2 border-slate-700 group-hover:border-blue-500 transition-all duration-300 ${imageLoaded && !imageError ? 'block' : 'hidden'}`}
            />
          )}
          {imageError && (
            <div className="w-16 h-16 rounded-xl bg-slate-700 border-2 border-slate-700 group-hover:border-blue-500 transition-all duration-300 flex items-center justify-center">
              <User className="w-8 h-8 text-slate-400" />
            </div>
          )}
          <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-blue-400/0 to-sky-500/0 group-hover:from-blue-400/10 group-hover:to-sky-500/10 transition-all duration-300" />
        </div>
        <div className="flex-1">
          <h3 className="font-semibold text-slate-100 group-hover:text-blue-400 transition-colors duration-200 text-lg">
            {personality.name}
          </h3>
          <span className="text-xs text-blue-400 bg-blue-500/10 font-medium px-3 py-1 rounded-lg">
            {personality.category}
          </span>
        </div>
      </div>

      {/* Description */}
      <p className="text-slate-400 text-sm mb-6 line-clamp-2 leading-relaxed">
        {personality.shortDescription}
      </p>

      {/* Creator */}
      <div className="flex items-center justify-between mb-4 text-xs text-slate-400">
        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-1">
            <span>Created by {getCreatorDisplay(personality.creator)}</span>
            {personality.creator && personality.creator.length > 20 && (
              <button onClick={(e) => handleCopyToClipboard(e, personality.creator)} className="p-1 -m-1 hover:bg-slate-600 rounded-md transition-colors z-10 relative" title="Copy creator address">
                <Copy className="w-3 h-3 text-slate-500 hover:text-slate-300" />
              </button>
            )}
          </div>
          <div className="flex items-center space-x-1">
            <MessageSquare className="w-3 h-3" />
            <span>{personality.chatCount || 0} chats</span>
          </div>
        </div>

      </div>

      {/* Hover Glow Effect */}
      <div className="absolute inset-0 rounded-2xl bg-gradient-to-r from-blue-500/0 to-sky-500/0 group-hover:from-blue-500/5 group-hover:to-sky-500/5 transition-all duration-300 pointer-events-none" />
    </TransitionLink>
  );
};

export default PersonalityCard;