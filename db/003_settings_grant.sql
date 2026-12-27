-- The client upserts {user_id, data}; the row policies already limit user_id to the caller.
grant insert (user_id), update (user_id) on settings to authenticated;
