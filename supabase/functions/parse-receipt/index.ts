/**
 * Reads a receipt image with Groq's vision model and returns structured
 * purchase fields as JSON.
 *
 * The Groq API key lives only in this function's environment (`supabase
 * secrets set GROQ_API_KEY=...`) — it never reaches the client bundle.
 *
 * Supabase's JWT check lets any holder of the app's public anon key through,
 * so this also requires a signed-in user and caps how many receipts each user
 * can scan per day, which keeps the shared Groq quota from being used up.
 *
 * Groq's vision models don't accept PDFs, only images — this endpoint
 * rejects PDFs outright so the client can fall back to attaching the file
 * without a scan, same as before there was any AI extraction at all.
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';

const GROQ_API_KEY = Deno.env.get('GROQ_API_KEY');
/** Receipts one user can scan in a rolling 24 hours (`supabase secrets set SCANS_PER_DAY=...`). */
const SCANS_PER_DAY = Number(Deno.env.get('SCANS_PER_DAY') ?? '30');
const DAY_MS = 24 * 60 * 60 * 1000;

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

// A Groq vision model; JSON mode works alongside image input on this one,
// unlike the strict-schema models. Groq retires models without much notice (the
// previous default, qwen/qwen3.6-27b, now answers 404 model_not_found), so
// change it with `supabase secrets set GROQ_MODEL=...` rather than a redeploy.
const GROQ_MODEL = Deno.env.get('GROQ_MODEL') ?? 'qwen/qwen3.8-27b';

// Base64 inflates raw bytes by ~4/3, so this comfortably covers the app's
// 10 MB upload cap while staying under Groq's 20 MB per-request limit.
const MAX_BASE64_LENGTH = 14_000_000;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// The price rule below exists because of a real failure: on an Indian-format
// total like "1,34,900.00", naive regex parsing over OCR text picked the last
// comma-group ("900") instead of the whole number. Spelling the rule out for
// the model, with that exact example, is what keeps it from repeating that.
const PROMPT = `You are reading a purchase receipt or invoice image for a warranty-tracking app. Read it carefully and respond with ONLY a JSON object (no other text) with exactly these keys: product_name, brand, price, currency, purchase_date, seller, warranty_months, invoice_number, serial_number.

Rules:
- price: the final grand total actually paid, as a plain JSON number — no currency symbols, no thousands separators. A total printed as "1,34,900.00" (Indian lakh grouping) must become 134900.00, not 900 or 134.9. If several amounts appear (subtotal, tax, grand total), use the final grand total.
- currency: the ISO 4217 3-letter code (e.g. INR, USD). If no explicit currency is printed but the document mentions GST, CGST, SGST, IGST, HSN, or Rs./₹, use INR.
- purchase_date: the purchase or invoice date, formatted as YYYY-MM-DD.
- warranty_months: only if a warranty period is explicitly printed on the document, converted to whole months (e.g. "1 year" -> 12, "24 months" -> 24). Use null if no warranty period is stated — never guess a default.
- product_name: the main product or item purchased, not the store name.
- brand: the manufacturer/brand of the product, if identifiable separately from the product name. Otherwise null.
- seller: the name of the store or company that issued the receipt.
- invoice_number / serial_number: exactly as printed, otherwise null.

Use null (JSON null, not a string) for any field not supported by the document. Never fabricate a value — use null instead of guessing. Respond with the JSON object only.`;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });

  if (!GROQ_API_KEY) {
    return json({ error: 'Receipt scanning is not configured on the server.' }, 500);
  }

  const token = req.headers.get('Authorization')?.replace(/^Bearer /, '');
  const { data: auth } = token ? await admin.auth.getUser(token) : { data: { user: null } };
  const userId = auth.user?.id;
  if (!userId) return json({ error: 'You need to be signed in.' }, 401);

  let body: { fileBase64?: string; mimeType?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Invalid request.' }, 400);
  }

  const { fileBase64, mimeType } = body;
  if (!fileBase64 || !mimeType) {
    return json({ error: 'A file and its mime type are required.' }, 400);
  }
  if (!mimeType.startsWith('image/')) {
    return json({ error: 'Only images can be scanned.' }, 400);
  }
  if (fileBase64.length > MAX_BASE64_LENGTH) {
    return json({ error: 'That file is too large to scan.' }, 400);
  }

  // Counted before the call, so a failing request can't be retried for free.
  const since = new Date(Date.now() - DAY_MS).toISOString();
  const { count, error: countError } = await admin
    .from('receipt_scans')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', since);
  if (countError) {
    console.error('Counting scans failed', countError);
    return json({ error: 'The receipt could not be read.' }, 500);
  }
  if ((count ?? 0) >= SCANS_PER_DAY) {
    return json({ error: `You've reached today's limit of ${SCANS_PER_DAY} scanned receipts. Try again tomorrow, or enter it yourself.` }, 429);
  }
  await admin.from('receipt_scans').insert({ user_id: userId });
  // Rows older than the window no longer count, so they can go.
  await admin.from('receipt_scans').delete().eq('user_id', userId).lt('created_at', since);

  const groqRequest = {
    model: GROQ_MODEL,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: PROMPT },
          { type: 'image_url', image_url: { url: `data:${mimeType};base64,${fileBase64}` } },
        ],
      },
    ],
  };

  const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify(groqRequest),
  });

  if (!groqResponse.ok) {
    console.error('Groq request failed', groqResponse.status, await groqResponse.text());
    return json({ error: 'The receipt could not be read.' }, 502);
  }

  const result = await groqResponse.json();
  const text = result.choices?.[0]?.message?.content;
  if (typeof text !== 'string') {
    console.error('Groq response had no content', JSON.stringify(result).slice(0, 500));
    return json({ error: 'The receipt could not be read.' }, 502);
  }

  let fields: unknown;
  try {
    fields = JSON.parse(text);
  } catch {
    return json({ error: 'The receipt could not be read.' }, 502);
  }

  return json({ fields });
});
