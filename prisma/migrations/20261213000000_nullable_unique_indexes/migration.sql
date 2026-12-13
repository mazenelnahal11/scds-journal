-- Optional identifiers must allow multiple absent values while remaining unique when supplied.
-- SQL Server UNIQUE constraints admit only one NULL; filtered indexes express the intended rule.
BEGIN TRY
    BEGIN TRAN;

    ALTER TABLE [dbo].[User] DROP CONSTRAINT [User_orcidId_key];
    CREATE UNIQUE NONCLUSTERED INDEX [User_orcidId_key]
        ON [dbo].[User]([orcidId]) WHERE [orcidId] IS NOT NULL;

    ALTER TABLE [dbo].[Review] DROP CONSTRAINT [Review_invitationToken_key];
    CREATE UNIQUE NONCLUSTERED INDEX [Review_invitationToken_key]
        ON [dbo].[Review]([invitationToken]) WHERE [invitationToken] IS NOT NULL;

    ALTER TABLE [dbo].[Article] DROP CONSTRAINT [Article_doi_key];
    CREATE UNIQUE NONCLUSTERED INDEX [Article_doi_key]
        ON [dbo].[Article]([doi]) WHERE [doi] IS NOT NULL;

    COMMIT TRAN;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRAN;
    THROW;
END CATCH;
