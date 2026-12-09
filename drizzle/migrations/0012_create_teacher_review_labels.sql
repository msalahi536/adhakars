CREATE TABLE public.teacher_labels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.beta_sessions(id) ON DELETE CASCADE,
  word_key text NOT NULL CHECK (char_length(word_key) BETWEEN 1 AND 40),
  word_text text NOT NULL CHECK (char_length(word_text) BETWEEN 1 AND 300),
  app_status text NOT NULL CHECK (app_status IN ('correct', 'wrong', 'skipped', 'unsure', 'gold', 'extra')),
  app_issue text CHECK (app_issue IS NULL OR char_length(app_issue) <= 200),
  teacher_verdict text NOT NULL CHECK (teacher_verdict IN ('app_right', 'app_wrong', 'different', 'missed')),
  teacher_type text CHECK (teacher_type IS NULL OR teacher_type IN ('correct', 'wrong-letter', 'harakah', 'madd', 'ghunnah', 'qalqalah', 'tafkhim', 'shaddah', 'stop-start', 'other')),
  note text CHECK (note IS NULL OR char_length(note) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, word_key)
);
GRANT ALL ON public.teacher_labels TO service_role;
ALTER TABLE public.teacher_labels ENABLE ROW LEVEL SECURITY;
CREATE INDEX teacher_labels_session_idx ON public.teacher_labels (session_id, created_at);
CREATE INDEX teacher_labels_created_idx ON public.teacher_labels (created_at DESC);
COMMENT ON TABLE public.teacher_labels IS 'Private Tajweed teacher verdicts. Accessible only through server-verified teacher credentials; students receive the simplified feedback projection on beta_sessions.';