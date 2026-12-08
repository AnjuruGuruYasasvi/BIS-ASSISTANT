import { GoogleGenAI, Type } from '@google/genai';
import { getDb, type QcoUpdateRecord, type StandardRecord } from './db.ts';

export interface RagRetrievalResult {
  standards: StandardRecord[];
  updates: QcoUpdateRecord[];
  citations: string[];
}

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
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

function tokenizeQuery(query: string): string[] {
  return query
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

export function retrieveRegulatoryContext(query: string): RagRetrievalResult {
  const db = getDb();
  const tokens = tokenizeQuery(query);
  const allStandards = db.prepare('SELECT * FROM standards').all() as unknown as StandardRecord[];
  const allUpdates = db.prepare('SELECT * FROM qco_updates ORDER BY effective_date DESC').all() as unknown as QcoUpdateRecord[];

  const scoredStandards = allStandards
    .map((std) => {
      const haystack = `${std.is_number} ${std.iec_equivalent} ${std.title} ${std.product_category} ${std.keywords} ${std.scheme} ${std.scope_summary}`.toLowerCase();
      let score = 0;
      for (const token of tokens) {
        if (std.product_category.toLowerCase().includes(token)) score += 6;
        if (std.is_number.toLowerCase().includes(token)) score += 6;
        if (std.keywords.toLowerCase().includes(token)) score += 4;
        if (haystack.includes(token)) score += 2;
      }
      if (query.toLowerCase().includes('mobile') && std.product_category === 'Mobile Phone') {
        score += 12;
      }
      if (query.toLowerCase().includes('phone') && std.product_category === 'Mobile Phone') {
        score += 10;
      }
      return { std, score };
    })
    .sort((a, b) => b.score - a.score);

  const matchedStandards = scoredStandards.filter((s) => s.score > 0).slice(0, 4).map((s) => s.std);
  const finalStandards = matchedStandards.length > 0 ? matchedStandards : allStandards.slice(0, 3);

  const matchedStandardIds = new Set(finalStandards.map((s) => s.id));
  const matchedUpdates = allUpdates.filter((u) => {
    if (u.standard_id && matchedStandardIds.has(u.standard_id)) return true;
    const text = `${u.title} ${u.is_number} ${u.summary} ${u.ministry}`.toLowerCase();
    return tokens.some((t) => text.includes(t));
  });

  const citations = finalStandards.map((s) => {
    const shortIs = s.is_number.split(':')[0].trim();
    const schemeTag = s.scheme.includes('CRS') ? 'CRS' : 'ISI';
    return `${shortIs} · ${schemeTag}`;
  });

  return {
    standards: finalStandards,
    updates: matchedUpdates.slice(0, 3),
    citations,
  };
}

export async function generateCopilotReply(
  question: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }> = []
): Promise<{ answer: string; citations: string[]; standards: StandardRecord[] }> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY_MISSING: Gemini API key is not configured on the server.');
  }

  const context = retrieveRegulatoryContext(question);

  const standardsBlock = context.standards
    .map(
      (s) =>
        `Standard: ${s.is_number} (Equivalent: ${s.iec_equivalent})
Title: ${s.title}
Product Category: ${s.product_category}
Scheme: ${s.scheme}
QCO Status: ${s.qco_status} (${s.qco_number}, Ministry: ${s.ministry})
Scope: ${s.scope_summary}
Testing Parameters: ${s.testing_parameters_json}
Lab Requirements: ${s.lab_requirements}`
    )
    .join('\n\n---\n\n');

  const updatesBlock = context.updates
    .map((u) => `QCO/Update (${u.effective_date} · ${u.severity}): ${u.title} — ${u.summary}`)
    .join('\n');

  const conversationSnippet = history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'User' : 'BIS Copilot'}: ${m.content}`)
    .join('\n');

  const prompt = `
RETRIEVED BIS STANDARDS KNOWLEDGE BASE:
${standardsBlock}

LATEST QCO & REGULATORY UPDATES:
${updatesBlock || 'No separate updates matched.'}

${conversationSnippet ? `RECENT CONVERSATION:\n${conversationSnippet}\n` : ''}
USER QUESTION:
${question}
`.trim();

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are BIS MITRA Copilot, an authoritative regulatory intelligence assistant for the Bureau of Indian Standards (BIS). Answer accurately, concisely, and directly using the retrieved BIS Standards and QCO context. Always cite applicable IS numbers (e.g., IS 13252 (Part 1): 2010, IS 16333 (Part 3): 2022), scheme (CRS Compulsory Registration Scheme or ISI Scheme-I), mandatory QCO ministry (e.g., MeitY), technical thresholds (such as SAR <= 1.6 W/kg for mobile phones), BIS-recognized/NABL lab testing requirements, and BIS Standard Mark with R-Number before import or sale in India. Format cleanly with short bullet points when listing requirements. Keep answers institutional and practical.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          answer: {
            type: Type.STRING,
            description: 'Clear, structured regulatory compliance answer grounded in BIS standards and QCOs.',
          },
          citations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Concise citation tags like "IS 13252 (Part 1) · CRS" or "IS 16333 (Part 3)".',
          },
        },
        required: ['answer', 'citations'],
      },
    },
  });

  const rawText = (response.text ?? '').trim();
  if (!rawText) {
    throw new Error('GEMINI_EMPTY_RESPONSE: Gemini returned an empty response.');
  }

  let parsed: { answer: string; citations: string[] };
  try {
    parsed = JSON.parse(rawText) as { answer: string; citations: string[] };
  } catch {
    parsed = {
      answer: rawText,
      citations: context.citations,
    };
  }

  return {
    answer: parsed.answer,
    citations: parsed.citations && parsed.citations.length > 0 ? parsed.citations : context.citations,
    standards: context.standards,
  };
}
