-- Remove the demo admin account seeded by an old migration without embedding
-- credentials or attempting to recreate it on a fresh database.
DELETE FROM auth.users
WHERE lower(email) = 'admin@greaterheights.co.ls';
