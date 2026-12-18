-- OAuth do Google, próprio (fase 6): login com Google sem depender do Firebase.
--
-- google_identities: uma linha por conta Google vinculada a um perfil. google_sub é o "sub"
-- do token do Google (estável, ao contrário do e-mail) e é único. Sem FK para profiles.id,
-- pelo mesmo motivo de credentials/tasks (ver migrations/001 e 002).
--
-- Um perfil pode ter login por senha (credentials), por Google (google_identities), ou
-- os dois ao mesmo tempo -- não são mutuamente exclusivos.

CREATE TABLE google_identities (
  user_id    text        NOT NULL,
  google_sub text        PRIMARY KEY,
  email      text        NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX google_identities_user_idx ON google_identities (user_id);
