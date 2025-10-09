import { useState, useEffect } from 'react';
import { MeasureFunction } from '../types';
import { ethers } from 'ethers';



async function checkMetaMask(): Promise<boolean> {
  if (typeof window.ethereum === 'undefined') {
    console.error('MetaMask is not installed');
    // You might want to show a user-friendly message here
    return false;
  }
  return true;
}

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

  async function connectWallet(): Promise<ethers.Signer | null> {
    if (!await checkMetaMask()) return null;

    try {
      // Request account access
      const accounts = await window.ethereum.request({
        method: 'eth_requestAccounts',
      });
      if (accounts.length === 0) {
        throw new Error('No accounts found');
      }

      // Create provider and signer
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      console.log('Connected address:', await signer.getAddress());
      return signer;
    } catch (error) {
      console.error('Connection failed:', error);
      return null;
    }
  }

  const handleWalletConnect = async () => {
    return measure(async () => {
      const signer = await connectWallet();
      if (signer) {
        const walletAddr = await signer.getAddress();
        const authResponse = await fetch('/api/auth/wallet', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            walletAddress: walletAddr,
          })
        });

        if (authResponse.redirected) {
          window.location.href = authResponse.url;
        }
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







