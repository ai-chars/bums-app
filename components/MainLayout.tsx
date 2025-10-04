import React from 'react';
import Sidebar from './Sidebar';
import { Chat, Personality } from '../types';
import { measure } from '@ments/utils';


interface MainLayoutProps {
  chats: Chat[];
  walletAddress: string;
  personalities: Personality[];
  onSignOut: () => void;
  isAnonymous: boolean;
  handleWalletConnect: () => Promise<void>;
  updateChats: (updater: (chats: Chat[]) => Chat[]) => void;
  showToast: (message: string) => void;
  children: React.ReactNode;
}

const MainLayout: React.FC<MainLayoutProps> = ({ chats, walletAddress, onSignOut, isAnonymous, handleWalletConnect, updateChats, showToast, children, personalities }) => {
  return (
    <div className="flex h-screen bg-slate-900 text-slate-200 overflow-hidden">
      <div className="hidden md:block">
        <Sidebar
          chats={chats}
          personalities={personalities}
          walletAddress={walletAddress}
          onSignOut={onSignOut}
          isAnonymous={isAnonymous}
          handleWalletConnect={handleWalletConnect}
          showToast={showToast}
          measure={measure}
        />
      </div>
      <main className="flex-1 flex flex-col overflow-hidden">
        {children}
      </main>
    </div>
  );
};

export default MainLayout;