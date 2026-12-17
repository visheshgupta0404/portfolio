-- Phase 6: browser error log (no personal data: message, page path, browser family only).
CREATE TABLE client_errors (
  id INTEGER PRIMARY KEY,
  at TEXT NOT NULL DEFAULT (datetime('now')),
  message TEXT NOT NULL CHECK (length(message) <= 300),
  source TEXT NOT NULL DEFAULT '' CHECK (length(source) <= 200),
  stack TEXT NOT NULL DEFAULT '' CHECK (length(stack) <= 1500),
  browser TEXT NOT NULL DEFAULT '' CHECK (length(browser) <= 40),
  count INTEGER NOT NULL DEFAULT 1,
  UNIQUE (message, source)
);
