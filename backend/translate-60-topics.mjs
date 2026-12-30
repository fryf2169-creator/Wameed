#!/usr/bin/env node
/**
 * WAMEED S85 (#6): Translate 60 Lisan topics into 6 languages via Gemini API
 * Usage:
 *   GEMINI_API_KEY="your_key" node translate-60-topics.mjs input-topics.json output-lisan-6langs.json
 *
 * Input JSON format:
 *   [{ "id": 1, "ar": "المطار والسفر", "phrases": ["أين البوابة؟", "أحتاج تذكرة"] }, ...]
 */
import fs from 'node:fs';

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
  console.error('Missing GEMINI_API_KEY env variable.');
  process.exit(1);
}

const inputPath = process.argv[2] || 'lisan-topics-60.json';
const outputPath = process.argv[3] || 'assets/lisan-60-translated.json';
const TARGET_LANGS = ['en', 'fr', 'de', 'es', 'it', 'tr'];

if (!fs.existsSync(inputPath)) {
  console.error(`Input file not found: ${inputPath}`);
  process.exit(1);
}

const topics = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
const results = fs.existsSync(outputPath) ? JSON.parse(fs.readFileSync(outputPath, 'utf8')) : {};

async function translateTopic(topic) {
  const prompt = [
    'Translate the following Arabic language-learning topic title and phrases accurately and naturally',
    `into these 6 languages: ${TARGET_LANGS.join(', ')}.`,
    'Return ONLY valid JSON with this exact shape:',
    '{"en":{"title":"...","phrases":["..."]},"fr":{...},"de":{...},"es":{...},"it":{...},"tr":{...}}',
    '',
    'Arabic topic:',
    JSON.stringify({ title: topic.ar, phrases: topic.phrases || [] })
  ].join('\n');

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': API_KEY },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 }
      })
    }
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const txt = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
  return JSON.parse(txt);
}

for (const topic of topics) {
  const key = String(topic.id);
  if (results[key]?.translations) {
    console.log(`Skipping topic ${key} (already translated)`);
    continue;
  }
  console.log(`Translating topic ${key}: ${topic.ar} ...`);
  try {
    const translations = await translateTopic(topic);
    results[key] = { ...topic, translations };
    fs.writeFileSync(outputPath, JSON.stringify(results, null, 2), 'utf8');
  } catch (err) {
    console.error(`Failed topic ${key}:`, err.message);
  }
  await new Promise(r => setTimeout(r, 400));
}

console.log(`Done! Saved ${Object.keys(results).length} topics to ${outputPath}`);