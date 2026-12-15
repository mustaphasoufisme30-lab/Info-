import { handleAssistantChatRequest } from '../src/utils/assistantServer';

interface ServerlessRequest {
  method?: string;
  body?: unknown;
}

interface ServerlessResponse {
  status: (code: number) => ServerlessResponse;
  json: (body: unknown) => void;
  setHeader?: (name: string, value: string) => void;
  end?: () => void;
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse
) {
  if (req.method === 'OPTIONS') {
    res.setHeader?.('Allow', 'POST, OPTIONS');
    res.status(204);
    if (res.end) {
      res.end();
    } else {
      res.json({});
    }
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader?.('Allow', 'POST, OPTIONS');
    res.status(405).json({ error: 'Méthode non autorisée.' });
    return;
  }

  const result = await handleAssistantChatRequest(req.body, process.env);
  res.status(result.status).json(result.body);
}
