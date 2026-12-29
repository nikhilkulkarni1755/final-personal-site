// Edge Function for Voice Agent - Audio Transcription & LLM Processing
// Handles audio upload, Deepgram transcription, and sends to LLM service

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface WhisperResponse {
  text: string;
}

interface CommandResult {
  success: boolean;
  message: string;
  transcript: string;
  command?: {
    action: string;
    drug?: string;
    quantity?: number;
  };
  new_balance?: number;
}

// Opus speech is well under this for a minute; longer audio costs more to transcribe.
const MAX_AUDIO_BYTES = 1_000_000;

function env(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`${name} not configured`);
  return value;
}

/**
 * Counts this request against the daily limits. Returns why it is refused, or null.
 * Cloudflare sets CF-Connecting-IP and rejects a forged one; X-Forwarded-For can be faked.
 */
async function claimRequest(req: Request): Promise<string | null> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(env('IP_HASH_KEY')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = await crypto.subtle.sign('HMAC', key, encoder.encode(req.headers.get('CF-Connecting-IP') ?? '0.0.0.0'));
  const ipHash = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

  const serviceRoleKey = env('SUPABASE_SERVICE_ROLE_KEY');
  const response = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/claim_voice_request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` },
    body: JSON.stringify({ p_ip_hash: ipHash }),
  });
  if (!response.ok) throw new Error(`Voice limit check failed: ${response.status}`);
  return await response.json();
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Get Deepgram API key from environment
    const deepgramApiKey = env('DEEPGRAM_API_KEY');
    const llmServiceKey = env('LLM_SERVICE_KEY');

    // Parse multipart form data to get audio file
    const formData = await req.formData();
    const audioFile = formData.get('audio') as File;
    const userId = formData.get('user_id') as string;

    if (!audioFile) {
      return new Response(
        JSON.stringify({ success: false, message: 'No audio file provided' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      );
    }

    if (audioFile.size > MAX_AUDIO_BYTES) {
      return new Response(
        JSON.stringify({ success: false, message: 'That recording is too long. Keep it under a minute.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 413 }
      );
    }

    const refused = await claimRequest(req);
    if (refused) {
      return new Response(
        JSON.stringify({ success: false, message: refused }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 429 }
      );
    }

    console.log(`🎤 Received audio file: ${audioFile.name}, size: ${audioFile.size} bytes`);

    // Step 1: Transcribe audio using Deepgram API
    // Convert audio file to ArrayBuffer
    const audioBuffer = await audioFile.arrayBuffer();

    // Deepgram API endpoint
    const deepgramUrl = 'https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true';

    console.log(`🎙️ Calling Deepgram API...`);

    const deepgramResponse = await fetch(deepgramUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Token ${deepgramApiKey}`,
        'Content-Type': 'audio/webm',
      },
      body: audioBuffer,
    });

    if (!deepgramResponse.ok) {
      const error = await deepgramResponse.text();
      console.error('Deepgram API error:', error);
      throw new Error(`Deepgram API failed: ${deepgramResponse.status} - ${error}`);
    }

    const deepgramData = await deepgramResponse.json();
    const transcript = deepgramData.results?.channels?.[0]?.alternatives?.[0]?.transcript?.trim() || '';

    if (!transcript) {
      throw new Error('No transcript returned from Deepgram');
    }

    console.log(`📝 Transcript: "${transcript}"`);

    // Step 2: Send transcript to LLM service
    console.log(`🤖 Calling LLM service with user_id: ${userId}`);

    const llmServiceUrl = 'https://final-personal-site.onrender.com/process';
    const llmResponse = await fetch(llmServiceUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Service-Key': llmServiceKey,
      },
      body: JSON.stringify({
        user_id: userId,
        query: transcript,
      }),
    });

    if (!llmResponse.ok) {
      const errorText = await llmResponse.text();
      console.error('LLM service error:', errorText);
      throw new Error(`LLM service failed: ${llmResponse.status} - ${errorText}`);
    }

    const llmResult = await llmResponse.json();
    console.log(`✅ LLM Response: ${llmResult.response}`);

    // Return result in the expected format
    return new Response(
      JSON.stringify({
        success: llmResult.success,
        message: llmResult.response,
        transcript: transcript,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in voice-agent function:', error);
    return new Response(
      JSON.stringify({
        success: false,
        message: error instanceof Error ? error.message : 'Unknown error occurred',
        transcript: '',
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    );
  }
});

