-- Run after Prisma migration to set up full-text search on articles
-- This script is mounted into PostgreSQL via Docker and runs on init

-- Note: The search_vector column is defined in Prisma schema as Unsupported("tsvector")
-- This script creates the trigger to keep it updated automatically

CREATE OR REPLACE FUNCTION articles_search_vector_update() RETURNS trigger AS $$
BEGIN
  NEW."searchVector" :=
    setweight(to_tsvector('english', COALESCE(NEW.title, '')), 'A') ||
    setweight(to_tsvector('english', COALESCE(NEW.abstract, '')), 'B') ||
    setweight(to_tsvector('english', array_to_string(NEW.keywords, ' ')), 'C');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- The trigger will be created after the Article table exists (post-migration)
-- Run this manually after first migration:
-- CREATE TRIGGER articles_search_vector_trigger
--   BEFORE INSERT OR UPDATE ON "Article"
--   FOR EACH ROW EXECUTE FUNCTION articles_search_vector_update();
