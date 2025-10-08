import { Keypair, PublicKey } from "@solana/web3.js";
import { ProgressUpdate } from '@ments/ai';
import dedent from 'dedent';
import nacl from "tweetnacl";
import { db, derivedData } from '../db';
import {
  personalityCreationAgent,
  imageGenerationAgent,
  chatAgent
} from '../ai/agents';
import {
  generateImageAsync,
  handlePersonalityImage
} from '../services/imageService';
import { generateAnonymousUser } from '../services/authService';
import {
  errorResponse,
  validateInput,
  isValidPersonalityId,
  getUserSession,
  isValidChatId,
  MeasureFunction
} from '../utils';
import { AugmentedMessage } from "../db/schemas.types";

// Serialization helpers to convert database objects to plain JSON
function serializePersonality(personality: any) {
  return {
    id: personality.id,
    name: personality.name,
    shortDescription: personality.shortDescription,
    category: personality.category,
    isPublic: personality.isPublic,
    creator: personality.creator,
    prompt: personality.prompt,
    welcomeMessage: personality.welcomeMessage,
    location: personality.location,
    created_at: personality.created_at instanceof Date
      ? personality.created_at.toISOString()
      : personality.created_at,
    // Don't include imageBlob in API responses - it's served via separate endpoint
    chatCount: 0, // Will be set separately,
    primaryWallet: personality.wallets && personality.wallets.find().length > 0 ? personality.wallets.find()[0].publicKey : null,
    imageJobStatus: personality.image_jobs?.find({ $sortBy: 'created_at:desc' })[0]?.status ?? 'pending'
  };
}

function serializeChat(chat: any) {
  return {
    id: chat.id,
    title: chat.title,
    lastMessage: chat.lastMessage,
    timestamp: chat.timestamp instanceof Date
      ? chat.timestamp.toISOString()
      : chat.timestamp,
    personalityId: chat.personalityId,
    personalityName: '', // Will be set separately
    messageCount: 0 // Will be set separately
  };
}

function serializeMessage(message: any) {
  return {
    id: message.id,
    content: message.content,
    isUser: Boolean(message.isUser),
    timestamp: message.timestamp instanceof Date
      ? message.timestamp.toISOString()
      : message.timestamp,
    isStreaming: Boolean(message.isStreaming ?? false),
    isWelcome: Boolean(message.isWelcome || false),
    messageType: message.messageType || 'message',
    relatedMessageId: message.relatedMessageId || null
  };
}


export async function handleApiRequest(req: Request, measure: MeasureFunction) {
  const url = new URL(req.url);
  const path = url.pathname;

  // Serve personality images
  if (req.method === 'GET' && path.startsWith('/api/personality-image/')) {
    return handlePersonalityImage(req, measure, path);
  }

  // Get session data
  if (req.method === 'GET' && path === '/api/auth/session') {
    try {
      const userSession = await getUserSession(req);
      if (userSession) {
        return Response.json({
          walletAddress: userSession.wallet_address,
          sessionToken: userSession.session_token,
          isAuthenticated: true,
        });
      } else {
        return Response.json({ isAuthenticated: false });
      }
    } catch (error) {
      return errorResponse('Failed to fetch session', 500);
    }
  }

  // Get all personalities
  if (req.method === 'GET' && path === '/api/personalities') {
    try {
      const personalities = await measure(async () => {
        return db.personalities.find({});
      }, 'Fetch all personalities for discovery page');

      // Sort by created_at descending in JavaScript since SatiDB might not support orderBy
      personalities.sort((a, b) => {
        const aTime = new Date(a.created_at).getTime();
        const bTime = new Date(b.created_at).getTime();
        return bTime - aTime;
      });

      const personalitiesWithChatCount = personalities.map(p => {
        const serialized = serializePersonality(p);
        serialized.chatCount = derivedData.personalityChatCounts.get(p.id) || 0;
        return serialized;
      });
      return Response.json(personalitiesWithChatCount);
    } catch (error) {
      return errorResponse('Failed to fetch personalities', 500);
    }
  }

  // Get all chats
  if (req.method === 'GET' && path === '/api/chats') {
    try {
      const personalities = await measure(() => db.personalities.find({}), 'Fetch personalities for chat metadata');
      const personalitiesMap = new Map(personalities.map(p => [p.id, p]));

      const userSession = await getUserSession(req);
      // Allow anonymous users to see empty chats list
      const userWallet = userSession?.wallet_address || 'anonymous';

      const chats = await measure(async () => {
        if (!userSession) return []; // Return empty array for anonymous users
        return db.chats.find({ userWallet: userSession.wallet_address });
      }, 'Fetch all chats for sidebar');

      // Sort by timestamp descending in JavaScript
      chats.sort((a, b) => {
        const aTime = new Date(a.timestamp).getTime();
        const bTime = new Date(b.timestamp).getTime();
        return bTime - aTime;
      });

      const chatsWithMetadata = chats
        .filter(chat => chat.personalityId && personalitiesMap.has(chat.personalityId)) // Don't return chats with deleted personalities
        .map(chat => {
          const serialized = serializeChat(chat);
          const personality = personalitiesMap.get(chat.personalityId);
          serialized.personalityName = personality?.name || 'Unknown';
          serialized.messageCount = derivedData.chatMessageCounts.get(chat.id) || 0;

          // Get last message for this chat
          try {
            const messages = chat.messages?.find({ $sortBy: 'timestamp:desc' }) || [];
            const lastMessage = messages.find(
              (m) => (m.messageType === 'message' || !m.messageType) && m.content && m.content.trim()
            );
            serialized.lastMessage = lastMessage?.content || chat.lastMessage || '';
          } catch (err) {
            serialized.lastMessage = chat.lastMessage || '';
          }
          return serialized;
        });
      return Response.json(chatsWithMetadata);
    } catch (error) {
      return errorResponse('Failed to fetch chats', 500);
    }
  }

  // Get a single personality
  if (req.method === 'GET' && path.startsWith('/api/personality/')) {
    const personalityId = path.split('/')[3];
    try {
      const personality = await measure(async () => {
        return db.personalities.get({ id: personalityId });
      }, `Get single personality data: ${personalityId}`);

      if (personality) {
        const serialized = serializePersonality(personality);
        serialized.chatCount = derivedData.personalityChatCounts.get(personality.id) || 0;
        return Response.json(serialized);
      } else {
        return errorResponse(`Personality with ID ${personalityId} not found`, 404);
      }
    } catch (error) {
      return errorResponse('Failed to fetch personality', 500);
    }
  }

  // Create a new personality
  if (req.method === 'POST' && path === '/api/personalities') {
    try {
      const userSession = await getUserSession(req);
      if (!userSession) {
        return errorResponse('Authentication required', 401);
      }

      const data = await req.json();
      const { name, location, purpose } = data;

      let error = validateInput(name, 'Name', 100)
        || validateInput(location, 'Location', 100)
        || validateInput(purpose, 'Purpose', 1000);
      if (error) return errorResponse(error, 400);

      const personalityDetails = await measure(async () => {
        return await personalityCreationAgent.run({
          name,
          location,
          purpose,
        }, null);
      }, `Generate personality details for ${name}`);

      const newPersonality = {
        name,
        location,
        shortDescription: personalityDetails.shortDescription,
        category: personalityDetails.category,
        isPublic: true,
        creator: data.creator || 'Anonymous',
        prompt: personalityDetails.prompt,
        welcomeMessage: personalityDetails.welcomeMessage,
      };

      const personality = await measure(async () => {
        return db.personalities.insert(newPersonality);
      }, `Insert new personality (${name})`);

      const keypair = Keypair.generate();
      await measure(async () => {
        return personality.wallets.push({
          publicKey: keypair.publicKey.toString(),
          privateKey: JSON.stringify(Array.from(keypair.secretKey)),
        });
      }, `Create wallet for personality ${personality.id}`);

      return Response.json(serializePersonality(personality));
    } catch (err) {
      return errorResponse(`Failed to create personality: ${err instanceof Error ? err.message : 'Unknown error'}`, 500);
    }
  }

  // Create new chat
  if (req.method === 'POST' && path === '/api/chat/create') {
    try {
      const { personalityId } = await req.json();

      if (!personalityId) return errorResponse('Personality ID is required', 400);
      if (!isValidPersonalityId(personalityId)) return errorResponse('Invalid personality ID format', 400);

      const userSession = await getUserSession(req);
      if (!userSession) return errorResponse('User session required', 401);
      const personality = await measure(async () => {
        return db.personalities.get({ id: personalityId });
      }, `Get personality for chat creation: ${personalityId}`);
      if (!personality) return errorResponse('Personality not found', 404);

      // Check if an empty chat already exists for this user and personality
      const existingChats = await measure(async () => {
        return db.chats.find({
          userWallet: userSession.wallet_address,
          personalityId: personalityId
        });
      }, `Find existing chats for user with personality ${personalityId}`);

    // Find chats that have no real messages from users (only welcome message or no messages)
    let emptyChat = null;
    await measure(async () => {
      for (const chat of existingChats) {
        const messages = chat.messages?.find({}) || [];
        // Check if chat has no messages or only has welcome/system messages
        const userMessages = messages.filter(m => m.isUser && m.content && m.content.trim());
        if (userMessages.length === 0) {
          emptyChat = chat;
          break;
        }
      }
    }, `Find empty chat for user with personality ${personalityId}`);

      if (emptyChat) {
        return Response.json({
          chatId: emptyChat.id,
          isExisting: true,
          personality: serializePersonality(personality)
        });
      }

      const newChat = await measure(async () => {
        return personality.chats.push({
          title: `Chat with ${personality.name}`,
          lastMessage: personality.welcomeMessage,
          timestamp: new Date(),
          userWallet: userSession.wallet_address
        });
      }, `Create new chat for personality ${personalityId}`);


      derivedData.chatMessageCounts.set(newChat.id, 1);
      const currentPersonalityChats = derivedData.personalityChatCounts.get(personalityId) || 0;
      derivedData.personalityChatCounts.set(personalityId, currentPersonalityChats + 1);

      // Update derived data for user chats
      if (!derivedData.userChatIds.has(userSession.wallet_address)) {
        derivedData.userChatIds.set(userSession.wallet_address, new Set());
      }
      derivedData.userChatIds.get(userSession.wallet_address)!.add(newChat.id);

      return Response.json({ chatId: newChat.id, isExisting: false, personality: serializePersonality(personality) });
    } catch (err) {
      return errorResponse('Failed to create chat ' + err.toString(), 500);
    }
  }
  if (req.method === 'GET' && path.startsWith('/api/chat/') && !path.includes('/stream') && !path.includes('/listen') && !path.includes('/events')) {
    const chatIdParam = path.split('/')[3];
    if (!chatIdParam || chatIdParam === 'create' || !isValidChatId(chatIdParam)) {
      return errorResponse('Chat ID is required', 400);
    }

    try {
      const chat = await measure(async () => {
        // Allow any user to fetch chat details, but we'll secure the personality access
        return db.chats.get({ id: chatIdParam })
      }, `Get chat data for messages: ${chatIdParam}`);

      if (!chat) {
        return errorResponse('Chat not found', 404);
      }

      if (!chat.personalityId) {
        return errorResponse('Chat not found', 404);
      }

      const personality = await measure(async () => {
        return chat.personality ? chat.personality() : null;
      }, `Get personality for chat: ${chatIdParam}`);

      const messages = chat.messages.find({}).filter(m => {
        // Keep all messages with content, including the welcome message.
        return m.content && m.content.trim().length > 0;
      });

      const allMessages = await measure(async () => {
        return messages.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      }, `Fetch all miessages for chat ${chatIdParam} (${messages.length} messages)`);

      // We want to show the multi-part responses, but not old 'thinking' messages.
      const messagesToReturn = allMessages
        .filter(m => m.messageType !== 'thinking') // Filter out old thinking messages
        .slice(-100) // Keep history bounded
        .map(serializeMessage);

      return Response.json({
        messages: messagesToReturn,
        thinkingMessages: [], // Deprecated, send empty array for compatibility
        personality: personality ? serializePersonality(personality) : null,
      });
    } catch (error) {
      return errorResponse('Failed to fetch messages', 500);
    }
  }

  // Wallet authentication
  if (req.method === 'POST' && path === '/api/auth/anonymous') {
    try {
        const walletAddress = await generateAnonymousUser();
        const sessionToken = Math.random().toString(36).substring(2, 15);
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

        await measure(async () => {
            return db.wallet_sessions.insert({
                wallet_address: walletAddress,
                session_token: sessionToken,
                expires_at: expiresAt
            });
        }, `Create anonymous session for ${walletAddress}`);

        return new Response(null, {
        status: 302,
        headers: {
          'Location': `/?token=${sessionToken}`,
        },
      });
    } catch (error) {
        return errorResponse('Anonymous authentication failed', 500);
    }
  }

  if (req.method === 'POST' && path === '/api/auth/wallet') {
    try {
      const { walletAddress, signature, message } = await req.json();
      if (!walletAddress || !signature || !message) {
        return errorResponse('Wallet address, signature, and message are required', 401);
      }

      // Verify message structure and timestamp
      if (!message.startsWith('Sign this message to authenticate with aichars.fun:')) {
        return errorResponse('Invalid message format', 401);
      }
      const timestamp = parseInt(message.split(': ')[2], 10);
      if (Date.now() - timestamp > 5 * 60 * 1000) { // 5 minute tolerance
        return errorResponse('Signature expired', 401);
      }

      // Verify signature
      const messageBytes = new TextEncoder().encode(message);
      const publicKeyBytes = new PublicKey(walletAddress).toBytes();
      const signatureBytes = new Uint8Array(signature);

      const verified = nacl.sign.detached.verify(messageBytes, signatureBytes, publicKeyBytes);

      if (!verified) {
        return errorResponse('Invalid signature', 401);
      }

      const sessionToken = Math.random().toString(36).substring(2, 15);
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

      await measure(async () => {
        const existingSessions = db.wallet_sessions.find({ wallet_address: walletAddress });
        for (const session of existingSessions) {
          db.wallet_sessions.delete(session.id);
        }
      }, `Delete existing sessions for ${walletAddress}`);

      await measure(async () => {
        return db.wallet_sessions.insert({
          wallet_address: walletAddress,
          session_token: sessionToken,
          expires_at: expiresAt
        });
      }, `Create wallet session for ${walletAddress}`);

      return Response.json({
        walletAddress: walletAddress,
        sessionToken: sessionToken,
        isAuthenticated: true,
      });
    } catch (error) {
      return errorResponse('Authentication failed', 500);
    }
  }

  // Logout
  if (req.method === 'POST' && path === '/api/auth/logout') {
    const { walletAddress } = await req.json();
    await measure(async () => {
      const sessions = db.wallet_sessions.find({ wallet_address: walletAddress });
      for (const session of sessions) {
        db.wallet_sessions.delete(session.id);
      }
    }, `Delete wallet session for ${walletAddress}`);
    return Response.json({ success: true });
  }

  if (req.method === 'POST' && path === '/api/chat/send') {
    try {
      const { personalityId, message, chatId } = await req.json();
      if (!personalityId || !message || !chatId) return errorResponse('Personality ID, message, and chat ID are required', 400);

      const userSession = await getUserSession(req);
      if (!userSession) return errorResponse('Authentication required', 401);

      const personality = await measure(() => db.personalities.get({ id: personalityId }), `Get personality for send: ${personalityId}`);
      if (!personality) return errorResponse('Personality not found', 404);

      const chat = await measure(() => db.chats.get({ id: chatId }), `Get chat for send: ${chatId}`);
      if (!chat) return errorResponse('Chat not found', 404);

      if (chat.userWallet !== userSession.wallet_address) return errorResponse('Forbidden', 403);

      // Add user message
      const userMessage = await measure(() => chat.messages.push({
        content: message,
        isUser: true,
        messageType: 'message',
        timestamp: new Date(),
      }), `Store user message in chat ${chatId}`);

      // Process AI response asynchronously
      processAIResponse(chat, personality, message, measure);

      return Response.json({ success: true });

    } catch (err) {
      return errorResponse('Failed to send message: ' + (err instanceof Error ? err.message : 'Unknown error'), 500);
    }
  }
  // New event stream endpoint using db subscriptions
  if (req.method === 'GET' && path.startsWith('/api/chat/events/')) {
    const chatId = path.split('/')[4];
    if (!isValidChatId(chatId)) return errorResponse('Invalid Chat ID', 400);
    // Get the current user session to filter out their own messages
    const userSession = await getUserSession(req);

    // Verify chat exists
    const chat = await measure(() => db.chats.get({ id: chatId }), `Get chat for events: ${chatId}`);
    if (!chat) return errorResponse('Chat not found', 404);

    const personality = await measure(() => chat.personality ? chat.personality() : null, `Get personality for chat events: ${chatId}`);
    if (!personality) return errorResponse('Personality not found', 404);

    const stream = new ReadableStream({
      async start(controller) {
        const send = (data: any) => {
          try {
            controller.enqueue(`data: ${JSON.stringify(data)}\n\n`);
          } catch (e) { /* client disconnected */ }
        };

        let closed = false;

        // Check for any currently streaming messages
        const streamingMessages = await measure(() => {
          return chat.messages.find({ isStreaming: true });
        }, `Check streaming messages for chat ${chatId}`);

        // Send typing events for any streaming messages
        if (streamingMessages.length > 0) {
          send({ type: 'typing', personalityName: personality.name });
        }

        // Subscribe to message inserts
        const insertHandler = (message: AugmentedMessage) => {
          if (closed || message.chatId !== chatId) return;

          // Handle user messages - but don't send to the user who sent it
          if (message.isUser) {
            // Only send user messages to other viewers (for shared chats)
            if (!userSession || chat.userWallet !== userSession.wallet_address) {
              send({ type: 'bubble', bubble: { type: 'message', content: message.content, isUser: true } });
            }
          } else if (message.isStreaming && !message.content) {
            // New AI message placeholder - send typing
            send({ type: 'typing', personalityName: personality.name });
          }
          // A fully-formed AI message was inserted directly by the backend
          else if (!message.isUser && !message.isStreaming && message.content) {
            send({
              type: 'bubble',
              bubble: { type: message.messageType || 'message', content: message.content }
            });
          }
        };

        // Subscribe to message updates
        const updateHandler = (message: AugmentedMessage) => {
          if (closed || message.chatId !== chatId) return;

          // AI message was updated with content
          if (!message.isUser && message.content && !message.isStreaming) {
            send({
              type: 'bubble',
              bubble: {
                type: message.messageType || 'message',
                content: message.content
              }
            });

            // Check if there are more streaming messages
          }
        };
        const chatUpdateHandler = (updatedChat: any) => {
          if (closed || updatedChat.id !== chatId) return;
          // This event signifies that a multi-bubble response is fully complete.
          send({ type: 'stream_end' });
        };


        db.messages.subscribe('insert', insertHandler);
        db.messages.subscribe('update', updateHandler);
        db.chats.subscribe('update', chatUpdateHandler);

        // Cleanup on disconnect
        req.signal.addEventListener('abort', () => {
          closed = true;
          db.messages.unsubscribe('insert', insertHandler);
          db.messages.unsubscribe('update', updateHandler);
          db.chats.unsubscribe('update', chatUpdateHandler);
        });

        if (chat.messages.find({}).length === 0) {
          await measure(async () => {
            const placeholder = await chat.messages.push({
              content: '',
              isUser: false,
              messageType: 'message',
              isWelcome: true,
              isStreaming: true,
              timestamp: new Date()
            });

            const typingDelay = 800 + Math.random() * 2200; // 0.8-3 seconds
            await new Promise(resolve => setTimeout(resolve, typingDelay));

            if (placeholder) {
              await placeholder.update({ content: personality.welcomeMessage, isStreaming: false });
              await chat.update({ lastMessage: personality.welcomeMessage, timestamp: new Date() });
            }
          }, `Create welcome message for chat ${chat.id}`);
        }
      }
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      }
    });
  }

}

// Process AI response in background
async function processAIResponse(chat: any, personality: any, message: string, measure: MeasureFunction) {
  try {
    // Create streaming indicator immediately to show typing
    const initialTypingIndicator = await measure(async () => {
      return chat.messages.push({
        content: '',
        isUser: false,
        messageType: 'message',
        timestamp: new Date(),
        isStreaming: true,
      });
    }, `Create initial typing indicator for chat ${chat.id}`);

    const allMessages = await measure(async () => {
      return chat.messages.find({}).filter(m => m.content && m.content.trim().length > 0);
    }, `Get all messages for chat ${chat.id}`);

    const chatHistory = await measure(async () => {
      allMessages.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
      const contextMessages = allMessages.slice(-10);
      return contextMessages.map(m => ({
        content: m.content,
        role: m.isUser ? 'user' : 'assistant',
      }));
    }, `Get chat history for context (${chat.id})`);

    const result = await chatAgent.run({
      message,
      personality: personality.prompt,
      personalityName: personality.name,
      chatHistory
    });

    if (initialTypingIndicator) await initialTypingIndicator.delete();

    const bubbles = [
      result.reflection ? { type: 'reflection', content: result.reflection } : null,
      result.answer ? { type: 'answer', content: result.answer } : null,
      result.followUp ? { type: 'followUp', content: result.followUp } : null
    ].filter((b): b is { type: string; content: string } => b !== null && b.content?.trim() !== '');

    if (bubbles.length === 0) {
      bubbles.push({ type: 'answer', content: 'I understand.' });
    }

    if (bubbles.length > 0) {
      for (let i = 0; i < bubbles.length; i++) {
        const bubble = bubbles[i];

        // Create typing indicator before each bubble (but not for the first one as we already showed typing)
        if (i > 0) {
          const typingIndicator = await chat.messages.push({
            content: '',
            isUser: false,
            messageType: bubble.type as any,
            timestamp: new Date(),
            isStreaming: true,
          });

          const typingDelay = 800 + Math.random() * 2200; // 0.8-3 seconds
          await new Promise(resolve => setTimeout(resolve, typingDelay));

          // Remove typing indicator
          if (typingIndicator) await typingIndicator.delete();
        }

        // Insert the actual bubble message
        await chat.messages.push({
          content: bubble.content,
          isUser: false,
          messageType: bubble.type as any,
          timestamp: new Date()
        });

        // Add delay after showing the bubble (except for the last one)
        if (i < bubbles.length - 1) {
          const postBubbleDelay = 300 + Math.random() * 700; // 0.3-1 second
          await new Promise(resolve => setTimeout(resolve, postBubbleDelay));
        }
      }

    }

    // Update chat with last message
    const lastBubble = bubbles.slice().reverse().find(b => b.type === 'answer' || b.type === 'followUp');
    if (lastBubble) {
      await chat.update({ lastMessage: lastBubble.content, timestamp: new Date() });
    }

  } catch (error) {
    console.error('Error during AI processing:', error);
    const fallbackResponse = `I apologize, but I'm experiencing some technical difficulties right now. Please try sending your message again.`;
    await chat.messages.push({
      content: fallbackResponse,
      isStreaming: false,
      messageType: 'message',
      isUser: false,
      timestamp: new Date()
    });
    await chat.update({ lastMessage: fallbackResponse, timestamp: new Date() });
  }
}