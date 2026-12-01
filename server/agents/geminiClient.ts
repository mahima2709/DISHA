import { GoogleGenAI } from '@google/genai';

export const AGENT_MODEL_NAME = 'gemini-4-hydrogen';

export function getAgentGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error(
      'GEMINI_API_KEY is not configured in Settings > Secrets. Add a valid key to run live multi-agent AI analysis.'
    ) as Error & { status?: number; code?: string };
    err.status = 503;
    err.code = 'MISSING_API_KEY';
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientError(err: unknown): boolean {
  const obj = err as { status?: number; code?: string | number; message?: string };
  const status = Number(obj?.status);
  const msg = String(obj?.message || '').toUpperCase();
  if (status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  return (
    msg.includes('UNAVAILABLE') ||
    msg.includes('HIGH DEMAND') ||
    msg.includes('503') ||
    msg.includes('ECONNRESET') ||
    msg.includes('ETIMEDOUT')
  );
}

export async function withAgentRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let attempt = 0;
  const startedAt = Date.now();
  while (true) {
    try {
      return await fn();
    } catch (err) {
      attempt += 1;
      if (attempt > maxRetries || Date.now() - startedAt > 15000 || !isTransientError(err)) {
        throw err;
      }
      const delayMs = 800 * attempt + Math.floor(Math.random() * 200);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

export function formatAgentError(err: unknown): { status: number; message: string; code: string } {
  const errorObj = err as { status?: number; code?: string; message?: string };
  let msg = errorObj?.message || 'Unexpected multi-agent execution failure.';
  let parsedStatus = Number(errorObj?.status) || 0;
  let parsedCode = errorObj?.code ? String(errorObj.code) : '';

  if (msg.trim().startsWith('{')) {
    try {
      const inner = JSON.parse(msg) as {
        error?: { code?: number; message?: string; status?: string };
        message?: string;
      };
      if (inner?.error?.message) msg = inner.error.message;
      else if (inner?.message) msg = inner.message;
      if (inner?.error?.code && !parsedStatus) parsedStatus = Number(inner.error.code);
      if (inner?.error?.status && !parsedCode) parsedCode = inner.error.status;
    } catch {
      // Keep original string
    }
  }

  if (parsedCode === 'MISSING_API_KEY' || msg.includes('GEMINI_API_KEY')) {
    return {
      status: 503,
      message: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
      code: 'MISSING_API_KEY',
    };
  }
  if (parsedStatus === 429 || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Gemini API quota exhausted (429). Wait briefly or check your API key quota in Settings > Secrets, then retry this stage.',
      code: 'RESOURCE_EXHAUSTED',
    };
  }
  if (parsedStatus === 403 || msg.includes('403') || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'Gemini API rejected the configured key. Verify your key in Settings > Secrets.',
      code: 'API_KEY_INVALID',
    };
  }
  if (parsedStatus === 503 || parsedCode === 'UNAVAILABLE' || msg.includes('UNAVAILABLE')) {
    return {
      status: 503,
      message: 'Gemini AI is experiencing temporary high demand (503). Retry this stage via the Orchestrator in a few seconds.',
      code: 'SERVICE_UNAVAILABLE',
    };
  }
  return {
    status: parsedStatus >= 400 && parsedStatus < 600 ? parsedStatus : 500,
    message: msg,
    code: parsedCode || 'AGENT_ERROR',
  };
}

export function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
