import React, { useState } from 'react';
import { ArrowLeft, Sparkles, Zap } from 'lucide-react';
import { Personality } from '../types';
import { MeasureFunction } from '../types';
import { useTransitionRouter } from './TransitionRouter';

interface CreatePersonalityPageProps {
  walletAddress: string;
  onCharacterCreated: (character: Personality) => void;
  sessionToken: string;
  handleWalletConnect: () => Promise<void>;
  showToast: (message: string) => void;
  measure: MeasureFunction;
}

const CreatePersonalityPage: React.FC<CreatePersonalityPageProps> = ({ walletAddress, onCharacterCreated, measure, sessionToken, handleWalletConnect, showToast }) => {
  const { navigate } = useTransitionRouter();
  const [isCreating, setIsCreating] = useState(false);
  const [progress, setProgress] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    purpose: ''
  });
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // If user is anonymous, prompt to login first
    if (!sessionToken) {
      showToast("❗ Connect your wallet to create a character");
      return;
    }

    // Reset validation errors
    setValidationErrors({});

    // Validate form data
    const errors: Record<string, string> = {};
    // Additional client-side validation
    if (!formData.name.trim()) {
      errors.name = 'Name is required';
    }
    if (formData.name.length > 100) errors.name = 'Name must be 100 characters or less';
    if (!formData.location.trim()) {
      errors.location = 'Location is required';
    }
    if (formData.location.length > 100) errors.location = 'Location must be 100 characters or less';
    if (!formData.purpose.trim()) {
      errors.purpose = 'Purpose is required';
    }
    if (formData.purpose.length > 1000) errors.purpose = 'Purpose must be 1000 characters or less';

    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      return;
    }

    setIsCreating(true);
    setProgress('Generating character details...');


    await measure(async (measure) => {
      setProgress('Creating AI character...');
      const personality = await measure(async () => {
        const response = await fetch('/api/personalities', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-session-token': sessionToken,
        },
        body: JSON.stringify({
          ...formData,
          creator: walletAddress
        })
        });

        if (!response.ok) {
          const error = await response.json();
          if (response.status === 401) {
            // Session expired, clear storage and force a full reload to the login page.
            localStorage.removeItem('walletAddress');
            localStorage.removeItem('sessionToken');
            window.location.href = '/';
            return;
          }
          const errorMessage = error?.error || `Server error (${response.status}): ${response.statusText}`;
          throw new Error(errorMessage);
        }

        return await response.json();
      }, `Create character: ${formData.name}`);

      await measure(async () => {
        onCharacterCreated(personality);
        navigate(`/agent/${personality.id}`, { state: { personality } });
      }, `Handle character creation success: ${personality.name}`);
    }, `Create and navigate to character: ${formData.name}`).catch(async (error) => {
      await measure(async () => {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
        setValidationErrors({ general: `Failed to create character: ${errorMessage}` });
        setProgress('');
        throw error;
      }, 'Handle character creation error');
    }).finally(async () => {
      await measure(async () => {
      setIsCreating(false);
      }, 'Finalize character creation');
    });
  };


  return (
    <div className="flex-1 bg-slate-900 overflow-y-auto">
      {/* Header */}
      <div className="sticky top-0 bg-slate-900/80 backdrop-blur-lg border-b border-slate-800 z-10">
        <div className="max-w-4xl mx-auto px-6 py-6">
          <div className="flex items-center space-x-4">
            <button onClick={() => navigate('/')} className="p-2 hover:bg-slate-800 rounded-lg transition-colors duration-200">
              <ArrowLeft className="w-5 h-5 text-slate-400 hover:text-slate-100 transition-colors" />
            </button>
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
                <Zap className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-2xl font-bold text-slate-100">Create AI Character</h1>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-8">




        <div className="max-w-2xl mx-auto">
          <div className="bg-slate-800 border border-slate-700 shadow-lg shadow-black/20 rounded-2xl p-8">
            {validationErrors.general && (
              <div className="mb-6 p-4 bg-red-900/50 border border-red-500/50 rounded-xl text-red-400">
                {validationErrors.general}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="relative">
                <label className="block text-sm font-medium text-slate-300 mb-3">Character Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-4 pr-16 bg-slate-700 border border-slate-600 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all duration-200"
                  placeholder="e.g., Albert Einstein, Sherlock Holmes, a friendly cat"
                  maxLength={100}
                  aria-invalid={!!validationErrors.name}
                  required
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 mt-3 text-xs text-slate-500">
                  {formData.name.length}/100
                </span>
                {validationErrors.name && (
                  <p className="mt-2 text-sm text-red-400">{validationErrors.name}</p>
                )}
              </div>

                  <div className="relative">
                <label className="block text-sm font-medium text-slate-300 mb-3">Location/Background</label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className="w-full px-4 py-4 pr-16 bg-slate-700 border border-slate-600 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all duration-200"
                  placeholder="e.g., Silicon Valley, New York, Remote Worker"
                  maxLength={100}
                  aria-invalid={!!validationErrors.location}
                  required
                />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 mt-3 text-xs text-slate-500">
                  {formData.location.length}/100
                </span>
                {validationErrors.location && (
                  <p className="mt-2 text-sm text-red-400">{validationErrors.location}</p>
                )}
              </div>

              <div className="relative">
                <label className="block text-sm font-medium text-slate-300 mb-3">Purpose & Expertise</label>
                <textarea
                  value={formData.purpose}
                  onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                  rows={4}
                  maxLength={1000}
                  className="w-full px-4 py-4 pr-20 bg-slate-700 border border-slate-600 rounded-xl text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all duration-200 resize-none"
                  placeholder="Describe what this personality specializes in and how they can help users... (e.g., 'Helps users debug code, provides programming tutorials, explains complex algorithms')"
                  aria-invalid={!!validationErrors.purpose}
                  required
                />
                    <span className="absolute right-4 top-3 text-xs text-slate-500">
                  {formData.purpose.length}/1000
                </span>
                {validationErrors.purpose && (
                  <p className="mt-2 text-sm text-red-400">{validationErrors.purpose}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={isCreating}
                className="w-full flex items-center justify-center space-x-3 px-6 py-4 bg-blue-600 text-white hover:bg-blue-700 disabled:bg-slate-600 rounded-xl font-medium transition-all duration-200 transform hover:scale-105 disabled:scale-100 text-lg"
              >
                <Sparkles className={`w-5 h-5 ${isCreating ? 'animate-spin' : ''}`} />
                <span>{isCreating ? progress || 'Creating Your AI Character...' : 'Create AI Character'}</span>
              </button>

              {isCreating && (
                <div className="mt-4 text-center">
                  <div className="text-sm text-slate-400">This may take up to 30 seconds...</div>
                  <div className="mt-2 h-2 bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full animate-progress" />
                  </div>
                </div>
              )}
            </form>

            {/* Add CSS for animated progress bar */}
            <style jsx>{`
              @keyframes progress {
                0% {
                  transform: translateX(-100%);
                  width: 30%;
                }
                50% {
                  width: 50%;
                }
                100% {
                  transform: translateX(400%);
                  width: 30%;
                }
              }
              .animate-progress {
                animation: progress 2s ease-in-out infinite;
              }
            `}</style>






          </div>
        </div>
      </div>
    </div>
  );
};

export default CreatePersonalityPage;





















