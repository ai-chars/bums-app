import { useState, useEffect, useRef, useCallback } from 'react';
import { Message, Personality } from '../types';
import { MeasureFunction } from '../types';

interface UseChatOptions {
  chatId: string;
  sessionToken: string;
  onChatUpdate?: (chatId: string, lastMessage: string) => void;
  measure: MeasureFunction;
  initialIsNew?: boolean;
  initialChatData?: any;
  skipInitialLoad?: boolean;
	showToast: (message: string) => void;
}

export const useChat = ({ chatId, sessionToken, onChatUpdate, measure, initialIsNew = false, initialChatData, skipInitialLoad = false, showToast }: UseChatOptions) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [personality, setPersonality] = useState<Personality | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingMessage, setLoadingMessage] = useState<string>('Loading conversation...');
  const eventSourceRef = useRef<EventSource | null>(null);

  const processMessages = (messages: any[]): Message[] => {
    return messages.map(m => ({
      ...m,
      // Convert string booleans from DB to actual booleans
      isUser: m.isUser === true || m.isUser === 1 || m.isUser === "1",
      isStreaming: m.isStreaming === true || m.isStreaming === 1 || m.isStreaming === "1",
      isWelcome: m.isWelcome === true || m.isWelcome === 1 || m.isWelcome === "1",
      // Ensure messageType has a default
      messageType: m.messageType || 'message',
      // Convert timestamp
      timestamp: typeof m.timestamp === 'string' ? new Date(m.timestamp) : m.timestamp
    }));
  };

  useEffect(() => {
    const connectToEventStream = (foundPersonality: Personality) => {
      // Close any existing connection
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }

      if (!chatId || !foundPersonality) {
        return;
      }

      const url = `/api/chat/events/${chatId}?token=${sessionToken || ''}`;
      const es = new EventSource(url);
      eventSourceRef.current = es;

      let hasReceivedWelcome = false;

      es.onmessage = (event) => {
        const data = JSON.parse(event.data);

        switch (data.type) {
          case 'typing':
            // Don't add duplicate typing messages
            setIsStreaming(true);
            setMessages(prev => {
              if (prev.some(m => m.messageType === 'typing')) return prev;
              const typingMessage: Message = { id: `typing-${Date.now()}`, content: `${data.personalityName} is typing`, isUser: false, timestamp: new Date(), isStreaming: true, messageType: 'typing' };
              return [...prev, typingMessage];
            });
            break;
          case 'bubble':
            setIsStreaming(true);
            hasReceivedWelcome = true;
            const { bubble } = data;
            const newMessage: Message = { id: `ai-${Date.now()}-${Math.random()}`, content: bubble.content, isUser: false, timestamp: new Date(), messageType: bubble.type as Message['messageType'], isWelcome: false };
            setMessages(prev => [...prev.filter(m => m.messageType !== 'typing'), newMessage]);
            break;
          case 'stream_end':
          	// The backend has finished sending all bubbles for the current response.
            setIsStreaming(false);
            setMessages(prev => prev.filter(m => m.messageType !== 'typing'));
            break;
          default:
            break;
        }

        // Update chat on any new message content
        if (data.type === 'bubble' && data.bubble.content && !data.bubble.isUser && onChatUpdate) {
          onChatUpdate(chatId, data.bubble.content);
        }
      };

      es.onerror = () => {
        setIsStreaming(false);
        es.close();
        eventSourceRef.current = null;
      };
    };

    const loadInitialChat = async () => {
      if (!chatId || chatId === 'undefined' || chatId.trim() === '') {
        setError('Invalid chat ID');
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/chat/${chatId}`, {
          headers: sessionToken ? { 'x-session-token': sessionToken } : {}
        });

        if (!res.ok) {
          const errorData = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
          if (res.status === 401) {
            showToast("Session expired. Please log in again.");
            localStorage.removeItem('walletAddress');
            localStorage.removeItem('sessionToken');
            window.location.href = '/';
            return;
          }
          throw new Error(errorData.error || `Could not load chat: ${res.statusText}`);
        }

        const { messages: rawHistory, personality: foundPersonality } = await res.json();
        if (!rawHistory || !foundPersonality) {
          throw new Error('Invalid chat data received from server');
        }

        setPersonality(foundPersonality);
        setMessages(processMessages(rawHistory.filter((m: Message) => !m.isStreaming || m.content)));

        connectToEventStream(foundPersonality);

      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load chat history.');
      } finally {
        setIsLoading(false);
      }
    };

    loadInitialChat();

    // Cleanup function
    const cleanup = () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
    };
    return cleanup;
  }, [chatId, sessionToken]);

	const sendMessage = useCallback(async (messageContent: string) => {
		if (!personality || !messageContent.trim() || !sessionToken) {
			if (!sessionToken) showToast("❗ Connect your wallet to send messages");
			return;
		}

    // Optimistically add user's message
    const userMessage: Message = {
      id: `user-${Date.now()}`,
      content: messageContent,
      isUser: true,
      timestamp: new Date(),
      messageType: 'message',
    };
    setMessages(prev => [...prev, userMessage]);

    try {
      const response = await fetch('/api/chat/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-session-token': sessionToken },
        body: JSON.stringify({ personalityId: personality.id, message: messageContent, chatId }),
      });

      if (!response.ok) {
				const errorData = await response.json().catch(() => ({ error: `HTTP ${response.status}` }));
          throw new Error(errorData.error || 'Failed to send message');
      }

    } catch (err) {
			const errorMessage = err instanceof Error ? err.message : 'Unknown error';
			setError(errorMessage);
			showToast(`❌ Failed to send: ${errorMessage}`);
			// Remove optimistic message on failure
			setMessages(prev => prev.filter(m => m.id !== userMessage.id));
		}
  }, [personality, chatId, sessionToken, showToast, onChatUpdate]);

  return {
    messages,
    personality,
    isLoading,
    isStreaming,
    error,
    loadingMessage,
    sendMessage
  };
};

































