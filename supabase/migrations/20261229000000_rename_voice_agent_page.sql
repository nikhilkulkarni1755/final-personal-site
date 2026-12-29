-- The voice demo moved to /voice-agent. Rename its row instead of adding one,
-- so its views and likes come with it.
UPDATE pages SET slug = '/voice-agent', title = 'Voice ordering agent'
WHERE slug = '/spearfishing/voice-agent';
