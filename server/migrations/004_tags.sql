-- Tags por usuário (antes ficavam só no localStorage do navegador).
--
-- Uma linha por tag, para que dois aparelhos editando tags diferentes não se sobrescrevam.
-- O id é texto porque as tarefas já guardam os ids criados no navegador ('1'..'6' são as
-- tags padrão). Sem FK, como em tasks.
--
-- tag_libraries marca quem já recebeu a lista inicial: sem ela, um usuário que apagasse
-- todas as tags voltaria a ganhar as padrão no próximo acesso.

CREATE TABLE tags (
  user_id    text        NOT NULL,
  id         text        NOT NULL,
  name       text        NOT NULL,
  color      text        NOT NULL,
  type       text        NOT NULL,
  seq        bigint      GENERATED ALWAYS AS IDENTITY,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, id)
);

CREATE TABLE tag_libraries (
  user_id    text        PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);
