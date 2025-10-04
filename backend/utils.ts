import { db } from './db';
import { DEFAULT_IMAGE_URL } from "./constants";
import { measure } from "@ments/utils";

export const isValidPersonalityId = (id: any): id is string => {
  return typeof id === 'string' && id.length > 0;
};

export const isValidChatId = (id: any): id is string => {
  return typeof id === 'string' && id.length > 0;
};


export const getUserSession = async (req: Request) => {
  const url = new URL(req.url);
  let sessionToken = req.headers.get('x-session-token') || req.headers.get('authorization')?.replace('Bearer ', '');

  // Fallback to query param for EventSource which doesn't support headers
  if (!sessionToken) {
    sessionToken = url.searchParams.get('token');
  }

  if (!sessionToken) return null;

  const session = await db.wallet_sessions.findOne({
    session_token: sessionToken,
    expires_at: { $gt: new Date() }
  });

  return session;
};
export const validateInput = (input: any, field: string, maxLength?: number): string | null => {
  if (!input || typeof input !== 'string' || input.trim().length === 0) {
    return `${field} is required`;
  }
  if (maxLength && input.length > maxLength) {
    return `${field} must be ${maxLength} characters or less`;
  }
  return null;
};


export const errorResponse = (message: string, status: number = 400) => {
  console.error("errorResponse", message)
  return Response.json({ error: message }, { status });
};

export const getServerData = async (req: Request, logoPath: string) => {
  const baseData = {
    apiUrl: process.env.NODE_ENV === 'development' ? 'http://localhost:3000' : 'https://aichars.fun',
    logoPath
  };

  const url = new URL(req.url);
  const sessionToken = url.searchParams.get('token');

  if (sessionToken) {
    const session = await db.wallet_sessions.findOne({
      session_token: sessionToken,
      expires_at: { $gt: new Date() }
    });

    if (session) {
      return {
        ...baseData,
        sessionToken,
        walletAddress: session.wallet_address,
        isAuthenticated: true
      };
    }
  }

  return {
      ...baseData,
      isAuthenticated: false
  };
};

export { DEFAULT_IMAGE_URL }

export { measure }