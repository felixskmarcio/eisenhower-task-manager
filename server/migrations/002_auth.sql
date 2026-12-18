-- Login próprio (fase 3): credenciais e refresh tokens.
--
-- credentials: uma linha por usuário que entra por e-mail e senha. O e-mail é único
-- (sem diferenciar maiúsculas). user_id aponta para profiles.id (sem FK por ora, como
-- em tasks). password_hash guarda o formato "scrypt$..." ou um hash bcrypt importado
-- do Supabase, que é trocado por scrypt no primeiro login correto.
-- refresh_tokens: só o SHA-256 do token é guardado; o token em si vai uma vez ao cliente.

CREATE TABLE credentials (
  user_id       text PRIMARY KEY,
  email         text        NOT NULL,
  password_hash text        NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX credentials_email_key ON credentials (lower(email));

CREATE TABLE refresh_tokens (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    text        NOT NULL,
  token_hash text        NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX refresh_tokens_user_idx ON refresh_tokens (user_id);
