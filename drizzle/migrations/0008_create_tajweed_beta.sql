CREATE TABLE public.beta_testers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  teacher text CHECK (teacher IS NULL OR char_length(teacher) <= 100),
  under_18 boolean NOT NULL DEFAULT false,
  consented_at timestamptz NOT NULL DEFAULT now(),
  credential_hash text NOT NULL UNIQUE CHECK (char_length(credential_hash) = 64),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.beta_testers TO service_role;
ALTER TABLE public.beta_testers ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.beta_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tester_id uuid NOT NULL REFERENCES public.beta_testers(id) ON DELETE CASCADE,
  tester_name text NOT NULL CHECK (char_length(tester_name) BETWEEN 1 AND 100),
  teacher text CHECK (teacher IS NULL OR char_length(teacher) <= 100),
  sitting_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  surah integer CHECK (surah IS NULL OR surah BETWEEN 1 AND 114),
  first_ayah integer CHECK (first_ayah IS NULL OR first_ayah >= 1),
  last_ayah integer CHECK (last_ayah IS NULL OR last_ayah >= first_ayah),
  passages jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(passages) = 'array'),
  duration integer NOT NULL DEFAULT 0 CHECK (duration >= 0 AND duration <= 86400),
  red_count integer NOT NULL DEFAULT 0 CHECK (red_count >= 0),
  grey_count integer NOT NULL DEFAULT 0 CHECK (grey_count >= 0),
  gold_count integer NOT NULL DEFAULT 0 CHECK (gold_count >= 0),
  storage_path text NOT NULL UNIQUE,
  reviewed boolean NOT NULL DEFAULT false,
  teacher_notes text CHECK (teacher_notes IS NULL OR char_length(teacher_notes) <= 5000),
  teacher_labels jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(teacher_labels) = 'array'),
  reviewed_at timestamptz
);
GRANT ALL ON public.beta_sessions TO service_role;
ALTER TABLE public.beta_sessions ENABLE ROW LEVEL SECURITY;
CREATE INDEX beta_sessions_tester_reviewed_idx ON public.beta_sessions (tester_id, reviewed, reviewed_at DESC);
CREATE INDEX beta_sessions_sitting_idx ON public.beta_sessions (sitting_id, created_at);

CREATE TABLE public.beta_disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL,
  tester_id uuid NOT NULL REFERENCES public.beta_testers(id) ON DELETE CASCADE,
  word_key text NOT NULL CHECK (char_length(word_key) BETWEEN 1 AND 40),
  word_text text NOT NULL CHECK (char_length(word_text) BETWEEN 1 AND 300),
  mark text NOT NULL CHECK (mark IN ('wrong', 'skipped', 'unsure', 'gold')),
  issue text CHECK (issue IS NULL OR char_length(issue) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, word_key)
);
GRANT ALL ON public.beta_disputes TO service_role;
ALTER TABLE public.beta_disputes ENABLE ROW LEVEL SECURITY;
CREATE INDEX beta_disputes_tester_idx ON public.beta_disputes (tester_id, created_at DESC);
CREATE INDEX beta_disputes_session_idx ON public.beta_disputes (session_id);

COMMENT ON TABLE public.beta_testers IS 'Tajweed beta device testers; credential_hash is a SHA-256 hash, never the device credential.';
COMMENT ON TABLE public.beta_sessions IS 'Private recitation takes grouped by sitting; teacher_labels contains word key, text and teacher label objects.';
COMMENT ON TABLE public.beta_disputes IS 'Optional student disputes, owned by tester_id and intentionally writable before an offline session upload arrives.';