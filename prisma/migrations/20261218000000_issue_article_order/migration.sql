ALTER TABLE [dbo].[Article]
ADD [issuePosition] INT NOT NULL CONSTRAINT [Article_issuePosition_df] DEFAULT 0;
