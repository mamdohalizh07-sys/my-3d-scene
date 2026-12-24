-- On its own: a new enum value cannot be used in the migration that adds it.
alter type public.platform add value if not exists 'youtube';
