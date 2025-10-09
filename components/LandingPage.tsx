import React from 'react';
import { Wallet, Sparkles, MessageSquare, Users, Zap } from 'lucide-react';
import { measure } from '@ments/utils';

interface LandingPageProps {
  onWalletConnect: () => Promise<void>;
  onAnonymousConnect: () => Promise<void>;
}

const LandingPage: React.FC<LandingPageProps> = ({ onWalletConnect, onAnonymousConnect }) => {
  return (
    <div className="min-h-screen bg-slate-900 flex flex-col">
      {/* Header */}
      <header className="relative z-10 px-6 py-8">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <img
              src={window.SERVER_DATA.logoPath}
              alt="aichars.fun"
              className="w-8 h-8 rounded-lg"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <span className="text-2xl font-bold text-slate-100">
              aichars.fun
            </span>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 flex items-center justify-center px-6">
        <div className="max-w-4xl mx-auto text-center">
          {/* Background Effects */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl animate-pulse" />
            <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
          </div>

          <div className="relative z-10">
            {/* Main Heading */}
            <h1 className="text-6xl md:text-7xl font-bold mb-6">
              <span className="text-slate-100">
                Chat with AI
              </span>
              <br />
              <span className="bg-gradient-to-r from-blue-500 to-sky-500 bg-clip-text text-transparent">
                Characters
              </span>
            </h1>

            {/* Subtitle */}
            <p className="text-xl md:text-2xl text-slate-400 mb-12 max-w-3xl mx-auto leading-relaxed">
              Discover unique AI characters, create your own, and engage in meaningful conversations
              in the most advanced AI chat platform.
            </p>

            {/* Features Grid */}
            <div className="grid md:grid-cols-3 gap-8 mb-16">
              <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-2xl p-6 shadow-lg shadow-black/20">
                <div className="w-12 h-12 bg-blue-900/50 rounded-xl flex items-center justify-center mb-4 mx-auto border border-blue-800/50">
                  <MessageSquare className="w-6 h-6 text-blue-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-100 mb-2">Smart Conversations</h3>
                <p className="text-slate-400 text-sm">Engage with AI characters that understand context and provide meaningful responses</p>
              </div>

              <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-2xl p-6 shadow-lg shadow-black/20">
                <div className="w-12 h-12 bg-blue-900/50 rounded-xl flex items-center justify-center mb-4 mx-auto border border-blue-800/50">
                  <Users className="w-6 h-6 text-blue-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-100 mb-2">Create & Share</h3>
                <p className="text-slate-400 text-sm">Build your own AI characters and share them with the community</p>
              </div>

              <div className="bg-slate-800/50 backdrop-blur-sm border border-slate-700/50 rounded-2xl p-6 shadow-lg shadow-black/20">
                <div className="w-12 h-12 bg-blue-900/50 rounded-xl flex items-center justify-center mb-4 mx-auto border border-blue-800/50">
                  <Zap className="w-6 h-6 text-blue-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-100 mb-2">Lightning Fast</h3>
                <p className="text-slate-400 text-sm">Experience instant responses with our optimized AI infrastructure</p>
              </div>
            </div>

            {/* CTA Button */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                onClick={() => measure(onWalletConnect, 'Connect wallet from landing page')}
                className="group relative inline-flex items-center space-x-3 px-8 py-4 bg-blue-600 hover:bg-blue-700 rounded-2xl text-white font-semibold text-lg transition-all duration-300 transform hover:scale-105 hover:shadow-2xl hover:shadow-blue-500/25"
              >
                <Wallet className="w-6 h-6 group-hover:rotate-12 transition-transform duration-300" />
                                <span>Connect with MetaMask</span>
              </button>
              <button
                onClick={() => measure(onAnonymousConnect, 'Continue anonymously')}
                className="px-8 py-4 bg-slate-700 hover:bg-slate-600 border border-slate-600/80 rounded-2xl text-slate-200 hover:text-white font-semibold text-lg transition-all duration-300"
              >
                Continue Anonymously
              </button>
            </div>

            <p className="text-slate-400 text-sm mt-4">
              Secure wallet connection required to access your personal AI space
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 px-6 py-8">
        <div className="max-w-7xl mx-auto text-center">
                    <p className="text-slate-500 text-sm">
                      Built on Binance Chain • CA: {window.SERVER_DATA.ca}
                    </p>        </div>
      </footer>
    </div>
  );
};

export default LandingPage;







