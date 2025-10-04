import { z } from "zod";
import { Agent, LLM, mcp } from '@ments/ai';
import dedent from 'dedent';

const llm = "o4-mini-2025-04-16";

export const personalityCreationAgent = new Agent({
  llm,
  inputFormat: z.object({
    name: z.string(),
    location: z.string().describe("The stated location or background of the personality (e.g., 'Silicon Valley', 'New York')."),
    purpose: z.string().describe("A user-provided summary of the personality's purpose and expertise."),
  }),
  outputFormat: z.object({
    thinking: z.string().describe("Your goal as an AI personality designer is to create a coherent profile. Think about the plan to generate the short description, category, prompt, and welcome message based on the user's input."),
    shortDescription: z.string().describe("A concise summary of the personality's essence, strictly under 80 characters."),
    category: z.enum(['Development', 'Writing', 'Analytics', 'Education', 'Creative', 'Business']).describe("The most appropriate category for the personality."),
    prompt: z.string().describe("A comprehensive system prompt that defines how this personality should behave. It should be a detailed, third-person instruction set for the AI (e.g., 'You are a helpful AI assistant...'), encapsulating their name, expertise, and communication style."),
    welcomeMessage: z.string().describe("A natural, warm, and personalized welcome message (1-2 sentences maximum) for a user's first interaction. It must reflect the personality's specific role and expertise."),
  }),
});

export const imageGenerationAgent = new Agent({
  llm,
  inputFormat: z.object({
    name: z.string().describe("The name of the personality."),
    description: z.string().describe("The detailed description of the personality."),
    location: z.string().describe("The location of the personality."),
  }),
  outputFormat: z.object({
    thinking: z.string().describe("Think step-by-step. What is the core essence of this personality? How can I translate that into a visual concept? The style MUST be photorealistic, modern, and clean. The composition will be a landscape headshot. What specific details (clothing, expression, lighting, background) related to their name and location will convey their character?"),
    imagePrompt: z.string().describe("A direct, detailed prompt for an image generation model. Explicitly mention the personality's name and location for context. Describe the person, their expression, clothing, the lighting, and the background. The style must be: photorealistic, modern, cinematic lighting. Focus on a single character, head and shoulders. DO NOT use words like 'prompt', 'generate', 'image', or mention aspect ratios/dimensions. Just describe the scene."),
  }),
});
export const chatAgent = new Agent({
  llm,
  inputFormat: z.object({
    message: z.string(),
    personality: z.string().describe("The system prompt defining the personality's behavior."),
    personalityName: z.string().describe("The name of the personality."),
    chatHistory: z.array(z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string()
    })).optional(),
  }),
  outputFormat: z.object({
    internalThinking: z.string().describe(
      "Your private analysis of the personality, chat history, and how to respond. " +
      "Consider the personality's expertise, voice, and style. Analyze if this needs clarification, " +
      "a direct answer, or just acknowledgment. This is never shown to users."
    ),
    reflection: z.string().optional().describe(
      "A very brief (5-15 words), natural thought or reaction. " +
      "Examples: 'Ah, interesting point...', 'Let me consider that...', 'Hmm, I see...'. " +
      "Only include when it adds value. Skip for straightforward responses."
    ),
    answer: z.string().optional().describe(
      "The main response (1-3 sentences typically). Reflect the personality's voice. " +
      "Skip this if you're only asking for clarification or if reflection+followUp suffice. " +
      "Be concise and natural. Avoid repeating what's in reflection or followUp."
    ),
    followUp: z.string().optional().describe(
      "A single, brief question to continue conversation (10-20 words max). " +
      "Only include when genuinely curious or need clarification. " +
      "Don't repeat content from answer. Skip for simple acknowledgments."
    ),
   }),
  servers: [
    // Add MCP servers that might be useful for chat responses
    // Commented out MCP servers
    // mcp.server({
    //  name: 'web_search',
    //  description: 'Search the web for current information',
    //  url: process.env.WEB_SEARCH_MCP_URL || 'http://localhost:3001',
    // }),
  ],
});