declare global {
  interface Window {
    ethereum?: any; // Provided by MetaMask wallet
    SERVER_DATA?: { [key: string]: any }; // Injected by the server
  }
}
