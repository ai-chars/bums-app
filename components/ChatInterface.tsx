import React, { useState, useRef, useEffect } from 'react';
import { Personality, Chat } from '../types';
import { useChat } from '../hooks/useChat';
import ChatMessage from './ChatMessage';
import { MeasureFunction } from '../types';
import { Send, ArrowLeft, AlertCircle, Share2, Link as LinkIcon } from 'lucide-react';
import { TransitionLink, useTransitionRouter } from './TransitionRouter';

interface ChatInterfaceProps {
  chatId: string;
  personalities: Personality[];
  sessionToken: string;
  updateChats: (updater: (chats: Chat[]) => Chat[]) => void;
  measure: MeasureFunction;
  showToast: (message: string) => void;
}

const ChatInterface: React.FC<ChatInterfaceProps> = ({ chatId, sessionToken, updateChats, measure, showToast }) => {
  const { navigate, state: routeState } = useTransitionRouter();

  // Use personality from route state on initial load to prevent flicker
  const [initialPersonality] = useState<Personality | null>(routeState?.personality || null);
  const [initialIsNew] = useState<boolean>(routeState?.isNew || false);
  const [initialChatData] = useState(routeState?.chatData || null);
  const [skipInitialLoad] = useState<boolean>(routeState?.skipInitialLoad || false);
  const [hasInitialized, setHasInitialized] = useState(false);

  const [inputValue, setInputValue] = useState('');
  const [isNearBottom, setIsNearBottom] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const chatHookData = useChat({
    chatId,
    sessionToken,
    onChatUpdate: (chatId, lastMessage) => {
      updateChats(chats => chats.map(chat =>
        chat.id === chatId
          ? { ...chat, lastMessage, timestamp: new Date() }
          : chat
      ));
    },
    measure,
    initialIsNew,
    initialChatData,
    showToast,
    skipInitialLoad
  });

  const {
    messages,
    personality,
    isLoading,
    isStreaming,
    error,
    loadingMessage,
    sendMessage
  } = chatHookData;

  // Mark as initialized once we have data
  useEffect(() => {
    if ((personality || initialPersonality)) {
      setHasInitialized(true);
    }
  }, [personality, initialPersonality]);

  const currentPersonality = personality || initialPersonality;
  const showLoading = !hasInitialized && isLoading && messages.length === 0 && !initialPersonality;


  const scrollToBottom = () => {
    if (isNearBottom && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleScroll = () => {
    if (!messagesContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
    setIsNearBottom(scrollHeight - scrollTop - clientHeight < 100);
  };

  useEffect(() => {
    if (isNearBottom) {
      scrollToBottom();
    }
  }, [messages, isNearBottom]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();


    if (!inputValue.trim() || isStreaming || !personality) {
      return;
    }

    const messageContent = inputValue.trim();
    setInputValue('');
    await sendMessage(messageContent);
  };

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

  const handleShare = () => {
    const shareUrl = window.location.href;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareUrl)
        .then(() => showToast('🔗 Link copied to clipboard!'))
        .catch(() => { fallbackCopyToClipboard(shareUrl); showToast('🔗 Link copied to clipboard!'); });
    } else {
      fallbackCopyToClipboard(shareUrl);
      showToast('🔗 Link copied to clipboard!');
    }
  };

  // Show "not found" screen only after loading is finished and personality is still not found.
  if (!currentPersonality) {
    // If loading, show a blank screen for a smooth transition instead of a "Not Found" flash.
    if (isLoading) {
      return <div className="flex-1 bg-slate-900 h-full" />;
    }

    return (
      <div className="flex-1 bg-slate-900 flex items-center justify-center h-full">
        <div className="text-center">
          <div className="text-slate-100 text-xl mb-4">Personality not found</div>
          <p className="text-slate-400 mb-6">This conversation is no longer available</p>
          <TransitionLink to="/" className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-colors">
            Back to Main Page
          </TransitionLink>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 bg-slate-900 flex items-center justify-center h-full">
        <div className="text-center">
          <AlertCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
          <div className="text-red-400 text-xl mb-4">Error Loading Chat</div>
          <div className="text-slate-400 mb-6">{error}</div>
          {error && (error.includes('expired') || error.includes('required') || error.includes('401')) && (
            <button
              onClick={() => {
                navigate('/');
                window.location.reload();
              }}
              className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-colors mb-4"
            >
              Re-login
            </button>
          )}
          <TransitionLink to="/" className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-colors">
            Back to Main Page
          </TransitionLink>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-slate-900 h-full">
      <ChatHeader personality={currentPersonality} onBack={() => navigate('/')} onShare={handleShare} />

      {/* Chat Messages - use 'currentPersonality' to avoid flicker */}
      <div
        ref={messagesContainerRef}
        className={`flex-1 overflow-y-auto px-8 py-8 bg-slate-800/50 transition-opacity duration-300 ${!hasInitialized ? 'opacity-0' : 'opacity-100'}`}
        onScroll={handleScroll}
      >
        <div className="max-w-4xl mx-auto space-y-6">
          {showLoading && !skipInitialLoad ? (
            <div className="flex items-center justify-center h-full pt-16">
              <div className="text-center">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mx-auto mb-4"></div>
                <div className="text-slate-300 text-lg">{loadingMessage || 'Loading conversation...'}</div>
              </div>
            </div>
          ) : messages.length > 0 ? (
            messages.map((message, index) => (
              <ChatMessage key={message.id || index} message={message} personality={currentPersonality!} />
            ))
          ) : (
            <div className="h-full" />
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      <ChatInput
        inputValue={inputValue}
        setInputValue={setInputValue}
        onSubmit={handleSubmit}
        isStreaming={isStreaming}
        personality={currentPersonality}
        isAnonymous={!sessionToken}
        showToast={showToast}
      />
    </div>
  );
};

const ChatHeader = ({ personality, onBack, onShare }: { personality: Personality; onBack: () => void; onShare: () => void }) => (
  <div className="bg-slate-900/80 backdrop-blur-lg border-b border-slate-800 px-6 py-4 flex-shrink-0">
    <div className="flex items-center justify-between">
      <div className="flex items-center space-x-4">
        <button
          onClick={onBack}
          className="p-2 hover:bg-slate-700/70 rounded-lg transition-colors duration-200"
        >
          <ArrowLeft className="w-5 h-5 text-slate-400 hover:text-slate-100 transition-colors" />
        </button>
        <div className="flex items-center space-x-4">
          <TransitionLink to={`/agent/${personality.id}`} state={{ personality }}>
            <img
              src={`/api/personality-image/${personality.id}`}
              alt={personality.name}
              className="w-12 h-12 rounded-xl object-cover object-top border-2 border-blue-500 cursor-pointer hover:opacity-80 transition-opacity"
              style={{ viewTransitionName: `personality-image-${personality.id}` }}
            />
          </TransitionLink>
          <div>
            <h2 className="font-semibold text-slate-100 text-lg">{personality.name}</h2>
            <p className="text-sm text-slate-400">{personality.category}</p>
          </div>
        </div>
      </div>
      <button
        onClick={onShare}
        className="flex items-center space-x-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-300 hover:text-slate-100 transition-colors duration-200"
      >
        <Share2 className="w-4 h-4" />
        <span className="text-sm">Share</span>
      </button>
    </div>
  </div>
);

const ChatInput = ({
  inputValue,
  setInputValue,
  onSubmit,
  isStreaming,
  personality,
  showToast,
  isAnonymous,
}: { inputValue: string; setInputValue: (value: string) => void; onSubmit: (e: React.FormEvent) => void; isStreaming: boolean; personality: Personality | null; isAnonymous: boolean; showToast: (msg: string) => void; }) => {
  const handleFormSubmit = (e: React.FormEvent) => {
    if (isAnonymous) {
      e.preventDefault();
      showToast("❗ Connect your wallet to send messages");
      return;
    }
    onSubmit(e);
  };

  return (
    <div className="border-t border-slate-800 bg-slate-900/50 backdrop-blur-lg px-6 py-4 flex-shrink-0">
      <form onSubmit={handleFormSubmit} className="max-w-4xl mx-auto">
        <div className="relative">
          <textarea
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={isAnonymous ? "Connect wallet to send messages" : `Message ${personality?.name || ''}...`}
            rows={1}
            className={`w-full pl-4 pr-16 py-3 bg-slate-800 border border-slate-700 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all duration-200 resize-none min-h-[52px] max-h-32 leading-tight ${isStreaming ? 'opacity-50' : ''} ${isAnonymous ? 'cursor-not-allowed' : ''}`}
            disabled={isStreaming}
            readOnly={isAnonymous}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (!inputValue.trim() || isStreaming || isAnonymous) {
                  return;
                }
                handleFormSubmit(e);
              }
            }}
          />
          <button
            type="submit"
            disabled={!inputValue.trim() || isStreaming || isAnonymous}
            className={`absolute right-2.5 bottom-2.5 h-10 w-10 flex items-center justify-center bg-blue-600 hover:bg-blue-700 text-white disabled:bg-slate-600 disabled:cursor-not-allowed rounded-lg transition-all duration-200 transform hover:scale-105 disabled:scale-100 ${isAnonymous ? 'cursor-not-allowed' : ''}`}
            aria-label="Send message"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </form>
    </div>
  );
};


export default ChatInterface;