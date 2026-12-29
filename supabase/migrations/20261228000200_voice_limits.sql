-- Every voice request costs Deepgram and OpenAI credit, and nothing limited
-- them. The voice-agent function calls claim_voice_request() before it spends:
-- 10 a day per address, 100 a day across everyone.

CREATE TABLE voice_requests (
    ip_hash    TEXT        NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE voice_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON voice_requests FROM anon, authenticated;

-- Returns why the request is refused, or NULL once it is counted.
CREATE FUNCTION claim_voice_request(p_ip_hash TEXT)
RETURNS TEXT
LANGUAGE plpgsql SET search_path = public
AS $$
BEGIN
    -- One at a time, so requests sent together cannot all pass the count.
    LOCK TABLE voice_requests IN SHARE ROW EXCLUSIVE MODE;
    DELETE FROM voice_requests WHERE created_at < NOW() - INTERVAL '1 day';

    IF (SELECT COUNT(*) FROM voice_requests WHERE ip_hash = p_ip_hash) >= 10 THEN
        RETURN 'You have used all 10 voice requests for today. Try again tomorrow.';
    END IF;
    IF (SELECT COUNT(*) FROM voice_requests) >= 100 THEN
        RETURN 'The voice demo has reached its limit for today. Try again tomorrow.';
    END IF;

    INSERT INTO voice_requests (ip_hash) VALUES (p_ip_hash);
    RETURN NULL;
END;
$$;

-- Only the voice-agent function may claim; the browser would use up the budget.
REVOKE EXECUTE ON FUNCTION claim_voice_request(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION claim_voice_request(TEXT) TO service_role;

NOTIFY pgrst, 'reload schema';
