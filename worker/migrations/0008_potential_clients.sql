CREATE TABLE opportunities (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT 'primary' CHECK (owner_id = 'primary'),
  company TEXT NOT NULL CHECK(length(trim(company)) BETWEEN 1 AND 180),
  contact_name TEXT,
  email TEXT,
  phone TEXT,
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 160),
  stage TEXT NOT NULL DEFAULT 'New' CHECK(stage IN ('New','In Conversation','Proposal Sent','Negotiating','Signed','Lost','On Hold')),
  estimated_value REAL NOT NULL DEFAULT 0 CHECK(estimated_value BETWEEN 0 AND 999999999.99),
  proposal_deadline TEXT,
  submitted_date TEXT,
  follow_up_date TEXT,
  notes TEXT,
  documents_url TEXT,
  client_id TEXT REFERENCES clients(id) ON DELETE RESTRICT,
  project_id TEXT REFERENCES projects(id) ON DELETE RESTRICT,
  converted_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK ((client_id IS NULL AND converted_at IS NULL AND project_id IS NULL) OR (client_id IS NOT NULL AND converted_at IS NOT NULL AND stage = 'Signed'))
);
CREATE INDEX opportunities_follow_up_idx ON opportunities(follow_up_date, stage);
CREATE TRIGGER opportunity_conversion_preserved BEFORE UPDATE ON opportunities
WHEN OLD.converted_at IS NOT NULL AND (NEW.client_id IS NOT OLD.client_id OR NEW.project_id IS NOT OLD.project_id OR NEW.converted_at IS NOT OLD.converted_at OR NEW.stage != 'Signed')
BEGIN SELECT RAISE(ABORT, 'CHECK constraint failed: conversion history must be preserved'); END;
CREATE TRIGGER opportunity_history_preserved BEFORE DELETE ON opportunities
WHEN OLD.converted_at IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'FOREIGN KEY constraint failed: converted opportunity history'); END;
