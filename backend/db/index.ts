import path from "path";
import { SatiDB } from "@ments/db";
import {
  PersonalitySchema,
  ChatSchema,
  MessageSchema,
  WalletSchema,
  WalletSessionSchema,
  ImageGenerationJobSchema,
  tables,
} from './schemas';

import type { DB } from "./schemas.types";
import { measure } from "@ments/utils";

// Initialize database
const dbPath = path.join(process.cwd(), process.env.DB_PATH);

export const db: DB = new SatiDB(dbPath, tables);

// In-memory derived data
export const derivedData = {
  chatMessageCounts: new Map<string, number>(),
  personalityChatCounts: new Map<string, number>(),
  userChatIds: new Map<string, Set<string>>(),
};

// Initialize derived data on server start
export const initializeDerivedData = () => {
  measure(async (measure) => {
    // Efficiently count messages per chat by fetching all messages once
    const allMessages = await measure(async () => {
      return db.messages.find();
    }, 'Fetch all messages for initialization');

    const chatMessageCounts = await measure(async () => {
      const counts = new Map<string, number>();
      for (const message of allMessages) {
        if (message.chatId) {
          counts.set(message.chatId, (counts.get(message.chatId) || 0) + 1);
        }
      }
      return counts;
    }, 'Count messages per chat');
    derivedData.chatMessageCounts = chatMessageCounts;

    // Efficiently count chats per personality by fetching all chats once
    const allChats = await measure(async () => {
      return db.chats.find();
    }, 'Fetch all chats for initialization');

    const personalityChatCounts = await measure(async () => {
      const counts = new Map<string, number>();
      for (const chat of allChats) {
        if (chat.personalityId) {
          counts.set(chat.personalityId, (counts.get(chat.personalityId) || 0) + 1);
        }
        // Ensure every chat has an entry in the message count map, even if it's 0.
        if (!derivedData.chatMessageCounts.has(chat.id)) {
          derivedData.chatMessageCounts.set(chat.id, 0);
        }
        // Track user chats
        if (chat.userWallet) {
          if (!derivedData.userChatIds.has(chat.userWallet)) {
            derivedData.userChatIds.set(chat.userWallet, new Set());
          }
          derivedData.userChatIds.get(chat.userWallet)!.add(chat.id);
        }
      }
      return counts;
    }, 'Count chats per personality and track user chats');
    derivedData.personalityChatCounts = personalityChatCounts;

    await measure(async () => {
      console.log(`Initialized derived data:
        ${derivedData.chatMessageCounts.size} chat message counts,
        ${derivedData.personalityChatCounts.size} personality chat counts,
        ${derivedData.userChatIds.size} users with chats`
      );
    }, 'Log initialization summary');
  }, 'Initialize derived data');
};

// Subscribe to database changes to update derived data
db.messages.subscribe('insert', (message) => {
  try {
    if (message.chatId) {
      const current = derivedData.chatMessageCounts.get(message.chatId) || 0;
      derivedData.chatMessageCounts.set(message.chatId, current + 1);
    }
  } catch (error) {
    // Error will be handled by the subscription mechanism
  }
});
db.messages.subscribe('delete', (message) => {
  try {
    if (message.chatId) {
      const current = derivedData.chatMessageCounts.get(message.chatId) || 0;
      derivedData.chatMessageCounts.set(message.chatId, Math.max(0, current - 1));
    }
  } catch (error) { }
});
db.chats.subscribe('delete', (chat) => {
  if (chat.personalityId) {
    const current = derivedData.personalityChatCounts.get(chat.personalityId) || 0;
    derivedData.personalityChatCounts.set(chat.personalityId, Math.max(0, current - 1));
  }
});



db.chats.subscribe('insert', (chat) => {
  if (chat.personalityId) {
    const current = derivedData.personalityChatCounts.get(chat.personalityId) || 0;
    derivedData.personalityChatCounts.set(chat.personalityId, current + 1);
  }
  if (chat.userWallet) {
    if (!derivedData.userChatIds.has(chat.userWallet)) {
      derivedData.userChatIds.set(chat.userWallet, new Set());
    }
    derivedData.userChatIds.get(chat.userWallet)!.add(chat.id);
  }
});

export const getUserByWalletAddress = async (walletAddress: string) => {
    return db.wallets.findOne({ publicKey: walletAddress });
};

export const createUser = async (walletAddress: string, secretKey?: Uint8Array) => {
    const newUser = {
        publicKey: walletAddress,
        privateKey: secretKey ? Buffer.from(secretKey).toString('hex') : ''
    };
    await db.wallets.insert(newUser);
    return newUser;
};










