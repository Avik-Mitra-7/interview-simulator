import axios from 'axios';
import { env } from '../config/env.js';

const DIFFICULTY_GUIDELINES = {
  1: 'Level 1 (Beginner): Basic terminology, definitions, and fundamental syntax/concepts.',
  2: 'Level 2 (Easy): Core concepts, straightforward usage scenarios, and standard behavior.',
  3: 'Level 3 (Medium): Applied problem-solving, internal mechanics, trade-offs, and debugging.',
  4: 'Level 4 (Hard): Deep internals, performance optimization, concurrency, and edge cases.',
  5: 'Level 5 (Expert): Complex system architecture, distributed failure modes, and low-level design.',
};

const VALID_TYPES = ['conceptual', 'coding', 'behavioral', 'system_design'];

/**
 * Converts either numeric (1-5) or string ('Easy', 'Medium', 'Hard') difficulty
 * into the 1-5 integer scale required by Question.js.
 */
export function normalizeDifficulty(difficulty) {
  if (typeof difficulty === 'number' && !Number.isNaN(difficulty)) {
    return Math.min(5, Math.max(1, Math.round(difficulty)));
  }
  if (typeof difficulty === 'string') {
    const clean = difficulty.trim().toLowerCase();
    if (clean === 'easy') return 2;
    if (clean === 'medium') return 3;
    if (clean === 'hard') return 5;
    const parsed = parseInt(clean, 10);
    if (!Number.isNaN(parsed)) {
      return Math.min(5, Math.max(1, parsed));
    }
  }
  return 3;
}

export async function generateDynamicQuestions({
  skill,
  difficulty = 3,
  count = 5,
  previousQuestions = [],
  createdBy = null,
}) {
  const normalizedSkill = skill.trim().toLowerCase();
  const numericDifficulty = normalizeDifficulty(difficulty);
  const guidance = DIFFICULTY_GUIDELINES[numericDifficulty];

  const exclusionBlock =
    previousQuestions.length > 0
      ? `\nDo NOT repeat or closely paraphrase any of these previously asked questions:\n- ${previousQuestions
          .slice(0, 15)
          .join('\n- ')}`
      : '';

  const prompt = `You are a senior technical interviewer. Generate ${count} unique technical interview questions for the skill "${normalizedSkill}" at difficulty ${numericDifficulty}/5.

Difficulty Calibration: ${guidance}${exclusionBlock}

Return ONLY a valid JSON object matching this exact schema:
{
  "questions": [
    {
      "text": "Clear, specific technical interview question",
      "subtopic": "specific subtopic name in lowercase",
      "type": "conceptual",
      "idealAnswer": "Ideal 2-4 sentence ground-truth technical answer used for semantic evaluation",
      "keywords": ["keyword1", "keyword2", "keyword3", "keyword4"]
    }
  ]
}
Allowed values for "type": "conceptual", "coding", "behavioral", "system_design".`;

  // Offline / UI development fallback if no API key is configured yet
  if (
    env.devMockAi &&
    (!env.groqApiKey || env.groqApiKey === 'your_groq_api_key_here') &&
    (!env.geminiApiKey || env.geminiApiKey === 'your_gemini_api_key_here')
  ) {
    return Array.from({ length: count }, (_, idx) => ({
      text: `[Mock L${numericDifficulty} #${idx + 1}] Explain a core mechanism in ${normalizedSkill} and its architectural trade-offs.`,
      skill: normalizedSkill,
      subtopic: 'general',
      difficulty: numericDifficulty,
      type: 'conceptual',
      idealAnswer: `A strong level-${numericDifficulty} response explains the core mechanism in ${normalizedSkill}, time/space or latency implications, and real-world trade-offs.`,
      keywords: [normalizedSkill, 'architecture', 'trade-offs', 'performance'],
      createdBy: createdBy || undefined,
    }));
  }

  let rawJson = '';

  if (env.groqApiKey && env.groqApiKey !== 'your_groq_api_key_here') {
    const groqModel = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
    const { data } = await axios.post(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        model: groqModel,
        messages: [
          {
            role: 'system',
            content: 'You output strictly valid JSON objects containing technical interview questions and grading rubrics.',
          },
          { role: 'user', content: prompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.5,
      },
      {
        headers: {
          Authorization: `Bearer ${env.groqApiKey}`,
          'Content-Type': 'application/json',
        },
        timeout: 25000,
      }
    );
    rawJson = data.choices[0].message.content;
  } else if (env.geminiApiKey && env.geminiApiKey !== 'your_gemini_api_key_here') {
    const geminiModel = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const { data } = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${env.geminiApiKey}`,
      {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.5,
        },
      },
      { timeout: 25000 }
    );
    rawJson = data.candidates[0].content.parts[0].text;
  } else {
    throw new Error('Configure GROQ_API_KEY or GEMINI_API_KEY in backend/.env to generate dynamic questions.');
  }

  const parsed = JSON.parse(rawJson);
  const list = Array.isArray(parsed) ? parsed : parsed.questions;

  if (!Array.isArray(list) || list.length === 0) {
    throw new Error('LLM returned an empty or malformed questions list.');
  }

  return list.slice(0, count).map((q) => ({
    text: String(q.text || '').trim(),
    skill: normalizedSkill,
    subtopic: String(q.subtopic || 'general').trim().toLowerCase(),
    difficulty: numericDifficulty,
    type: VALID_TYPES.includes(q.type) ? q.type : 'conceptual',
    idealAnswer: String(q.idealAnswer || '').trim(),
    keywords: Array.isArray(q.keywords) ? q.keywords.map((k) => String(k).trim()) : [],
    createdBy: createdBy || undefined,
  }));
}