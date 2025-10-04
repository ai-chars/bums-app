export interface Personality {
  id: string;
  name: string;
  shortDescription: string;
  category: string;
  isPublic: boolean;
  creator: string;
  prompt: string;
  welcomeMessage: string;
  location?: string;
  created_at: string | Date;
  chatCount?: number;
  imageJobStatus?: 'pending' | 'generating' | 'completed' | 'failed' | null;
  primaryWallet?: string | null;
}

export interface Chat {
  id: string;
  title: string;
  lastMessage?: string;
  timestamp: string | Date;
  personalityId: string;
  personalityName?: string;
  userWallet?: string;
  messageCount?: number;
}

export interface Message {
  id?: string;
  content: string;
  isUser: boolean;
  timestamp: Date;
  isStreaming?: boolean;
  isWelcome?: boolean;
  messageType?: 'message' | 'thinking' | 'reflection' | 'answer' | 'followUp' | 'typing';
  relatedMessageId?: string | null;
}

export interface WalletSession {
  wallet_address: string;
  session_token: string;
  created_at: Date;
  expires_at: Date;
}

export interface MeasureContext {
  idChain?: string[];
  level?: number;
  parentAction?: string;
}

export type MeasureFunction = <T>(fn: (measure?: MeasureFunction) => Promise<T> | T, action: string, context?: MeasureContext) => Promise<T> | T;
export { measure } from "@ments/utils";







