import { z } from "zod";

export const PersonalitySchema = z.object({
  name: z.string(),
  shortDescription: z.string(),
  imageBlob: z.instanceof(Buffer).optional(),
  category: z.string(),
  isPublic: z.boolean().default(true),
  creator: z.string().default('Anonymous'),
  prompt: z.string(),
  created_at: z.date().default(() => new Date()),
  location: z.string().optional(),
  chats: z.lazy(() => z.array(ChatSchema)).optional(),
  wallets: z.lazy(() => z.array(WalletSchema)).optional(),
  image_jobs: z.lazy(() => z.array(ImageGenerationJobSchema)).optional(),
  welcomeMessage: z.string(),
});

export const ChatSchema = z.object({
  title: z.string(),
  lastMessage: z.string().optional(),
  timestamp: z.date().default(() => new Date()),
  personality: z.lazy(() => PersonalitySchema).optional(),
  userWallet: z.string().optional(),
  messages: z.lazy(() => z.array(MessageSchema)).optional(),
});

export const MessageSchema = z.object({
  relatedMessageId: z.string().optional(),
  content: z.string(),
  isUser: z.boolean(),
  timestamp: z.date().default(() => new Date()),
  isStreaming: z.boolean().default(false),
  isWelcome: z.boolean().default(false),
  messageType: z.enum(['message', 'thinking', 'reflection', 'answer', 'followUp']).default('message'),
  chat: z.lazy(() => ChatSchema).optional(),
});

export const WalletSchema = z.object({
  personality: z.lazy(() => PersonalitySchema).optional(),
  publicKey: z.string(),
  privateKey: z.string(),
});

export const WalletSessionSchema = z.object({
  wallet_address: z.string(),
  session_token: z.string(),
  created_at: z.date().default(() => new Date()),
  expires_at: z.date().default(() => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)), // 7 days
});

export const ImageGenerationJobSchema = z.object({
  personality: z.lazy(() => PersonalitySchema).optional(),
  status: z.enum(['pending', 'generating', 'completed', 'failed']),
  created_at: z.date().default(() => new Date()),
});

export const tables = {
  personalities: PersonalitySchema,
  chats: ChatSchema,
  messages: MessageSchema,
  wallets: WalletSchema,
  wallet_sessions: WalletSessionSchema,
  image_jobs: ImageGenerationJobSchema,
};