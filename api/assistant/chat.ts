import { GoogleGenAI } from '@google/genai';

type AssistantMessage = { role: 'user' | 'assistant'; text: string };
type RequestLike = { method?: string; body?: { messages?: AssistantMessage[] } };
type ResponseLike = {
  setHeader(name: string, value: string): void;
  status(code: number): ResponseLike;
  json(value: unknown): void;
};

const systemInstruction = [
  "You are AK MALA Store's helpful shopping assistant.",
  "Reply in simple Hindi or Hinglish, matching the customer's language.",
  "Help with mala selection, colors, designs, product descriptions, store offers, delivery, and order questions.",
  "Only make claims supported by information in the conversation. Never invent product materials, stock, discounts, delivery dates, reviews, or guarantees.",
  "If you do not know something, say so and direct the customer to store support.",
  "Never ask for payment credentials, passwords, or OTPs."
].join(' ');

export default async function handler(req: RequestLike, res: ResponseLike) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed.' });
  }

  const messages = req.body?.messages;
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 10) {
    return res.status(400).json({ error: 'Please send a valid chat message.' });
  }

  const safeMessages: AssistantMessage[] = [];
  for (const message of messages) {
    if (
      !message ||
      (message.role !== 'user' && message.role !== 'assistant') ||
      typeof message.text !== 'string' ||
      !message.text.trim() ||
      message.text.length > 1000
    ) {
      return res.status(400).json({ error: 'Invalid chat message.' });
    }
    safeMessages.push({ role: message.role, text: message.text.trim() });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: 'Store assistant is not configured on this deployment.' });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const result = await ai.models.generateContent({
      model: 'gemini-flash-latest',
      contents: safeMessages.map((message) => ({
        role: message.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: message.text }]
      })),
      config: { systemInstruction }
    });

    const reply = result.text?.trim();
    if (!reply) {
      return res.status(502).json({ error: 'Assistant returned an empty reply. Please try again.' });
    }

    return res.status(200).json({ reply });
  } catch {
    return res.status(502).json({
      error: 'Gemini service did not return a response. Please check the API configuration and try again.'
    });
  }
}
