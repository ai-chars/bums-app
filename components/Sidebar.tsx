import React, { useCallback, useMemo } from 'react';
import { useLocation } from 'wouter';
import { MessageSquare, Wallet, User, LogOut, ChevronDown, Copy } from 'lucide-react';
import { asset } from '@ments/web';
import { Chat, Personality } from '../types';
import { MeasureFunction } from '../types';
import { TransitionLink } from './TransitionRouter';

interface SidebarProps {
  chats: Chat[];
  personalities: Personality[];
  walletAddress: string;
  onSignOut: () => void;
  isAnonymous: boolean;
  handleWalletConnect: () => Promise<void>;
  showToast: (message: string) => void;
  measure: MeasureFunction;
}





const Sidebar: React.FC<SidebarProps> = ({ chats, personalities, walletAddress, onSignOut, isAnonymous, handleWalletConnect, showToast, measure }) => {
  const [showDropdown, setShowDropdown] = React.useState(false);
  const [location] = useLocation();
  const currentChatId = location.startsWith('/chat/') ? location.split('/')[2] : null;

  const displayedChats = useMemo(() => {
    return [...chats].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [chats]);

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

  const handleCopyToClipboard = (text: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => showToast('✅ Copied to clipboard!'))
        .catch(() => { fallbackCopyToClipboard(text); showToast('✅ Copied to clipboard!'); });
    } else {
      fallbackCopyToClipboard(text);
      showToast('✅ Copied to clipboard!');
    }
  };

  const toggleDropdown = useCallback(() => {
    setShowDropdown(prev => !prev);
  }, []);

  const handleSignOut = useCallback(() => {
    measure(async () => {
      setShowDropdown(false);
      await measure(async (m) => {
        await m(async () => {
          onSignOut();
        }, 'Call onSignOut');
        await m(async () => {
          showToast('👋 Signed out successfully');
        }, 'Show sign out toast');
      }, 'Sign out from sidebar');
    }, 'Handle sign out click');
  }, [onSignOut, measure]);


  return (
    <div className="w-80 bg-slate-900/70 backdrop-blur-lg border-r border-slate-800 flex flex-col h-full">
      <div className="p-6 border-b border-slate-800">
        <div className="flex items-center space-x-3 mb-6">
          <img
            src={window.SERVER_DATA.logoPath}
            alt="aichars.fun"
            className="w-8 h-8 rounded-lg"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <span className="text-xl font-bold text-slate-100">
            aichars.fun
          </span>
        </div>

      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <div className="mb-4 px-2">
          <h3 className="text-slate-400 text-xs font-medium uppercase tracking-wider mb-3">
            Recent Conversations
          </h3>
        </div>

        <div className="space-y-2">
          {displayedChats.length === 0 ? (
            <div className="text-center py-8 px-4">
              <MessageSquare className="w-12 h-12 text-slate-400 mx-auto mb-3" />
              <p className="text-slate-500 text-sm">No conversations yet</p>
              <p className="text-slate-600 text-xs mt-1">Start chatting with a personality</p>
            </div>
          ) : (displayedChats.map((chat) => {
              const personality = personalities.find(p => p.id === chat.personalityId);
              if (!personality) return null; // Don't render chat if personality is not loaded yet.

              return (
              <TransitionLink
                key={chat.id}
                to={`/chat/${chat.id}`}
                state={{
                  personality: personality ? {
                    ...personality,
                    created_at: personality.created_at instanceof Date ? personality.created_at.toISOString() : personality.created_at
                  } : null,
                  isExisting: true,
                  chatData: chat,
                  fromSidebar: true,
                  skipInitialLoad: true
                }}
                className={`block w-full p-3 rounded-xl transition-all duration-200 text-left group ${
                    chat.id === currentChatId
                    ? 'bg-blue-900/50 border border-blue-800/50'
                    : 'hover:bg-slate-800/70 border border-transparent'
                }`}
              >
                <div className="flex items-center space-x-2 w-full">
                  <div className="flex-1 min-w-0">
                    <h3 className="text-slate-100 text-sm font-medium group-hover:text-blue-400 transition-colors flex items-center space-x-2">
                      <span className="truncate">
                        {chat.personalityName}
                      </span>
                    </h3>
                    <p className="text-slate-400 text-xs mt-1 truncate">
                      {chat.lastMessage || 'No messages yet'}
                    </p>
                    <p className="text-slate-500 text-xs mt-1">
                      {new Date(chat.timestamp).toLocaleDateString()} • {new Date(chat.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              </TransitionLink>
            );
          })
          )}
        </div>
      </div>
      <div className="p-4 border-t border-slate-800">
        {isAnonymous || !walletAddress ? (
          <button
            onClick={() => measure(handleWalletConnect, 'Connect wallet from sidebar')}
            className="w-full flex items-center justify-center space-x-3 px-4 py-3 bg-blue-600 hover:bg-blue-700 rounded-xl text-white font-semibold text-base transition-all duration-300 transform hover:scale-105"
          >
            <Wallet className="w-5 h-5" />
                        <span>Connect with MetaMask</span>          </button>
        ) : (
          <div className="relative">
            <button
              onClick={toggleDropdown}
              className="w-full flex items-center space-x-3 p-3 bg-slate-800 hover:bg-slate-700/80 rounded-xl transition-all duration-200"
            >
              <div className="w-8 h-8 bg-blue-600 text-white rounded-lg flex items-center justify-center">
                <User className="w-4 h-4 text-white" />
              </div>
              <div className="flex-1 text-left min-w-0">
                <div className="text-sm font-medium text-slate-100 truncate">
                  {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
                </div>
                <div className="text-xs text-slate-400">Connected</div>
              </div>
              <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${showDropdown ? 'rotate-180' : ''}`} />
            </button>

            {showDropdown && (
              <div className="absolute bottom-full left-0 right-0 mb-2 bg-slate-800 shadow-lg border border-slate-700 rounded-xl overflow-hidden">
                <div className="flex items-center justify-between p-3 border-b border-slate-700/50">
                  <span className="text-xs text-slate-400 truncate">{walletAddress}</span>
                  <button
                    onClick={() => handleCopyToClipboard(walletAddress)}
                    className="p-1 hover:bg-slate-700 rounded-md transition-colors"
                    title="Copy full address"
                  >
                    <Copy className="w-3 h-3 text-slate-400 hover:text-white" />
                  </button>
                </div>
                <button
                  onClick={handleSignOut}
                  className="w-full flex items-center space-x-3 p-3 hover:bg-slate-700 transition-colors text-left"
                >
                  <LogOut className="w-4 h-4 text-red-400" />
                  <span className="text-sm text-slate-200">Sign Out</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Sidebar;

























