import React, { useState } from 'react';
import { User, BrainCircuit, MessageCircleQuestion, Lightbulb } from 'lucide-react';
import { Message, Personality } from '../types';
import { TransitionLink } from './TransitionRouter';

interface ChatMessageProps {
  message: Message;
  personality: Personality;
}

const ChatMessage: React.FC<ChatMessageProps> = ({ message, personality }) => {
  // Special handling for typing indicator
  if (message.messageType === 'typing') {
    return (
      <div className="flex w-full justify-start animate-fade-in">
        <div className="flex max-w-[80%] items-start">
          <div className="rounded-2xl px-4 py-3 bg-slate-700 text-slate-400 border border-slate-600/70 text-sm typing-indicator">
              <span>{message.content || `${personality.name} is typing`}</span>
              <span className="inline-flex ml-1">
                <span className="typing-dot">•</span>
                <span className="typing-dot">•</span>
                <span className="typing-dot">•</span>
              </span>
            </div>
        </div>
        <style jsx>{`
          .typing-dot {
            animation: typing 1.4s infinite ease-in-out;
            opacity: 0.4;
          }
          .typing-dot:nth-child(1) { animation-delay: -0.32s; }
          .typing-dot:nth-child(2) { animation-delay: -0.16s; }
          .typing-dot:nth-child(3) { animation-delay: -0.0s; }
          @keyframes typing {
            0%, 60%, 100% { opacity: 0.4; }
            30% { opacity: 1; }
          }
        `}</style>
      </div>
    );
  }

  const renderContent = (content: string) => {
    if (!content) return null;
    // Basic markdown for bold and code blocks
    const parts = content.split(/(\`\`\`[\s\S]*?\`\`\`|\*\*.*?\*\*)/g);
    return parts.map((part, index) => {
      if (part.startsWith('```')) {
        const code = part.substring(3, part.length - 3);
        return (
          <pre key={index} className="bg-black/50 text-slate-300 p-3 rounded-lg my-2 overflow-x-auto">
            <code className="text-sm font-mono">{code.trim()}</code>
          </pre>
        );
      }
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={index}>{part.substring(2, part.length - 2)}</strong>;
      }
      return part;
    });
  };
  if (!message || (!message.content && !message.isStreaming)) {
    return null; // Don't render empty, non-streaming messages
  }

  const getMessageStyle = () => {
    if (message.isUser) {
      return 'bg-blue-600 text-white';
    }

    if (message.isWelcome) {
      return 'bg-blue-900/30 text-blue-300 border border-blue-800/50';
    }

    switch (message.messageType) {
      case 'reflection':
        return 'bg-slate-700/80 text-slate-400 border border-slate-600/70 italic';
      case 'answer':
        return 'bg-slate-700 text-slate-200 border border-slate-600 shadow-sm';
      case 'followUp':
        return 'bg-sky-900/30 text-sky-300 border border-sky-800/50';
      default:
        return 'bg-slate-700 text-slate-200 border border-slate-600 shadow-sm';
    }
  };

  const getMessageIcon = () => {
    if (message.isUser) return null;

    switch (message.messageType) {
      case 'reflection':
        return <Lightbulb className="w-3 h-3 text-slate-400" />;
      case 'followUp':
        return <MessageCircleQuestion className="w-3 h-3 text-sky-500" />;
      default:
        return null; // No icon for default answer
    }
  };

  return (
    <div
      className={`flex w-full ${message.isUser ? 'justify-end' : 'justify-start'} animate-fade-in`}
    >
      <style jsx>{`
				@keyframes fade-in { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
				.animate-fade-in { animation: fade-in 0.4s ease-out forwards; }
			`}</style>
      <div
        className={`flex max-w-[90%] md:max-w-[80%] items-start gap-3 ${message.isUser ? 'flex-row-reverse' : ''}`}
      >

        <div className={`flex flex-col ${message.isUser ? 'items-end' : 'items-start'}`}>
          {/* Type indicator for non-user messages */}
          {!message.isUser && getMessageIcon() && (
            <div className="flex items-center gap-1 mb-1">
              {getMessageIcon()}
              <span className="text-xs text-slate-400 capitalize">
                {message.messageType === 'followUp' ? 'Follow-up Question' : message.messageType}
              </span>
            </div>
          )}

          <div
            className={`rounded-2xl px-4 py-3 ${getMessageStyle()} ${message.messageType === 'reflection' ? 'italic' : ''
              } ${message.messageType === 'answer' && !message.isUser ? 'font-medium' : ''
              }`}
          >
            <div className="text-sm leading-relaxed whitespace-pre-wrap">
              {renderContent(message.content)}
            </div>
            {!message.isStreaming && !message.isWelcome && message.content && message.isUser && (
              <span className="text-xs opacity-70 mt-2 block">
                {new Date(message.timestamp).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChatMessage;














