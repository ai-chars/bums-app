declare global {
  interface Window {
    solana?: any; // Provided by Phantom wallet
    SERVER_DATA?: { [key: string]: any }; // Injected by the server
  }
}
