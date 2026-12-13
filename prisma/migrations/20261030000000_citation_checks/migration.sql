BEGIN TRY
BEGIN TRAN;

CREATE TABLE [dbo].[CitationCheck] (
    [id] NVARCHAR(1000) NOT NULL,
    [submissionId] NVARCHAR(1000) NOT NULL,
    [manuscriptKey] NVARCHAR(1000) NOT NULL,
    [requestHash] VARCHAR(64) NOT NULL,
    [claimText] NVARCHAR(max) NOT NULL,
    [sourceTitle] NVARCHAR(500) NOT NULL,
    [sourceUrl] NVARCHAR(1000),
    [evidenceText] NVARCHAR(max) NOT NULL,
    [resultJson] NVARCHAR(max) NOT NULL,
    [modelId] NVARCHAR(120) NOT NULL,
    [createdById] NVARCHAR(1000) NOT NULL,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [CitationCheck_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [CitationCheck_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [CitationCheck_requestHash_key] UNIQUE NONCLUSTERED ([requestHash]),
    CONSTRAINT [CitationCheck_submissionId_fkey] FOREIGN KEY ([submissionId]) REFERENCES [dbo].[Submission]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION
);
CREATE NONCLUSTERED INDEX [CitationCheck_submissionId_createdAt_idx] ON [dbo].[CitationCheck]([submissionId], [createdAt]);

COMMIT TRAN;
END TRY
BEGIN CATCH
IF @@TRANCOUNT > 0 BEGIN ROLLBACK TRAN; END;
THROW
END CATCH
