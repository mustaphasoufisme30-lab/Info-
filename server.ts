import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import {
  buildAssistantSystemInstruction,
  normalizeAssistantLang,
  sanitizeAssistantHistory,
  validateAssistantMessage,
} from './src/utils/assistantLogic';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ASSISTANT_MODEL = 'gemini-4-hydrogen';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/assistant-chat', async (req, res) => {
    const validation = validateAssistantMessage(req.body?.message);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const apiKey = (
      process.env.GEMINI_API_KEY ||
      process.env.VITE_GEMINI_API_KEY ||
      ''
    ).trim();

    if (!apiKey) {
      res.status(503).json({
        error:
          "L'assistant IA n'est pas encore configuré sur le serveur (clé GEMINI_API_KEY manquante dans Settings > Secrets).",
      });
      return;
    }

    const lang = normalizeAssistantLang(req.body?.lang);
    const history = sanitizeAssistantHistory(req.body?.history);

    const contents = [
      ...history.map((item) => ({
        role: item.role,
        parts: [{ text: item.text }],
      })),
      {
        role: 'user' as const,
        parts: [{ text: validation.message }],
      },
    ];

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: ASSISTANT_MODEL,
        contents,
        config: {
          systemInstruction: buildAssistantSystemInstruction(lang),
        },
      });

      const reply = response.text?.trim();
      if (!reply) {
        res.status(502).json({
          error: "L'assistant n'a retourné aucune réponse. Réessaie dans un instant.",
        });
        return;
      }

      res.json({ reply });
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : String(err);
      if (/429|RESOURCE_EXHAUSTED/i.test(rawMsg)) {
        res.status(429).json({
          error:
            "Le quota de requêtes de l'assistant IA est temporairement atteint. Réessaie dans quelques instants.",
        });
        return;
      }
      if (/403|400|API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMsg)) {
        res.status(502).json({
          error:
            'Erreur de configuration de la clé API Gemini dans Settings > Secrets.',
        });
        return;
      }
      res.status(502).json({
        error: "Impossible de joindre l'assistant IA pour le moment. Réessaie.",
      });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ROBOTIX server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
