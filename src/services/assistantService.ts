import api from "./api";

export interface AssistantAnswer {
  answer: string;
}

/**
 * Asks the Operations assistant (an n8n AI agent with read-only tools).
 * The service keeps the conversation per user and conversation ID.
 */
export async function askAssistant(message: string, conversationId: string): Promise<string> {
  // The agent may call several tools before it answers; the service waits up to 120 s.
  const { data } = await api.post<AssistantAnswer>(
    "/api/assistant/chat",
    { message, conversation_id: conversationId },
    { timeout: 150000 },
  );
  return data.answer;
}
