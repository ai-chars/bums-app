import React, { useState, useCallback, useMemo } from 'react';
import { useLocation } from 'wouter';
import { Search, Filter, Plus, Users } from 'lucide-react';
import { Personality } from '../types';
import PersonalityCard from './PersonalityCard';
import { useTransitionRouter } from './TransitionRouter';

interface PersonalityDiscoveryProps {
  personalities: Personality[];
  sessionToken: string;
  handleWalletConnect: () => Promise<void>;
  showToast: (message: string) => void;
}

const PersonalityDiscovery: React.FC<PersonalityDiscoveryProps> = ({
  personalities,
  sessionToken,
  handleWalletConnect,
  showToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const { navigate } = useTransitionRouter();

  const categories = ['All', 'Development', 'Writing', 'Analytics', 'Education', 'Creative', 'Business'];
  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  }, []);

  const handleCategoryChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedCategory(e.target.value);
  }, []);
  const handleCreateClick = async () => {
    if (sessionToken) {
      navigate('/create');
    } else {
      if (!showToast) { console.error("showToast is not available"); return; }
      showToast("❗ Connect your wallet to create a character");
    }
  };


  const filteredPersonalities = useMemo(() => {
    return personalities.filter(personality => {
    const matchesSearch = personality.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         personality.shortDescription.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || personality.category === selectedCategory;
    return matchesSearch && matchesCategory;
    });
  }, [personalities, searchQuery, selectedCategory]);

  return (
    <div className="flex-1 bg-slate-900 overflow-y-auto">
      {/* Header */}
      <div className="sticky top-0 bg-slate-900/80 backdrop-blur-lg border-b border-slate-800 z-10">
        <div className="max-w-7xl mx-auto px-8 py-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-slate-100">
                Discover Characters
              </h1>
              <p className="text-slate-400 mt-2">Choose an AI character to start your conversation</p>
            </div>
            <button
              onClick={handleCreateClick}
              className="flex items-center space-x-2 px-6 py-3 bg-blue-600 text-white hover:bg-blue-700 rounded-xl transition-all duration-200 transform hover:scale-105 font-medium shadow-lg shadow-blue-500/20 hover:shadow-blue-500/30"
            >
              <Plus className="w-5 h-5" />
              <span>Create Character</span>
            </button>
          </div>

          {/* Search and Filters */}
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Search characters..."
                value={searchQuery}
                onChange={handleSearchChange}
                className="w-full pl-12 pr-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all duration-200"
              />
            </div>

            <div className="flex items-center space-x-2">
              <Filter className="text-slate-400 w-5 h-5" />
              <select
                value={selectedCategory}
                onChange={handleCategoryChange}
                className="px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all duration-200"
              >
                {categories.map(category => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Personalities Grid */}
      <div className="max-w-7xl mx-auto px-8 py-8">
        {filteredPersonalities.length === 0 ? (
          <div className="text-center py-16">
            <Users className="w-16 h-16 text-slate-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-slate-300 mb-2">No characters found</h3>
            <p className="text-slate-400">Try adjusting your search or create a new character</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredPersonalities.map((personality) => (
              <PersonalityCard
                key={personality.id}
                personality={personality}
                showToast={showToast}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PersonalityDiscovery;















