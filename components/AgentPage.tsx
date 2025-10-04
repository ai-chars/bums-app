import React, { useState, useEffect } from 'react';
import { MessageSquare, User, Calendar, ArrowLeft, Sparkles, Eye, Share2, Copy } from 'lucide-react';
import { Personality, Chat } from '../types';
import { MeasureFunction } from '../types';
import { TransitionLink, useTransitionRouter } from './TransitionRouter';

interface AgentPageProps {
  personalityId: string;
  personalities: Personality[];
  chats: Chat[];
  sessionToken: string;
  measure: MeasureFunction;
  showToast: (message: string) => void;
  onChatCreated: (newChat: Chat) => void;
}

const AgentPage: React.FC<AgentPageProps> = ({
  personalityId,
  personalities,
  chats,
  sessionToken,
  onChatCreated,
  measure,
  showToast
}) => {
  const { navigate, state: routeState } = useTransitionRouter();
  const [personality, setPersonality] = useState<Personality | null>(routeState?.personality || null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isCreatingChat, setIsCreatingChat] = useState(false);
  const [imageSrc, setImageSrc] = useState<string>('');

  useEffect(() => {
    const fetchData = async (measure: MeasureFunction) => {
      await measure(async (measure) => {
        // Don't refetch if we already have the correct personality
        if (personality && personality.id === personalityId) {
          setLoading(false);
          return;
        }

        setLoading(true);
        setError(null);

        if (!personalityId || personalityId === 'undefined' || personalityId.trim() === '') {
          await measure(async () => {
            throw new Error(`Invalid personalityId: ${personalityId}`);
          }, `Validate personalityId: ${personalityId}`);
          setError('Invalid personality ID');
          setLoading(false);
          return;
        }

        // First check if personality is already loaded in props
        const existingPersonality = await measure(async () => {
          return personalities.find(p => p.id === personalityId);
        }, `Find personality in existing data: ${personalityId}`);


        if (existingPersonality) {
          await measure(async () => {
            setPersonality(existingPersonality);
            setLoading(false);
            setError(null);
          }, `Set existing personality: ${existingPersonality.name}`);
          return;
        }

        // If we have personalities but didn't find this one, try API
        try {
          const personalityData = await measure(async () => {
            setLoading(true);
            setError(null);
            const personalityRes = await fetch(`/api/personality/${personalityId}`);
            if (!personalityRes.ok) {
              throw new Error(`Failed to load personality (${personalityRes.status}): ${personalityRes.statusText}`);
            }
            return await personalityRes.json();
          }, `Fetch personality from API: ${personalityId}`);

          await measure(async () => {
            setPersonality(personalityData);
          }, `Set fetched personality: ${personalityData.name}`);
        } catch (err) {
          await measure(async () => {
            const errorMessage = err instanceof Error ? err.message : 'Failed to load agent data';
            setError(errorMessage);
            throw err;
          }, `Handle personality fetch error: ${personalityId}`);
        } finally {
          await measure(async () => {
            setLoading(false);
          }, 'Finalize personality loading');
        }
      }, `Fetch agent data for: ${personalityId}`);
    };

    fetchData(measure);
  }, [personalityId, personalities, personality, measure]);
  // Separate effect for image handling and polling

  useEffect(() => {
    if (!personality) return;

    // Set initial image source with timestamp to trigger generation
    setImageSrc(`/api/personality-image/${personalityId}?t=${Date.now()}`);

    // Only poll if status indicates generation is in progress
    if (personality.imageJobStatus === 'generating' || personality.imageJobStatus === 'pending') {
      let intervalId: NodeJS.Timeout;
      let mounted = true;

      const pollImage = async () => {
        if (!mounted) return true; // Stop if unmounted

        try {
          const res = await fetch(`/api/personality/${personalityId}`);
          if (res.ok) {
            const p: Personality = await res.json();

            if (mounted) {
              setPersonality(p); // Update personality data

              // Check if completed or failed
              if (p.imageJobStatus === 'completed') {
                // Force refresh the image with new timestamp
                setImageSrc(`/api/personality-image/${personalityId}?t=${Date.now()}`);
                return true; // Stop polling
              } else if (p.imageJobStatus === 'failed') {
                return true; // Stop polling
              }
            }
          }
        } catch (e) {
          console.error("Polling failed:", e);
        }
        return false; // Continue polling
      };

      // Start polling after a short delay to allow backend to process
      const startPolling = async () => {
        // Initial poll after 2 seconds
        await new Promise(resolve => setTimeout(resolve, 2000));
        if (!mounted) return;

        const done = await pollImage();
        if (!done && mounted) {
          // Continue polling every 3 seconds
          intervalId = setInterval(async () => {
            const done = await pollImage();
            if (done && intervalId) clearInterval(intervalId);
          }, 3000);
        }
      };

      startPolling();

      return () => {
        mounted = false;
        if (intervalId) clearInterval(intervalId);
      };
    }
  }, [personalityId, personality?.imageJobStatus]); // Only depend on ID and status

  const handleStartChat = async () => {
    if (!personality) return;

    if (!sessionToken) {
      showToast("❗ Connect your wallet to start a conversation");
      return;
    }

    const existingEmptyChat = chats.find(chat =>
      chat.personalityId === personality.id &&
      (chat.messageCount || 0) <= 1
    );

    if (existingEmptyChat) {
      navigate(`/chat/${existingEmptyChat.id}`, { state: { personality, isExisting: true, chatData: existingEmptyChat } });
      return;
    }

    await measure(async (measure) => {
      setIsCreatingChat(true);
      try {
        const chatData = await measure(async () => {
          const response = await fetch('/api/chat/create', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-session-token': sessionToken,
            },
            body: JSON.stringify({ personalityId: personality.id }),
          });
          if (!response.ok) {
            const err = await response.json();
            throw new Error(err.error || 'Failed to create chat');
          }
          return await response.json();
        }, `Create chat for personality: ${personality.name}`);

        await measure(async () => {
          if (!chatData.isExisting) {
            onChatCreated({
              id: chatData.chatId,
              personalityId: personality.id,
              personalityName: personality.name,
              lastMessage: personality.welcomeMessage,
              timestamp: new Date(),
              title: `Chat with ${personality.name}`,
              messageCount: 1,
            });
          }
          // Prepare all necessary data for the chat page to avoid loading states
          navigate(`/chat/${chatData.chatId}`, {
            state: {
              personality,
              isNew: !chatData.isExisting,
              chatData: { ...chatData, id: chatData.chatId },
              fromAgentPage: true,
              skipInitialLoad: true
            }
          });
        }, `Maps to chat: ${chatData.chatId}`);

      } catch (error) {
        await measure(async () => {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          showToast(`❌ Failed to start conversation: ${errorMessage}`);
          throw error;
        }, 'Handle chat creation error');
      } finally {
        await measure(async () => {
          setIsCreatingChat(false);
        }, 'Finalize chat creation');
      }
    }, `Start chat with ${personality.name}`);
  };

  // Fallback copy method for older browsers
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
    // personalityId is now accessible from props
    const shareUrl = `${window.location.origin}/agent/${personalityId}`;

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareUrl)
        .then(() => {
          // showToast is now accessible from props
          showToast('🔗 Link copied to clipboard!');
        })
        .catch(() => {
          fallbackCopyToClipboard(shareUrl);
          showToast('🔗 Link copied to clipboard!');
        });
    } else {
      fallbackCopyToClipboard(shareUrl);
      showToast('🔗 Link copied to clipboard!');
    }
  };

  if (loading) {
    return (
      <div className="flex-1 bg-slate-900 flex items-center justify-center h-full">
        <div className="text-slate-300 text-xl">Loading agent...</div>
      </div>
    );
  }

  if (error || !personality) {
    return (
      <div className="flex-1 bg-slate-900 flex flex-col items-center justify-center h-full">
        <div className="text-center p-4">
          <h2 className="text-2xl font-bold text-slate-100 mb-4">Agent Not Found</h2>
          <p className="text-slate-400 mb-6 max-w-md">{error || 'This agent does not exist or has been removed.'}</p>
          <TransitionLink to="/" className="inline-flex items-center justify-center space-x-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-all duration-200">
            <ArrowLeft className="w-5 h-5" />
            <span>Back to Discovery</span>
          </TransitionLink>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-slate-900 overflow-y-auto">
      {/* Header */}
      <div className="sticky top-0 bg-slate-900/80 backdrop-blur-lg border-b border-slate-800 z-10">
        <div className="max-w-4xl mx-auto px-6 py-6">
          <div className="flex items-center space-x-4">
            <button onClick={() => navigate('/')} className="p-2 hover:bg-slate-700/70 rounded-lg transition-colors duration-200">
              <ArrowLeft className="w-5 h-5 text-slate-400 hover:text-slate-100 transition-colors" />
            </button>
            <div className="flex items-center space-x-3">
              <h1 className="text-2xl font-bold text-slate-100">Agent Profile</h1>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-8">
        {/* Agent Info Card */}
        <AgentInfoCard
          personality={personality}
          onStartChat={handleStartChat}
          onShare={handleShare}
          imageSrc={imageSrc}
          isCreatingChat={isCreatingChat}
          showToast={showToast}
          measure={measure}
        />

        {/* Personality Prompt */}
        <PersonalityPromptCard prompt={personality.prompt} />
      </div>
    </div>
  );
};


// New sub-components remain unchanged as they were already correct.
interface AgentInfoCardProps {
  personality: Personality;
  onStartChat: () => void;
  imageSrc: string;
  onShare: () => void;
  isCreatingChat: boolean;
  measure: MeasureFunction;
  showToast: (message: string) => void;
}


const AgentInfoCard: React.FC<AgentInfoCardProps> = ({
  personality,
  onStartChat,
  onShare,
  imageSrc: propImageSrc,
  isCreatingChat,
  showToast,
}) => {
  const [imageError, setImageError] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const imageSrc = propImageSrc || `/api/personality-image/${personality.id}`;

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

  const getCreatorDisplay = (creator: string | null) => {
    if (!creator || creator === 'Anonymous' || creator === 'User') return 'Anonymous';
    if (creator.length > 20) return `${creator.slice(0, 6)}...${creator.slice(-4)}`;
    return creator;
  };

  return (
    <div className="bg-slate-800 border border-slate-700 shadow-lg shadow-black/20 rounded-2xl p-8 mb-8">
      {/* Large landscape image */}
      <div className="relative w-full h-64 md:h-96 mb-8 rounded-xl overflow-hidden bg-slate-700">
        {((personality.imageJobStatus === 'pending' || personality.imageJobStatus === 'generating') || (!imageLoaded && !imageError)) && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-800/50 backdrop-blur-sm z-10">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
              <p className="text-sm font-medium text-slate-300">
                {personality.imageJobStatus === 'generating' || personality.imageJobStatus === 'pending'
                  ? 'Generating image...'
                  : 'Loading image...'}
              </p>
            </div>
          </div>
        )}
        {imageError ? (
          <div className="w-full h-full bg-slate-700 flex items-center justify-center">
            <User className="w-24 h-24 text-slate-400" />
          </div>
        ) : (
          <img
            src={imageSrc}
            style={{ viewTransitionName: `personality-image-${personality.id}` }}
            alt={personality.name}
            onError={() => setImageError(true)}
            onLoad={() => setImageLoaded(true)}
            className="w-full h-full object-cover object-top"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent" />
      </div>

      <div className="flex flex-col md:flex-row items-start space-y-6 md:space-y-0 md:space-x-8">
        {/* Small circular avatar for mobile */}
        <div className="flex-shrink-0 md:hidden">
          <img
            src={imageSrc}
            style={{ viewTransitionName: `personality-image-${personality.id}` }}
            alt={personality.name}
            className="w-24 h-24 rounded-full object-cover object-top border-2 border-blue-500"
          />
        </div>

        <div className="flex-1">
          <div className="flex items-center space-x-3 mb-4">
            <h2 className="text-3xl font-bold text-slate-100">{personality.name}</h2>
            <span className="px-3 py-1 bg-blue-500/10 text-blue-400 text-sm font-medium rounded-lg border border-blue-500/20">
              {personality.category}
            </span>
          </div>

          <p className="text-slate-300 text-lg mb-6 leading-relaxed break-words">
            {personality.shortDescription}
          </p>

          <div className="flex items-center space-x-6 text-sm text-slate-400 mb-6">
            <div className="flex items-center space-x-2">
              <User className="w-4 h-4" />
              <span className="mr-1">Created by {getCreatorDisplay(personality.creator)}</span>
              {personality.creator && personality.creator.length > 20 && (
                <button
                  onClick={() => handleCopyToClipboard(personality.creator)}
                  className="p-1 -m-1 hover:bg-slate-700/50 rounded-md transition-colors"
                  title="Copy creator address"
                >
                  <Copy className="w-3 h-3 text-slate-500 hover:text-slate-300" />
                </button>
              )}
            </div>
            <div className="flex items-center space-x-2">
              <Calendar className="w-4 h-4" />
              <span>{new Date(personality.created_at).toLocaleDateString()}</span>
            </div>
            <div className="flex items-center space-x-2">
              <MessageSquare className="w-4 h-4" />
              <span>{personality.chatCount || 0} conversations</span>
            </div>
            {personality.primaryWallet && (
              <div className="flex items-center space-x-1.5">
                <User className="w-4 h-4" />
                <span className="mr-1">Wallet: {personality.primaryWallet.slice(0, 6)}...{personality.primaryWallet.slice(-4)}</span>
                <button
                  onClick={() => handleCopyToClipboard(personality.primaryWallet)}
                  className="p-1 -m-1 hover:bg-slate-700/50 rounded-md transition-colors"
                  title="Copy wallet address"
                >
                  <Copy className="w-3 h-3 text-slate-500 hover:text-slate-300" />
                </button>
              </div>
            )}
          </div>

          <div className="flex space-x-4">
            <button
              onClick={onStartChat}
              disabled={isCreatingChat}
              className="flex-1 flex items-center justify-center space-x-3 px-8 py-4 bg-blue-600 text-white hover:bg-blue-700 disabled:bg-slate-600 disabled:cursor-not-allowed rounded-xl transition-all duration-200 transform hover:scale-105 disabled:scale-100 font-medium text-lg"
            >
              <MessageSquare className={`w-6 h-6 ${isCreatingChat ? 'animate-spin' : ''}`} />
              <span>{isCreatingChat ? 'Creating Chat...' : 'Start Conversation'}</span>
            </button>
            <button
              onClick={onShare}
              className="px-6 py-4 bg-slate-700 hover:bg-slate-600 border border-slate-600 hover:border-blue-500 rounded-xl transition-all duration-200"
            >
              <Share2 className="w-6 h-6 text-slate-400 hover:text-blue-400 transition-colors" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface PersonalityPromptCardProps {
  prompt: string;
}

const PersonalityPromptCard: React.FC<PersonalityPromptCardProps> = ({ prompt }) => (
  <div className="bg-slate-800 border border-slate-700 shadow-lg shadow-black/20 rounded-2xl p-6 mb-8">
    <h3 className="text-xl font-semibold text-slate-100 mb-4 flex items-center space-x-2">
      <Sparkles className="w-5 h-5 text-blue-400" />
      <span>Personality Prompt</span>
    </h3>
    <div className="bg-slate-900 text-slate-300 border border-slate-700 rounded-xl p-4">
      <p className="leading-relaxed font-mono text-sm whitespace-pre-wrap selection:bg-blue-500/20">
        {prompt || 'No specific prompt configured for this personality.'}
      </p>
    </div>
  </div>
);


export default AgentPage;