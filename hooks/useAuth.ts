import { useState, useEffect } from 'react';
import { MeasureFunction } from '../types';

export const useAuth = (measure: MeasureFunction) => {
  const [isWalletConnected, setIsWalletConnected] = useState(false);
  const [walletAddress, setWalletAddress] = useState<string>('');
  const [sessionToken, setSessionToken] = useState<string>('');
  const [isAnonymous, setIsAnonymous] = useState(false);

  useEffect(() => {
    const restoreSession = async () => {
      // Check for session from server data first
      if (typeof window !== 'undefined' && window.SERVER_DATA) {
        const { sessionToken: serverSessionToken, walletAddress: serverWalletAddress, isAuthenticated } = window.SERVER_DATA;
        if (isAuthenticated && serverSessionToken && serverWalletAddress) {
          // Clean up URL if it has token parameter
          const url = new URL(window.location.href);
          if (url.searchParams.has('token')) {
            url.search_params.delete('token');
            window.history.replaceState({}, document.title, url.toString());
          }

          // Set session from server data
          localStorage.setItem('walletAddress', serverWalletAddress);
          localStorage.setItem('sessionToken', serverSessionToken);
          setWalletAddress(serverWalletAddress);
          setSessionToken(serverSessionToken);
          setIsWalletConnected(true);
          return;
        }
      }

      // Fallback to localStorage if no server session
      const localToken = localStorage.getItem('sessionToken');
      if (localToken) {
        try {
          const res = await fetch('/api/auth/session', {
            headers: { 'Authorization': `Bearer ${localToken}` }
          });
          if (res.ok) {
            const data = await res.json();
            if (data.isAuthenticated) {
              localStorage.setItem('walletAddress', data.walletAddress);
              localStorage.setItem('sessionToken', data.sessionToken);
              setWalletAddress(data.walletAddress);
              setSessionToken(data.sessionToken);
              setIsWalletConnected(true);
              return;
            }
          }
        } catch (error) {
          console.error('Failed to restore session:', error);
        }
      }

      // Check for token in URL
      const url = new URL(window.location.href);
      const urlToken = url.searchParams.get('token');
      if (urlToken) {
        try {
          const res = await fetch('/api/auth/session', {
            headers: { 'Authorization': `Bearer ${urlToken}` }
          });
          if (res.ok) {
            const data = await res.json();
            if (data.isAuthenticated) {
              localStorage.setItem('walletAddress', data.walletAddress);
              localStorage.setItem('sessionToken', data.sessionToken);
              setWalletAddress(data.walletAddress);
              setSessionToken(data.sessionToken);
              setIsWalletConnected(true);

              // Clean up URL
              url.searchParams.delete('token');
              window.history.replaceState({}, document.title, url.toString());
              return;
            }
          }
        } catch (error) {
          console.error('Failed to restore session from URL token:', error);
        }
      }
    };

    restoreSession();
  }, []);

  const handleSignOut = async () => {
    return measure(async () => {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ walletAddress })
        });
      } finally {
        localStorage.removeItem('walletAddress');
        localStorage.removeItem('sessionToken');
        setIsWalletConnected(false);
        setWalletAddress('');
        setSessionToken('');
        setIsAnonymous(false);
        window.location.href = '/'; // Full page reload to clear state
      }
    }, 'handleSignOut');
  };

  const handleWalletConnect = async () => {
    return measure(async () => {
      try {
        if (typeof window !== 'undefined' && window.solana && window.solana.isPhantom) {
          const response = await window.solana.connect();
          const walletAddr = response.publicKey.toString();
          const message = `Sign this message to authenticate with aichars.fun: ${Date.now()}`;
          const encodedMessage = new TextEncoder().encode(message);
          const signedMessage = await window.solana.signMessage(encodedMessage, 'utf8');
          const authResponse = await fetch('/api/auth/wallet', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              walletAddress: walletAddr,
              signature: Array.from(signedMessage.signature),
              message: message
            })
          });
          if (authResponse.redirected) {
            window.location.href = authResponse.url;
          }
        } else {
          throw new Error('Please install Phantom wallet to continue');
        }
      } catch (error) {
        throw error;
      }
    }, 'handleWalletConnect');
  };
  const handleAnonymousConnect = () => {
    return measure(async () => {
      try {
        const authResponse = await fetch('/api/auth/anonymous', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });

        if (authResponse.ok && authResponse.redirected) {
          window.location.href = authResponse.url;
        } else {
          const errorText = await authResponse.text();
          console.error('Anonymous connect failed:', errorText);
        }
      } catch (error) {
        console.error('Failed to connect anonymously:', error);
      }
    }, 'handleAnonymousConnect');
  };


  return {
    isWalletConnected,
    walletAddress,
    sessionToken,
    isAnonymous,
    handleSignOut,
    handleWalletConnect,
    handleAnonymousConnect
  };
};







