import { GoogleGenAI } from '@google/genai';
import { query } from '../db/database.js';

// Provider abstraction: AI capabilities without vendor lock-in or UI branding
let genAI = null;
if (process.env.GEMINI_API_KEY) {
  try {
    genAI = new GoogleGenAI({});
  } catch (err) {
    console.warn('[AI Service] Failed to initialize provider client:', err.message);
  }
}

// Simple, clear civic issue types
export const CIVIC_CATEGORIES = [
  'Water',
  'Roads',
  'Traffic',
  'Garbage',
  'Electricity',
  'Drainage',
  'Parks'
];

// Helper to log AI runs to PostgreSQL for observability
async function logAiRun({ agentName, inputRef, model, confidence, latencyMs, status, output, error }) {
  try {
    await query(
      `INSERT INTO ai_runs (agent_name, input_reference, model, confidence, latency_ms, status, output, error)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        agentName,
        inputRef,
        model,
        confidence !== undefined && confidence !== null ? confidence : 0.85,
        latencyMs,
        status,
        typeof output === 'string' ? output : JSON.stringify(output),
        error ? String(error) : null
      ]
    );
  } catch (err) {
    console.warn('[AI Service] Could not log AI run to DB:', err.message);
  }
}

/**
 * Triage civic complaint: text + optional image analysis + language detection
 * Supported categories: Water, Roads, Traffic, Garbage, Electricity, Drainage, Parks
 */
export async function triageComplaint({ text, locationName, latitude, longitude, imageBase64, mimeType }) {
  const startTime = Date.now();
  const agentName = 'CivicTriageEngine';
  const modelName = 'citypulse-nlp-engine-v1';

  // If Gemini provider is available, use structured generation
  if (genAI && process.env.GEMINI_API_KEY) {
    try {
      const prompt = `You are the CityPulse AI civic incident triage engine.
Analyze the citizen civic complaint report and determine the exact issue type.
Citizen report text: "${text}"
Reported location: "${locationName || 'Unknown'}" (${latitude}, ${longitude})

Return ONLY a strict JSON object with NO Markdown wrappers.

Allowed categories (choose the single best match):
- "Water" (water leaks, broken pipe, no water, pipeline bursts, contamination)
- "Roads" (potholes, damaged tar, road cracks, broken pavement, asphalt)
- "Traffic" (traffic jams, broken traffic signals, junction blockage)
- "Garbage" (uncollected trash, waste pile, overflowing bins, dirty dump)
- "Electricity" (broken streetlight, hanging wire, power outage, sparking transformer)
- "Drainage" (overflowing drain, sewage leak, gutter flooding, wastewater)
- "Parks" (damaged public park, fallen tree, playground equipment)

JSON Schema:
{
  "detected_language": "en" | "ta" | "hi" | "te" | "kn" | "ml",
  "language_name": "English" | "Tamil" | "Hindi" | "Telugu" | "Kannada" | "Malayalam",
  "normalized_english_text": "string (translated summary if non-English/Tanglish, or cleaned text)",
  "category": "Water" | "Roads" | "Traffic" | "Garbage" | "Electricity" | "Drainage" | "Parks",
  "severity": number (1 to 5, where 5 is life-threatening/immediate critical hazard),
  "summary": "concise 1-sentence title/summary of the issue",
  "entities": ["entity1", "entity2"],
  "infrastructure_affected": "string",
  "safety_hazard": boolean,
  "confidence": number (between 0.0 and 1.0)
}`;

      const contents = [];
      if (imageBase64 && mimeType) {
        contents.push({
          inlineData: {
            data: imageBase64,
            mimeType: mimeType
          }
        });
      }
      contents.push({ text: prompt });

      const response = await genAI.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: contents
      });

      const responseText = response.text?.trim() || '{}';
      const cleaned = responseText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      const parsed = JSON.parse(cleaned);

      const latencyMs = Date.now() - startTime;
      await logAiRun({
        agentName,
        inputRef: `Complaint text: ${text.slice(0, 50)}...`,
        model: 'gemini-3.8-flash',
        confidence: parsed.confidence !== undefined ? parsed.confidence : 0.9,
        latencyMs,
        status: 'SUCCESS',
        output: parsed
      });

      return {
        detected_language: parsed.detected_language || 'en',
        normalized_text: parsed.normalized_english_text || text,
        category: normalizeCategoryName(parsed.category),
        severity: Math.min(Math.max(parsed.severity || 3, 1), 5),
        summary: parsed.summary || text.slice(0, 100),
        entities: parsed.entities || [],
        infrastructure_affected: parsed.infrastructure_affected || 'Municipal Asset',
        safety_hazard: !!parsed.safety_hazard,
        confidence: parsed.confidence !== undefined ? parsed.confidence : 0.88
      };
    } catch (err) {
      console.warn('[AI Service] Provider call failed, falling back to built-in rule engine:', err.message);
      await logAiRun({
        agentName,
        inputRef: `Complaint text: ${text.slice(0, 50)}...`,
        model: 'gemini-3.8-flash',
        confidence: 0,
        latencyMs: Date.now() - startTime,
        status: 'FALLBACK',
        output: null,
        error: err.message
      });
    }
  }

  // Built-in intelligent rule & multilingual heuristic engine (Supports English, Tamil, Tanglish, Hindi, Telugu, Kannada, Malayalam)
  const result = fallbackTriage(text, locationName);
  const latencyMs = Date.now() - startTime;

  await logAiRun({
    agentName,
    inputRef: `Complaint text: ${text.slice(0, 50)}...`,
    model: modelName,
    confidence: result.confidence,
    latencyMs,
    status: 'SUCCESS',
    output: result
  });

  return result;
}

function normalizeCategoryName(cat) {
  if (!cat) return 'Roads';
  const c = cat.toLowerCase();
  if (c.includes('water')) return 'Water';
  if (c.includes('road') || c.includes('pothole')) return 'Roads';
  if (c.includes('traffic') || c.includes('signal')) return 'Traffic';
  if (c.includes('garbage') || c.includes('waste') || c.includes('sanitation')) return 'Garbage';
  if (c.includes('electric') || c.includes('light')) return 'Electricity';
  if (c.includes('drain') || c.includes('sewage')) return 'Drainage';
  if (c.includes('park') || c.includes('public')) return 'Parks';
  return 'Roads';
}

/**
 * Multilingual & Tanglish heuristic triage
 */
function fallbackTriage(text, locationName) {
  const lower = text.toLowerCase();

  let detected_language = 'en';
  if (/[\u0B80-\u0BFF]/.test(text)) detected_language = 'ta'; // Tamil script
  else if (/[\u0900-\u097F]/.test(text)) detected_language = 'hi'; // Hindi
  else if (/[\u0C00-\u0C7F]/.test(text)) detected_language = 'te'; // Telugu
  else if (/[\u0C80-\u0CFF]/.test(text)) detected_language = 'kn'; // Kannada
  else if (/[\u0D00-\u0D7F]/.test(text)) detected_language = 'ml'; // Malayalam

  let category = 'Roads';
  let severity = 3;
  let infrastructure_affected = 'Civic Asset';
  let safety_hazard = false;
  let entities = [];

  // Check Drainage & Sewage first (e.g. sakkadai, sewer, drain)
  if (
    lower.includes('sakkadai') || lower.includes('drain') || lower.includes('sewage') ||
    lower.includes('overflow') || lower.includes('gutter') || lower.includes('gutteru') ||
    lower.includes('சாக்கடை') || lower.includes('கால்வாய்') ||
    lower.includes('नाली') || lower.includes('सीवर') || lower.includes('కాలువ')
  ) {
    category = 'Drainage';
    infrastructure_affected = 'Storm Drainage / Sewer Line';
    entities.push('drainage', 'sewer');
    severity = 3;
  }
  // Check Water
  else if (
    lower.includes('water') || lower.includes('thanni') || lower.includes('thanneer') ||
    lower.includes('leak') || lower.includes('pipe') || lower.includes('kuzhai') ||
    lower.includes('burst') || lower.includes('குழாய்') || lower.includes('தண்ணீர்') ||
    lower.includes('पानी') || lower.includes('पाइप') || lower.includes('నీరు') || lower.includes('పైపు')
  ) {
    category = 'Water';
    infrastructure_affected = 'Water Supply Pipeline';
    entities.push('water supply', 'pipeline');
    if (lower.includes('burst') || lower.includes('major') || lower.includes('flooded') || lower.includes('break')) {
      severity = 4;
      safety_hazard = true;
    }
  }
  // Check Roads / Potholes (kuzhi, saalai, tar, road, etc.)
  else if (
    lower.includes('pothole') || lower.includes('road') || lower.includes('kuzhi') ||
    lower.includes('saalai') || lower.includes('tar') || lower.includes('crack') ||
    lower.includes('குழி') || lower.includes('சாலை') || lower.includes('गड्ढा') ||
    lower.includes('सड़क') || lower.includes('గుంత')
  ) {
    category = 'Roads';
    infrastructure_affected = 'Roadway & Pavement';
    entities.push('road', 'pothole');
    if (lower.includes('accident') || lower.includes('danger') || lower.includes('deep') || lower.includes('big')) {
      severity = 4;
      safety_hazard = true;
    }
  }
  // Check Electricity & Streetlights (minsaara, vilakku, current, power, wire)
  else if (
    lower.includes('light') || lower.includes('electric') || lower.includes('current') ||
    lower.includes('wire') || lower.includes('pole') || lower.includes('transformer') ||
    lower.includes('vilakku') || lower.includes('minsaara') || lower.includes('kambi') ||
    lower.includes('விளக்கு') || lower.includes('மின்சாரம்') || lower.includes('बिजली') || lower.includes('लाइट')
  ) {
    category = 'Electricity';
    infrastructure_affected = 'Electrical Grid / Streetlight';
    entities.push('streetlight', 'power line');
    if (lower.includes('spark') || lower.includes('hanging') || lower.includes('shock') || lower.includes('fire')) {
      severity = 5;
      safety_hazard = true;
    }
  }
  // Check Garbage & Sanitation (kuppai, trash, waste, bin, dump)
  else if (
    lower.includes('garbage') || lower.includes('kuppai') || lower.includes('trash') ||
    lower.includes('waste') || lower.includes('dump') || lower.includes('bin') ||
    lower.includes('smell') || lower.includes('நாற்றம்') || lower.includes('குப்பை') ||
    lower.includes('कचरा') || lower.includes('कूड़ा') || lower.includes('చెత్త')
  ) {
    category = 'Garbage';
    infrastructure_affected = 'Waste Collection Depot';
    entities.push('waste bin', 'sanitation');
    severity = 2;
  }
  // Check Traffic & Signals
  else if (
    lower.includes('traffic') || lower.includes('signal') || lower.includes('jam') ||
    lower.includes('junction') || lower.includes('போக்குவரத்து') || lower.includes('சிக்னல்') ||
    lower.includes('ट्रैफिक') || lower.includes('सिग्नल')
  ) {
    category = 'Traffic';
    infrastructure_affected = 'Traffic Signal & Junction';
    entities.push('traffic', 'signal');
    severity = 3;
  }
  // Check Parks / Trees
  else if (
    lower.includes('park') || lower.includes('tree') || lower.includes('maram') ||
    lower.includes('bench') || lower.includes('garden') || lower.includes('மரம்') || lower.includes('பூங்கா')
  ) {
    category = 'Parks';
    infrastructure_affected = 'Public Park & Grounds';
    entities.push('park', 'trees');
    severity = 2;
  }

  const summary = text.length > 90 ? text.substring(0, 87) + '...' : text;

  return {
    detected_language,
    normalized_text: text,
    category,
    severity,
    summary,
    entities,
    infrastructure_affected,
    safety_hazard,
    confidence: 0.85
  };
}

/**
 * Strict schema validator for AI triage output (Pydantic equivalent in Node.js/ESM)
 * Validates fields, types, enum bounds, and safety parameters
 */
export function validateAiTriageOutput(rawOutput) {
  if (!rawOutput || typeof rawOutput !== 'object') {
    throw new Error('AI triage output must be a valid JSON object.');
  }

  // 1. Category validation
  let category = normalizeCategoryName(rawOutput.category);
  if (!CIVIC_CATEGORIES.includes(category)) {
    category = 'Roads';
  }

  // 2. Severity validation: integer between 1 and 5
  let severity = parseInt(rawOutput.severity, 10);
  if (isNaN(severity) || severity < 1 || severity > 5) {
    severity = 3;
  }

  // 3. Confidence score: float between 0.0 and 1.0
  let confidence = parseFloat(rawOutput.confidence);
  if (isNaN(confidence) || confidence < 0 || confidence > 1) {
    confidence = 0.85;
  }

  // 4. Entities: array of strings
  let entities = Array.isArray(rawOutput.entities)
    ? rawOutput.entities.filter(e => typeof e === 'string' && e.trim().length > 0).map(e => e.trim().slice(0, 80))
    : [];

  // 5. Infrastructure affected: non-empty string
  let infrastructure_affected = rawOutput.infrastructure_affected
    ? String(rawOutput.infrastructure_affected).trim().slice(0, 200)
    : 'Municipal Public Asset';

  // 6. Summary: non-empty string under 255 chars
  let summary = rawOutput.summary
    ? String(rawOutput.summary).trim().slice(0, 255)
    : `${category} Issue`;

  // 7. Safety hazard boolean
  let safety_hazard = Boolean(rawOutput.safety_hazard);

  // 8. Language and text
  let detected_language = typeof rawOutput.detected_language === 'string' ? rawOutput.detected_language.slice(0, 10) : 'en';
  let normalized_text = typeof rawOutput.normalized_text === 'string' && rawOutput.normalized_text.length > 0
    ? rawOutput.normalized_text
    : (typeof rawOutput.normalized_english_text === 'string' ? rawOutput.normalized_english_text : '');

  return {
    category,
    severity,
    summary,
    entities,
    infrastructure_affected,
    safety_hazard,
    confidence: Math.round(confidence * 100) / 100,
    detected_language,
    normalized_text
  };
}

export default {
  CIVIC_CATEGORIES,
  triageComplaint,
  validateAiTriageOutput
};
