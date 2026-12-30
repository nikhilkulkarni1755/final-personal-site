-- /oss now covers the Transformers backend work, so its new link can be liked too.
INSERT INTO pages (slug, title, type) VALUES
  ('/oss#transformers', 'Making more models work on vLLM', 'topic')
ON CONFLICT (slug) DO NOTHING;
