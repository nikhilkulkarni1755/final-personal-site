-- The public key ships in the browser, so whatever anon can read is public.
-- Until now that was every visit (city, browser, referrer, hashed IP), every
-- visitor ID behind a like, and every open session; anon could also delete any
-- like or session. The site still writes these rows, but reads them only
-- through the functions below, each scoped to the ID the caller already holds.

DROP POLICY "Public read page_views" ON page_views;
DROP POLICY "Public read likes" ON likes;
DROP POLICY "Public delete own likes" ON likes;
DROP POLICY "Public read active_sessions" ON active_sessions;
DROP POLICY "Public insert active_sessions" ON active_sessions;
DROP POLICY "Public update active_sessions" ON active_sessions;
DROP POLICY "Public delete active_sessions" ON active_sessions;

REVOKE ALL ON page_views, likes, interactions, active_sessions FROM anon, authenticated;
GRANT INSERT ON page_views, likes, interactions TO anon, authenticated;

CREATE FUNCTION has_liked(p_page_id UUID, p_fingerprint TEXT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM likes
         WHERE page_id = p_page_id AND anonymous_fingerprint = p_fingerprint
    );
$$;

CREATE FUNCTION remove_like(p_page_id UUID, p_fingerprint TEXT)
RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
    DELETE FROM likes
     WHERE page_id = p_page_id AND anonymous_fingerprint = p_fingerprint;
$$;

-- Records that a session is on a page and returns how many are. Clearing the
-- expired ones here is what cleanup_stale_sessions() was written for; nothing
-- ever called it.
CREATE FUNCTION heartbeat(p_session_id TEXT, p_page_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
    INSERT INTO active_sessions (session_id, page_id)
    VALUES (p_session_id, p_page_id)
    ON CONFLICT (session_id)
    DO UPDATE SET page_id = EXCLUDED.page_id, last_heartbeat = NOW();

    PERFORM cleanup_stale_sessions();

    RETURN (SELECT COUNT(*) FROM active_sessions WHERE page_id = p_page_id);
END;
$$;

CREATE FUNCTION end_session(p_session_id TEXT)
RETURNS VOID
LANGUAGE sql SECURITY DEFINER SET search_path = public
AS $$
    DELETE FROM active_sessions WHERE session_id = p_session_id;
$$;

-- Every like is anonymous, so user_id is always NULL. NULLS NOT DISTINCT made
-- those equal, and a page refused every like after its first.
ALTER TABLE likes DROP CONSTRAINT likes_user_unique;
ALTER TABLE likes ADD CONSTRAINT likes_user_unique UNIQUE (page_id, user_id);

-- anon cannot insert pages, so a page without a row records no views and shows
-- no like button. These two shipped without one.
INSERT INTO pages (slug, title, type) VALUES
    ('/interesting-finds', 'Interesting Finds', 'other'),
    ('/bot', 'Bot Disclosure', 'other')
ON CONFLICT (slug) DO NOTHING;

NOTIFY pgrst, 'reload schema';
