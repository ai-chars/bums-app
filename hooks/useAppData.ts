import { useState, useEffect, useCallback } from 'react';
import { Personality, Chat } from '../types';
import { measure } from '@ments/utils';

export const useAppData = (isWalletConnected: boolean, sessionToken: string) => {
  const [personalities, setPersonalities] = useState<Personality[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  // Helper function to convert date strings back to Date objects
  const processPersonalities = (data: any[]): Personality[] => {
    return data.map(p => ({
      ...p,
      created_at: typeof p.created_at === 'string' ? new Date(p.created_at) : p.created_at
    }));
  };

  const processChats = (data: any[]): Chat[] => {
    return data.map(c => ({
      ...c,
      timestamp: typeof c.timestamp === 'string' ? new Date(c.timestamp) : c.timestamp
    }));
  };


  const loadData = useCallback(async () => {
    // Load personalities even for anonymous users
    // Always load personalities data

    await measure(async (measure) => {
      await measure(async () => {
        setLoading(true);
        setError(null);
      }, 'Set loading state');

      try {
        const [personalitiesRes, chatsRes] = await measure(async () => {
          return Promise.all([
            fetch('/api/personalities'),
            // Only fetch chats if we have a session token
            sessionToken
              ? fetch('/api/chats', {
                  headers: { 'x-session-token': sessionToken }
                })
              : Promise.resolve(new Response(JSON.stringify([]), { status: 200 }))
          ]);
        }, 'Fetch personalities and chats');
        if (personalitiesRes.status === 401 || chatsRes.status === 401) {
          localStorage.removeItem('walletAddress');
          localStorage.removeItem('sessionToken');
          window.location.href = '/'; // Force reload to login
          return;
        }


        if (personalitiesRes.ok) {
          const personalitiesData = await measure(async () => {
            return await personalitiesRes.json();
          }, 'Parse personalities response');
          await measure(async () => {
            setPersonalities(processPersonalities(personalitiesData || []));
          }, 'Set personalities state');
        } else {
          await measure(async () => {
            setPersonalities([]);
          }, 'Set empty personalities on error');
        }

        if (chatsRes.ok) {
          const chatsData = await measure(async () => {
            return await chatsRes.json();
          }, 'Parse chats response');
          await measure(async () => {
            setChats(processChats(chatsData || []));
          }, 'Set chats state');
        } else {
          await measure(async () => {
            setChats([]);
          }, 'Set empty chats on error');
        }
      } catch (err) {
        await measure(async () => {
          setError('Failed to load data. Please refresh the page.');
        }, 'Set error state');
      } finally {
        await measure(async () => {
          setLoading(false);
        }, 'Clear loading state');
      }
    }, 'Load app data');
  }, [isWalletConnected, sessionToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const updateChats = useCallback((updater: (chats: Chat[]) => Chat[]) => {
    setChats(updater);
  }, []);

  const updatePersonalities = useCallback((updater: (personalities: Personality[]) => Personality[]) => {
    setPersonalities(updater);
  }, []);

  const addPersonality = useCallback((personality: Personality) => {
    setPersonalities(prev => [personality, ...prev]);
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  }, []);
  const hideToast = useCallback(() => {
    setToastMessage(null);
  }, []);


  return {
    personalities,
    chats,
    loading,
    error,
    toastMessage,
    loadData,
    updateChats,
    showToast,
    hideToast,
    addPersonality,
    updatePersonalities,
    processPersonalities
  };
};











