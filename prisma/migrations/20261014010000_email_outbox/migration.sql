BEGIN TRY

BEGIN TRAN;

-- CreateTable
CREATE TABLE [dbo].[EmailDelivery] (
    [id] NVARCHAR(1000) NOT NULL,
    [payload] NVARCHAR(max) NOT NULL,
    [attempts] INT NOT NULL CONSTRAINT [EmailDelivery_attempts_df] DEFAULT 0,
    [nextAttemptAt] DATETIME2 NOT NULL CONSTRAINT [EmailDelivery_nextAttemptAt_df] DEFAULT CURRENT_TIMESTAMP,
    [lockedUntil] DATETIME2,
    [sentAt] DATETIME2,
    [failedAt] DATETIME2,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [EmailDelivery_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [EmailDelivery_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateIndex
CREATE NONCLUSTERED INDEX [EmailDelivery_sentAt_failedAt_nextAttemptAt_idx] ON [dbo].[EmailDelivery]([sentAt], [failedAt], [nextAttemptAt]);

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
