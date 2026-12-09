ALTER TABLE public.beta_sessions ADD COLUMN uploaded_at timestamptz;
CREATE INDEX beta_sessions_tester_uploaded_idx ON public.beta_sessions (tester_id, uploaded_at DESC);
COMMENT ON COLUMN public.beta_sessions.uploaded_at IS 'Set only after the private recitation ZIP is stored; incomplete takes remain private and are not ready for teacher review.';