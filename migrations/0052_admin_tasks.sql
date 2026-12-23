-- Admin to do: tasks with area = 'admin' can say what they are about, what they hold up and who they wait for.
ALTER TABLE tasks ADD COLUMN detail TEXT;
ALTER TABLE tasks ADD COLUMN holds_up TEXT;
ALTER TABLE tasks ADD COLUMN waiting_for TEXT;             -- set when the next move is someone else's
ALTER TABLE tasks ADD COLUMN sort INTEGER NOT NULL DEFAULT 0;
ALTER TABLE tasks ADD COLUMN list_key TEXT;                -- fixed name from a loaded list, so loading again never makes a double
ALTER TABLE tasks ADD COLUMN loaded TEXT;                  -- what the list last said (JSON), to tell Jordan's own edits apart
CREATE UNIQUE INDEX tasks_list_key ON tasks (list_key) WHERE list_key IS NOT NULL;
