import React, { useState, useEffect } from 'react';
import { measure } from '@ments/utils';
import { Router, Route, Switch, useLocation } from 'wouter';
import LandingPage from './LandingPage';
import PersonalityDiscovery from './PersonalityDiscovery';
import ChatInterface from './ChatInterface';
import CreatePersonalityPage from './CreatePersonalityPage';
import AgentPage from './AgentPage';
import MainLayout from './MainLayout';
import { Personality, Chat } from '../types';
import { useAuth } from '../hooks/useAuth';
import { useAppData } from '../hooks/useAppData';
import ErrorBoundary from './ErrorBoundary';
import Toast from './Toast';
import { TransitionRouter } from './TransitionRouter';
import { MeasureContext } from '../types';

function App() {
  const { isWalletConnected, walletAddress, sessionToken, handleWalletConnect, handleSignOut, handleAnonymousConnect, isAnonymous } = useAuth(measure);
  const { personalities, chats, loading, error, loadData, updateChats, toastMessage, showToast, hideToast, addPersonality, processPersonalities } = useAppData(isWalletConnected || isAnonymous, sessionToken);

  const handleCharacterCreated = (personality: Personality) => {
    const processedPersonality = processPersonalities([personality])[0];
    addPersonality(processedPersonality);
    showToast('🎉 AI Character created successfully!');
  };

  const handleChatCreated = (newChat: Chat) => {
    updateChats(prevChats => {
      const chatExists = prevChats.some(c => c.id === newChat.id);
      if (chatExists) {
        return prevChats.map(c => c.id === newChat.id ? { ...c, ...newChat } : c);
      }
      return [newChat, ...prevChats];
    });
  };

  // Hooks must be called unconditionally at the top of the component.
  const [location] = useLocation();
  // Agent and Chat pages can be viewed by anyone, even without logging in.
  const isPublicView = location.startsWith('/agent/') || location.startsWith('/chat/');

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <div className="text-slate-300 text-xl">Loading aichars.fun...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-400 text-xl mb-4">{error}</div>
          <button onClick={() => window.location.reload()} className="px-6 py-3 bg-blue-600 text-white rounded-lg">Retry</button>
        </div>
      </div>
    );
  }

  if (!isWalletConnected && !isPublicView) {
    return <LandingPage onWalletConnect={handleWalletConnect} onAnonymousConnect={handleAnonymousConnect} />;
  }

  return (
    <TransitionRouter>
      <ErrorBoundary>
        <MainLayout
          chats={chats}
          walletAddress={walletAddress}
          onSignOut={handleSignOut}
          updateChats={updateChats}
          personalities={personalities}
          isAnonymous={isAnonymous}
          handleWalletConnect={handleWalletConnect}
          showToast={showToast}
        >
          <Switch>
            <Route path="/" component={() =>
              <PersonalityDiscovery
                personalities={personalities}
                sessionToken={sessionToken}
                handleWalletConnect={handleWalletConnect}
                showToast={showToast}
              />}
            />
            <Route path="/create" component={() => (
              <CreatePersonalityPage
                walletAddress={walletAddress}
                onCharacterCreated={handleCharacterCreated}
                sessionToken={sessionToken}
                handleWalletConnect={handleWalletConnect}
                measure={measure}
                showToast={showToast}
              />
            )} />
            <Route path="/agent/:id">
              {({ id }: { id?: string }) => {
                if (!id) {
                  return <PersonalityDiscovery personalities={personalities} />;
                }
                return (
                  <AgentPage
                    personalityId={id}
                    personalities={personalities}
                    sessionToken={sessionToken}
                    chats={chats}
                    onChatCreated={handleChatCreated}
                    handleWalletConnect={handleWalletConnect}
                    showToast={showToast}
                    measure={measure}
                  />
                );
              }}
            </Route>
            <Route path="/chat/:id">
              {({ id }: { id?: string }) => {
                if (!id) {
                  return <PersonalityDiscovery personalities={personalities} />;
                }
                return (
                  <ChatInterface
                    chatId={id}
                    personalities={personalities}
                    sessionToken={sessionToken}
                    updateChats={updateChats}
                    measure={measure}
                    showToast={showToast}
                  />
                );
              }}
            </Route>
            <Route component={() => <PersonalityDiscovery personalities={personalities} />} />
          </Switch>
        </MainLayout>
      </ErrorBoundary>
      <Toast message={toastMessage} onHide={hideToast} />
    </TransitionRouter>
  );
}

export default App;