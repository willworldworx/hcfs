import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Load Firebase project web API key from provisioned firebase-applet-config.json for ID token verification
let firebaseWebApiKey = '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    firebaseWebApiKey = typeof parsed.apiKey === 'string' ? parsed.apiKey : '';
  }
} catch {
  firebaseWebApiKey = '';
}

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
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

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/x-m4a',
  'audio/aac',
]);

async function requireVerifiedFirebaseUser(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in first.' });
    return;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 8192) {
    res.status(401).json({ error: 'Invalid authentication token.' });
    return;
  }
  if (!firebaseWebApiKey) {
    res.status(500).json({ error: 'Firebase authentication configuration is unavailable.' });
    return;
  }

  try {
    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        firebaseWebApiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!verifyRes.ok) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }
    const payload = (await verifyRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = payload.users?.[0];
    if (!user?.localId || !user.emailVerified) {
      res.status(403).json({ error: 'Verified Google account required.' });
      return;
    }
    res.locals.user = { uid: user.localId, email: user.email || '' };
    next();
  } catch {
    res.status(401).json({ error: 'Unable to verify authentication session.' });
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // 1. Verified Server-Side Call Audio Transcription (gemini-3.5-transcribe)
  app.post('/api/calls/transcribe', requireVerifiedFirebaseUser, async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Check Settings > Secrets.',
      });
      return;
    }

    const body = req.body as { audioBase64?: unknown; mimeType?: unknown };
    const audioBase64 = typeof body?.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const rawMime = typeof body?.mimeType === 'string' ? body.mimeType.split(';')[0].trim().toLowerCase() : 'audio/webm';
    const mimeType = ALLOWED_AUDIO_MIMES.has(rawMime) ? rawMime : 'audio/webm';

    if (!audioBase64 || audioBase64.length < 100) {
      res.status(400).json({ error: 'No recorded audio payload provided for transcription.' });
      return;
    }
    if (audioBase64.length > 18 * 1024 * 1024) {
      res.status(413).json({ error: 'Audio recording exceeds the 15MB transcription limit.' });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            {
              text: 'Transcribe this commercial B2B sales call accurately word-for-word. Preserve company names, contact names, phone numbers, email addresses, Indiana county names, commercial trade details, and dollar values exactly.',
            },
          ],
        },
      });

      const transcript = (response.text ?? '').trim();
      if (!transcript) {
        res.status(422).json({
          error: 'No clear speech was detected in the recording. Please check your microphone or type/upload the call audio.',
        });
        return;
      }

      res.json({ transcript });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Transcription failed.';
      res.status(502).json({ error: `Call transcription failed: ${message}` });
    }
  });

  // 2. Auto-Route Intake Fields & Draft Approval Follow-Up (gemini-4-hydrogen)
  app.post('/api/calls/extract-and-draft', requireVerifiedFirebaseUser, async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Check Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      transcript?: unknown;
      account?: {
        company?: string;
        decisionMaker?: string;
        phone?: string;
        email?: string;
        county?: string;
        vertical?: string;
        stage?: string;
        auditFinding?: string;
        threadSubject?: string;
        hasExistingThread?: boolean;
      };
      latestCaptureMinutes?: number;
    };

    const transcript = typeof body?.transcript === 'string' ? body.transcript.trim().slice(0, 14000) : '';
    const account = body?.account ?? {};
    const captureMins = Number(body?.latestCaptureMinutes) || 60;

    if (!transcript) {
      res.status(400).json({ error: 'Call transcript is required to extract intake fields.' });
      return;
    }

    const prompt = [
      'You are the sales operations assistant for Heritage Commercial Partners in Central Indiana.',
      'Analyze the call transcript below and extract ONLY verified intake updates mentioned in the call, then prepare a ready-to-approve follow-up email.',
      '',
      'STRICT RULES:',
      '- Never invent phone numbers, emails, names, or dollar amounts not stated in the transcript. Leave unchanged/unmentioned string fields as empty string "" and unmentioned numbers as 0.',
      '- County must be one of: Marion, Hamilton, Hendricks, Johnson, Boone, Hancock, Madison (or "" if not mentioned).',
      '- Write the follow-up email in plain, direct, respectful B2B language. NEVER use em dashes (—) or double hyphens (--).',
      account.hasExistingThread && account.threadSubject
        ? `- CRITICAL: An existing email thread already exists with subject "${account.threadSubject}". Keep followUpSubject identical to "${account.threadSubject}" so the email stays in the exact same thread.`
        : `- Create a short, clear commercial subject line for ${account.company || 'the prospect'} (no em dashes).`,
      '',
      `CURRENT ACCOUNT CONTEXT:`,
      `Company: ${account.company || 'Unknown'}`,
      `Decision Maker: ${account.decisionMaker || 'Unknown'}`,
      `Phone: ${account.phone || 'Unknown'}`,
      `Email: ${account.email || 'Unknown'}`,
      `County: ${account.county || 'Marion'}`,
      `Trade/Vertical: ${account.vertical || 'Commercial Services'}`,
      `Sales Stage: ${account.stage || 'initialContact'}`,
      `Audit Finding: ${account.auditFinding || 'None'}`,
      `Latest Site Capture Window: ${captureMins} minutes`,
      '',
      'CALL TRANSCRIPT:',
      transcript,
    ].join('\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING, description: '1-2 sentence summary of the call.' },
              decisionMaker: { type: Type.STRING, description: 'New or updated decision maker name if stated, else empty string.' },
              phone: { type: Type.STRING, description: 'New or updated phone number if stated, else empty string.' },
              email: { type: Type.STRING, description: 'New or updated email address if stated, else empty string.' },
              county: { type: Type.STRING, description: 'Central Indiana county name if clarified, else empty string.' },
              vertical: { type: Type.STRING, description: 'Commercial trade/vertical if clarified, else empty string.' },
              estimatedDealValue: { type: Type.NUMBER, description: 'Average commercial job/project value in USD if mentioned, else 0.' },
              mood: {
                type: Type.STRING,
                description: 'Detected client mood: busy, skeptical, overwhelmed, or readyToMove.',
              },
              proficiency: {
                type: Type.STRING,
                description: 'Detected work style: fieldOwnerSimple, hasOfficeManager, or systemsSavvy.',
              },
              outcome: {
                type: Type.STRING,
                description: 'Call outcome: connected, voicemail, meetingBooked, callback, or notInterested.',
              },
              holdCountySlotPending: {
                type: Type.BOOLEAN,
                description: 'True if prospect expressed interest in holding or reviewing exclusive county availability.',
              },
              auditNoteToAppend: {
                type: Type.STRING,
                description: 'Concrete new business, website, or sales intake note to record on the account, else empty string.',
              },
              detectedIssue: {
                type: Type.OBJECT,
                properties: {
                  hasIssue: { type: Type.BOOLEAN },
                  category: {
                    type: Type.STRING,
                    description: 'One of: leadVolume, gbpVisibility, websiteConversion, followUpSpeed, territoryCompetition, other.',
                  },
                  headline: { type: Type.STRING, description: 'Short headline for the client issue card if hasIssue is true.' },
                },
                required: ['hasIssue', 'category', 'headline'],
              },
              followUpSubject: { type: Type.STRING, description: 'Email subject line with zero em dashes.' },
              followUpBody: { type: Type.STRING, description: 'Complete personalized follow-up email body ready for approval, zero em dashes.' },
            },
            required: [
              'summary',
              'decisionMaker',
              'phone',
              'email',
              'county',
              'vertical',
              'estimatedDealValue',
              'mood',
              'proficiency',
              'outcome',
              'holdCountySlotPending',
              'auditNoteToAppend',
              'detectedIssue',
              'followUpSubject',
              'followUpBody',
            ],
          },
        },
      });

      const rawJson = (response.text ?? '{}').trim();
      const extracted = JSON.parse(rawJson);

      // Enforce zero em dashes and canonical thread subject lock
      if (typeof extracted.followUpBody === 'string') {
        extracted.followUpBody = extracted.followUpBody.replaceAll('—', ', ').replaceAll('–', '-');
      }
      if (account.hasExistingThread && account.threadSubject) {
        extracted.followUpSubject = account.threadSubject;
      } else if (typeof extracted.followUpSubject === 'string') {
        extracted.followUpSubject = extracted.followUpSubject.replaceAll('—', '-').replaceAll('–', '-');
      }

      res.json({ extracted });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Intake extraction failed.';
      res.status(502).json({ error: `Intake extraction failed: ${message}` });
    }
  });

  // 3. AI-Driven Call Log Summary Generator (gemini-4-hydrogen)
  app.post('/api/calls/summarize', requireVerifiedFirebaseUser, async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server. Check Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      transcript?: unknown;
      context?: {
        company?: string;
        contact?: string;
        county?: string;
        trade?: string;
        stage?: string;
        outcome?: string;
      };
    };

    const transcript =
      typeof body?.transcript === 'string' ? body.transcript.trim().slice(0, 14000) : '';
    const ctx = body?.context ?? {};

    if (!transcript || transcript.length < 10) {
      res.status(400).json({
        error: 'A call transcript with at least 10 characters is required to generate an AI summary.',
      });
      return;
    }

    const cleanNoEmDash = (value: string) =>
      value.replaceAll('—', ', ').replaceAll('–', '-').replace(/\s+/g, ' ').trim();

    const prompt = [
      'You are a commercial B2B sales analyst for Heritage Commercial Partners in Central Indiana.',
      'Analyze the transcribed call text below and produce an accurate, structured executive summary categorizing the key takeaways.',
      '',
      'STRICT RULES:',
      '- Base every takeaway strictly on what is actually stated in the transcript. If a topic such as budget or timeline was not discussed, set its status/window to "Not Discussed" and briefly note that it should be confirmed on the next touch.',
      '- Keep each field crisp, specific, and immediately useful for sales follow-up.',
      '- Never use em dashes (—) or double hyphens (--).',
      '- Keep all fields concise so the combined formatted summary stays comfortably under 1,400 characters.',
      '',
      'CALL CONTEXT:',
      `Company: ${ctx.company || 'Unknown'}`,
      `Contact: ${ctx.contact || 'Unknown'}`,
      `County: ${ctx.county || 'Central Indiana'}`,
      `Trade: ${ctx.trade || 'Commercial Services'}`,
      `Stage: ${ctx.stage || 'initialContact'}`,
      `Outcome: ${ctx.outcome || 'connected'}`,
      '',
      'TRANSCRIBED CALL TEXT:',
      transcript,
    ].join('\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overview: {
                type: Type.STRING,
                description: '1 to 2 sentence overview of what happened on the call.',
              },
              projectInterest: {
                type: Type.OBJECT,
                properties: {
                  level: {
                    type: Type.STRING,
                    description: 'One of: High, Moderate, Exploratory, Low, Not Discussed.',
                  },
                  detail: {
                    type: Type.STRING,
                    description: 'Concrete summary of the prospect interest in services, Proof Pilot, or county exclusivity.',
                  },
                },
                required: ['level', 'detail'],
              },
              budgetStatus: {
                type: Type.OBJECT,
                properties: {
                  status: {
                    type: Type.STRING,
                    description: 'One of: Confirmed, Open / Exploring, Constrained, Needs Partner Approval, Not Discussed.',
                  },
                  detail: {
                    type: Type.STRING,
                    description: 'Summary of job value, pricing feedback, ROI math, or budget authority discussed.',
                  },
                },
                required: ['status', 'detail'],
              },
              decisionTimeline: {
                type: Type.OBJECT,
                properties: {
                  window: {
                    type: Type.STRING,
                    description: 'Short timeline label such as Immediate, This Month, Next Quarter, Callback Scheduled, or Not Discussed.',
                  },
                  detail: {
                    type: Type.STRING,
                    description: 'Details on target dates, seasonal constraints, or scheduling.',
                  },
                },
                required: ['window', 'detail'],
              },
              keyPainPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Up to 3 concrete pain points or objections raised on the call.',
              },
              nextSteps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '1 to 3 concrete next steps agreed or needed after the call.',
              },
            },
            required: [
              'overview',
              'projectInterest',
              'budgetStatus',
              'decisionTimeline',
              'keyPainPoints',
              'nextSteps',
            ],
          },
        },
      });

      const rawJson = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawJson) as {
        overview?: string;
        projectInterest?: { level?: string; detail?: string };
        budgetStatus?: { status?: string; detail?: string };
        decisionTimeline?: { window?: string; detail?: string };
        keyPainPoints?: string[];
        nextSteps?: string[];
      };

      const structured = {
        overview: cleanNoEmDash(parsed.overview || ''),
        projectInterest: {
          level: cleanNoEmDash(parsed.projectInterest?.level || 'Not Discussed'),
          detail: cleanNoEmDash(
            parsed.projectInterest?.detail || 'No explicit project interest captured in transcript.'
          ),
        },
        budgetStatus: {
          status: cleanNoEmDash(parsed.budgetStatus?.status || 'Not Discussed'),
          detail: cleanNoEmDash(
            parsed.budgetStatus?.detail || 'Budget and job value were not explicitly discussed.'
          ),
        },
        decisionTimeline: {
          window: cleanNoEmDash(parsed.decisionTimeline?.window || 'Not Discussed'),
          detail: cleanNoEmDash(
            parsed.decisionTimeline?.detail || 'No decision timeline specified on the call.'
          ),
        },
        keyPainPoints: Array.isArray(parsed.keyPainPoints)
          ? parsed.keyPainPoints.map((s) => cleanNoEmDash(String(s))).filter(Boolean).slice(0, 4)
          : [],
        nextSteps: Array.isArray(parsed.nextSteps)
          ? parsed.nextSteps.map((s) => cleanNoEmDash(String(s))).filter(Boolean).slice(0, 4)
          : [],
      };

      const lines = [
        structured.overview ? `Overview: ${structured.overview}` : '',
        `Project Interest (${structured.projectInterest.level}): ${structured.projectInterest.detail}`,
        `Budget Status (${structured.budgetStatus.status}): ${structured.budgetStatus.detail}`,
        `Decision Timeline (${structured.decisionTimeline.window}): ${structured.decisionTimeline.detail}`,
        structured.keyPainPoints.length > 0
          ? `Key Pain Points: ${structured.keyPainPoints.join('; ')}`
          : '',
        structured.nextSteps.length > 0
          ? `Next Steps: ${structured.nextSteps.join('; ')}`
          : '',
      ].filter(Boolean);

      const extractedSummary = lines.join('\n').slice(0, 1480);

      res.json({
        extractedSummary,
        structured,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Call summary generation failed.';
      res.status(502).json({ error: `Call summary generation failed: ${message}` });
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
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
    console.log(`Heritage Commercial Companion listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
