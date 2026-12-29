-- The homepage is now the first topic, so its links can be liked too.
INSERT INTO pages (slug, title, type) VALUES
  ('/#resume', 'I build AI agents and fix the engines that run them', 'topic'),
  ('/#iridium', 'Iridium runs LinkedIn from a chat', 'topic'),
  ('/#oss', 'Six pull requests merged', 'topic'),
  ('/#watch', 'Not technical?', 'topic')
ON CONFLICT (slug) DO NOTHING;
