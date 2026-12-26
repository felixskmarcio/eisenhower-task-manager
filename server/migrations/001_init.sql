-- Esquema inicial do Task Eagle Eye no Postgres próprio.
--
-- Espelha as tabelas que existem hoje no Supabase (src/integrations/supabase/types.ts):
-- profiles, tasks e audit_logs. A tabela "test" do Supabase não é migrada.
--
-- Decisões (ver server/README.md):
--  * IDs de usuário são TEXT, não UUID: hoje há usuários do Firebase (uid com 28
--    caracteres) e do Supabase (uuid) misturados. Na fase de login próprio eles
--    serão unificados.
--  * Sem chave estrangeira tasks.user_id -> profiles.id por enquanto: o Supabase
--    não tinha essa relação e podem existir tarefas de usuários sem perfil. A FK
--    entra depois que os dados forem importados e limpos.
--  * Restrições de domínio (urgência 1-10 etc.) ficam na API, não no banco, para
--    que a importação dos dados antigos nunca falhe por um valor fora do padrão.
--  * start_date não existe no Supabase (lá só há due_date), mas o front-end usa
--    start_date. Mantemos as duas colunas.

CREATE TABLE profiles (
  id            text PRIMARY KEY,
  nome          text,
  email         text,
  foto_url      text,
  role          text        NOT NULL DEFAULT 'USER',
  active        boolean     NOT NULL DEFAULT true,
  criado_em     timestamptz NOT NULL DEFAULT now(),
  atualizado_em timestamptz NOT NULL DEFAULT now()
);

-- Não é UNIQUE de propósito: o mesmo e-mail pode ter um perfil do Firebase e outro
-- do Supabase. A unicidade é decidida na fase de login.
CREATE INDEX profiles_email_idx ON profiles (lower(email));

CREATE TABLE tasks (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      text        NOT NULL,
  title        text        NOT NULL,
  description  text,
  urgency      smallint,
  importance   smallint,
  quadrant     smallint,
  completed    boolean     NOT NULL DEFAULT false,
  completed_at timestamptz,
  start_date   timestamptz,
  due_date     timestamptz,
  tags         text[]      NOT NULL DEFAULT '{}',
  time_spent   integer     NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX tasks_user_created_idx ON tasks (user_id, created_at DESC);

CREATE TABLE audit_logs (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    text        NOT NULL,
  action     text        NOT NULL,
  table_name text        NOT NULL,
  record_id  text,
  old_data   jsonb,
  new_data   jsonb,
  ip_address text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX audit_logs_user_created_idx ON audit_logs (user_id, created_at DESC);
