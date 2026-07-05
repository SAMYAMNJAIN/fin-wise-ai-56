
-- Roles
CREATE TYPE public.app_role AS ENUM ('admin', 'user');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'user',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;

-- Profiles
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  monthly_income numeric(12,2) DEFAULT 0,
  savings_goal numeric(12,2) DEFAULT 0,
  currency text DEFAULT 'INR',
  demo_seed_key int,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own profile" ON public.profiles FOR ALL TO authenticated
  USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Auto-create profile + role on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, demo_seed_key)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)),
          (floor(random()*200)+1)::int);
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user');
  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Sample dataset (public read)
CREATE TABLE public.sample_transactions (
  id bigserial PRIMARY KEY,
  demo_user_id int NOT NULL,
  txn_date timestamptz NOT NULL,
  description text NOT NULL,
  amount numeric(12,2) NOT NULL,
  txn_type text NOT NULL,
  category text NOT NULL,
  payment_method text NOT NULL,
  bank_name text NOT NULL,
  city text NOT NULL
);
CREATE INDEX ON public.sample_transactions (demo_user_id);
GRANT SELECT ON public.sample_transactions TO authenticated, anon;
GRANT ALL ON public.sample_transactions TO service_role;
ALTER TABLE public.sample_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Sample data is public" ON public.sample_transactions FOR SELECT TO anon, authenticated USING (true);

-- User transactions
CREATE TABLE public.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  txn_date timestamptz NOT NULL,
  description text NOT NULL,
  amount numeric(12,2) NOT NULL,
  txn_type text NOT NULL CHECK (txn_type IN ('Income','Expense')),
  category text NOT NULL,
  payment_method text,
  bank_name text,
  city text,
  is_anomaly boolean DEFAULT false,
  anomaly_reason text,
  source text DEFAULT 'sample',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.transactions (user_id, txn_date DESC);
CREATE INDEX ON public.transactions (user_id, category);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.transactions TO authenticated;
GRANT ALL ON public.transactions TO service_role;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own transactions" ON public.transactions FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Budgets
CREATE TABLE public.budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category text NOT NULL,
  monthly_limit numeric(12,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, category)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.budgets TO authenticated;
GRANT ALL ON public.budgets TO service_role;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own budgets" ON public.budgets FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Chat history
CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user','assistant','system')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.chat_messages (user_id, created_at);
GRANT SELECT, INSERT, DELETE ON public.chat_messages TO authenticated;
GRANT ALL ON public.chat_messages TO service_role;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own chats" ON public.chat_messages FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Activity logs
CREATE TABLE public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action text NOT NULL,
  meta jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.activity_logs (user_id, created_at DESC);
GRANT SELECT, INSERT ON public.activity_logs TO authenticated;
GRANT ALL ON public.activity_logs TO service_role;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own activity" ON public.activity_logs FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own activity" ON public.activity_logs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Updated_at trigger
CREATE OR REPLACE FUNCTION public.tg_set_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- Seed a user's transactions from the sample dataset (idempotent-ish: only if empty)
CREATE OR REPLACE FUNCTION public.seed_demo_transactions_for_user(_user_id uuid)
RETURNS int LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  seed_key int;
  inserted int;
BEGIN
  IF EXISTS (SELECT 1 FROM public.transactions WHERE user_id = _user_id LIMIT 1) THEN
    RETURN 0;
  END IF;
  SELECT demo_seed_key INTO seed_key FROM public.profiles WHERE id = _user_id;
  IF seed_key IS NULL THEN seed_key := 1; END IF;

  INSERT INTO public.transactions
    (user_id, txn_date, description, amount, txn_type, category, payment_method, bank_name, city, source)
  SELECT _user_id, txn_date, description, amount, txn_type, category, payment_method, bank_name, city, 'sample'
  FROM public.sample_transactions
  WHERE demo_user_id = seed_key;
  GET DIAGNOSTICS inserted = ROW_COUNT;

  -- If seed_key produced too few, pull from a few neighbouring users to reach ~50+
  IF inserted < 40 THEN
    INSERT INTO public.transactions
      (user_id, txn_date, description, amount, txn_type, category, payment_method, bank_name, city, source)
    SELECT _user_id, txn_date, description, amount, txn_type, category, payment_method, bank_name, city, 'sample'
    FROM public.sample_transactions
    WHERE demo_user_id IN (((seed_key % 200)+1), ((seed_key+1) % 200 + 1), ((seed_key+2) % 200 + 1));
  END IF;

  RETURN (SELECT COUNT(*) FROM public.transactions WHERE user_id = _user_id);
END; $$;

GRANT EXECUTE ON FUNCTION public.seed_demo_transactions_for_user(uuid) TO authenticated;
