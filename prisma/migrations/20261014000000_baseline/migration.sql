BEGIN TRY

BEGIN TRAN;

-- CreateTable
CREATE TABLE [dbo].[User] (
    [id] NVARCHAR(1000) NOT NULL,
    [email] NVARCHAR(1000) NOT NULL,
    [emailVerified] DATETIME2,
    [passwordHash] NVARCHAR(1000),
    [name] NVARCHAR(1000) NOT NULL,
    [displayName] NVARCHAR(1000),
    [bio] NVARCHAR(max),
    [affiliation] NVARCHAR(1000),
    [country] NVARCHAR(1000),
    [orcidId] NVARCHAR(1000),
    [avatarUrl] NVARCHAR(1000),
    [role] NVARCHAR(1000) NOT NULL CONSTRAINT [User_role_df] DEFAULT 'AUTHOR',
    [isActive] BIT NOT NULL CONSTRAINT [User_isActive_df] DEFAULT 1,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [User_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    [deletedAt] DATETIME2,
    CONSTRAINT [User_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [User_email_key] UNIQUE NONCLUSTERED ([email]),
    CONSTRAINT [User_orcidId_key] UNIQUE NONCLUSTERED ([orcidId])
);

-- CreateTable
CREATE TABLE [dbo].[ResearchCluster] (
    [id] NVARCHAR(1000) NOT NULL,
    [name] NVARCHAR(1000) NOT NULL,
    [slug] NVARCHAR(1000) NOT NULL,
    [description] NVARCHAR(max),
    [iconKey] NVARCHAR(1000),
    [sortOrder] INT NOT NULL CONSTRAINT [ResearchCluster_sortOrder_df] DEFAULT 0,
    CONSTRAINT [ResearchCluster_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [ResearchCluster_name_key] UNIQUE NONCLUSTERED ([name]),
    CONSTRAINT [ResearchCluster_slug_key] UNIQUE NONCLUSTERED ([slug])
);

-- CreateTable
CREATE TABLE [dbo].[Volume] (
    [id] NVARCHAR(1000) NOT NULL,
    [number] INT NOT NULL,
    [year] INT NOT NULL,
    CONSTRAINT [Volume_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Volume_number_key] UNIQUE NONCLUSTERED ([number])
);

-- CreateTable
CREATE TABLE [dbo].[Issue] (
    [id] NVARCHAR(1000) NOT NULL,
    [number] INT NOT NULL,
    [title] NVARCHAR(1000),
    [description] NVARCHAR(max),
    [coverImageUrl] NVARCHAR(1000),
    [status] NVARCHAR(1000) NOT NULL CONSTRAINT [Issue_status_df] DEFAULT 'UPCOMING',
    [publishedAt] DATETIME2,
    [deadline] DATETIME2,
    [volumeId] NVARCHAR(1000) NOT NULL,
    CONSTRAINT [Issue_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Issue_volumeId_number_key] UNIQUE NONCLUSTERED ([volumeId],[number])
);

-- CreateTable
CREATE TABLE [dbo].[Submission] (
    [id] NVARCHAR(1000) NOT NULL,
    [title] NVARCHAR(1000) NOT NULL,
    [abstract] NVARCHAR(max) NOT NULL,
    [keywords] NVARCHAR(max) NOT NULL CONSTRAINT [Submission_keywords_df] DEFAULT '',
    [articleType] NVARCHAR(1000) NOT NULL CONSTRAINT [Submission_articleType_df] DEFAULT 'RESEARCH_ARTICLE',
    [status] NVARCHAR(1000) NOT NULL CONSTRAINT [Submission_status_df] DEFAULT 'DRAFT',
    [manuscriptUrl] NVARCHAR(1000),
    [coverLetterUrl] NVARCHAR(1000),
    [supplementaryUrls] NVARCHAR(max) NOT NULL CONSTRAINT [Submission_supplementaryUrls_df] DEFAULT '',
    [clusterId] NVARCHAR(1000),
    [submittedById] NVARCHAR(1000) NOT NULL,
    [assignedEditorId] NVARCHAR(1000),
    [submittedAt] DATETIME2,
    [deskReviewedAt] DATETIME2,
    [finalDecisionAt] DATETIME2,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [Submission_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    [deletedAt] DATETIME2,
    CONSTRAINT [Submission_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[SubmissionAuthor] (
    [id] NVARCHAR(1000) NOT NULL,
    [submissionId] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000),
    [name] NVARCHAR(1000) NOT NULL,
    [email] NVARCHAR(1000) NOT NULL,
    [affiliation] NVARCHAR(1000),
    [isCorresponding] BIT NOT NULL CONSTRAINT [SubmissionAuthor_isCorresponding_df] DEFAULT 0,
    [order] INT NOT NULL,
    CONSTRAINT [SubmissionAuthor_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Revision] (
    [id] NVARCHAR(1000) NOT NULL,
    [submissionId] NVARCHAR(1000) NOT NULL,
    [versionNumber] INT NOT NULL,
    [manuscriptUrl] NVARCHAR(1000) NOT NULL,
    [responseLetterUrl] NVARCHAR(1000),
    [submittedAt] DATETIME2 NOT NULL CONSTRAINT [Revision_submittedAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [Revision_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Review] (
    [id] NVARCHAR(1000) NOT NULL,
    [submissionId] NVARCHAR(1000) NOT NULL,
    [reviewerId] NVARCHAR(1000) NOT NULL,
    [round] INT NOT NULL CONSTRAINT [Review_round_df] DEFAULT 1,
    [decision] NVARCHAR(1000),
    [confidentialComments] NVARCHAR(max),
    [commentsToAuthor] NVARCHAR(max),
    [recommendation] NVARCHAR(1000),
    [scores] NVARCHAR(max),
    [isComplete] BIT NOT NULL CONSTRAINT [Review_isComplete_df] DEFAULT 0,
    [invitationStatus] NVARCHAR(1000) NOT NULL CONSTRAINT [Review_invitationStatus_df] DEFAULT 'PENDING',
    [invitationToken] NVARCHAR(1000),
    [dueDate] DATETIME2,
    [completedAt] DATETIME2,
    [lastRemindedAt] DATETIME2,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [Review_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [Review_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Review_invitationToken_key] UNIQUE NONCLUSTERED ([invitationToken])
);

-- CreateTable
CREATE TABLE [dbo].[SubmissionEvent] (
    [id] NVARCHAR(1000) NOT NULL,
    [submissionId] NVARCHAR(1000) NOT NULL,
    [eventType] NVARCHAR(1000) NOT NULL,
    [description] NVARCHAR(max) NOT NULL,
    [actorId] NVARCHAR(1000),
    [metadata] NVARCHAR(max),
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [SubmissionEvent_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [SubmissionEvent_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Article] (
    [id] NVARCHAR(1000) NOT NULL,
    [submissionId] NVARCHAR(1000) NOT NULL,
    [title] NVARCHAR(1000) NOT NULL,
    [abstract] NVARCHAR(max) NOT NULL,
    [keywords] NVARCHAR(max) NOT NULL CONSTRAINT [Article_keywords_df] DEFAULT '',
    [articleType] NVARCHAR(1000) NOT NULL,
    [doi] NVARCHAR(1000),
    [pdfUrl] NVARCHAR(1000) NOT NULL,
    [htmlUrl] NVARCHAR(1000),
    [thumbnailUrl] NVARCHAR(1000),
    [viewCount] INT NOT NULL CONSTRAINT [Article_viewCount_df] DEFAULT 0,
    [downloadCount] INT NOT NULL CONSTRAINT [Article_downloadCount_df] DEFAULT 0,
    [citationCount] INT NOT NULL CONSTRAINT [Article_citationCount_df] DEFAULT 0,
    [clusterId] NVARCHAR(1000),
    [issueId] NVARCHAR(1000),
    [publishedAt] DATETIME2 NOT NULL CONSTRAINT [Article_publishedAt_df] DEFAULT CURRENT_TIMESTAMP,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [Article_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    [updatedAt] DATETIME2 NOT NULL,
    CONSTRAINT [Article_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Article_submissionId_key] UNIQUE NONCLUSTERED ([submissionId]),
    CONSTRAINT [Article_doi_key] UNIQUE NONCLUSTERED ([doi])
);

-- CreateTable
CREATE TABLE [dbo].[ArticleAuthor] (
    [id] NVARCHAR(1000) NOT NULL,
    [articleId] NVARCHAR(1000) NOT NULL,
    [name] NVARCHAR(1000) NOT NULL,
    [email] NVARCHAR(1000),
    [affiliation] NVARCHAR(1000),
    [orcidId] NVARCHAR(1000),
    [isCorresponding] BIT NOT NULL CONSTRAINT [ArticleAuthor_isCorresponding_df] DEFAULT 0,
    [order] INT NOT NULL,
    CONSTRAINT [ArticleAuthor_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Citation] (
    [id] NVARCHAR(1000) NOT NULL,
    [articleId] NVARCHAR(1000) NOT NULL,
    [raw] NVARCHAR(max) NOT NULL,
    [doi] NVARCHAR(1000),
    CONSTRAINT [Citation_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[EditorialBoardMember] (
    [id] NVARCHAR(1000) NOT NULL,
    [name] NVARCHAR(1000) NOT NULL,
    [title] NVARCHAR(1000) NOT NULL,
    [affiliation] NVARCHAR(1000) NOT NULL,
    [bio] NVARCHAR(max),
    [photoUrl] NVARCHAR(1000),
    [role] NVARCHAR(1000) NOT NULL,
    [email] NVARCHAR(1000),
    [orcidId] NVARCHAR(1000),
    [expertise] NVARCHAR(max) NOT NULL CONSTRAINT [EditorialBoardMember_expertise_df] DEFAULT '',
    [sortOrder] INT NOT NULL CONSTRAINT [EditorialBoardMember_sortOrder_df] DEFAULT 0,
    [isActive] BIT NOT NULL CONSTRAINT [EditorialBoardMember_isActive_df] DEFAULT 1,
    CONSTRAINT [EditorialBoardMember_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[SectionEditorArea] (
    [id] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [clusterId] NVARCHAR(1000) NOT NULL,
    CONSTRAINT [SectionEditorArea_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [SectionEditorArea_userId_clusterId_key] UNIQUE NONCLUSTERED ([userId],[clusterId])
);

-- CreateTable
CREATE TABLE [dbo].[Announcement] (
    [id] NVARCHAR(1000) NOT NULL,
    [title] NVARCHAR(1000) NOT NULL,
    [body] NVARCHAR(max) NOT NULL,
    [type] NVARCHAR(1000) NOT NULL CONSTRAINT [Announcement_type_df] DEFAULT 'general',
    [isPublished] BIT NOT NULL CONSTRAINT [Announcement_isPublished_df] DEFAULT 0,
    [publishedAt] DATETIME2,
    [expiresAt] DATETIME2,
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [Announcement_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [Announcement_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[CallForPapers] (
    [id] NVARCHAR(1000) NOT NULL,
    [title] NVARCHAR(1000) NOT NULL,
    [description] NVARCHAR(max) NOT NULL,
    [guestEditors] NVARCHAR(max) NOT NULL CONSTRAINT [CallForPapers_guestEditors_df] DEFAULT '',
    [deadline] DATETIME2 NOT NULL,
    [isActive] BIT NOT NULL CONSTRAINT [CallForPapers_isActive_df] DEFAULT 1,
    [clusterId] NVARCHAR(1000),
    [createdAt] DATETIME2 NOT NULL CONSTRAINT [CallForPapers_createdAt_df] DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT [CallForPapers_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Account] (
    [id] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [type] NVARCHAR(1000) NOT NULL,
    [provider] NVARCHAR(1000) NOT NULL,
    [providerAccountId] NVARCHAR(1000) NOT NULL,
    [refresh_token] NVARCHAR(max),
    [access_token] NVARCHAR(max),
    [expires_at] INT,
    [token_type] NVARCHAR(1000),
    [scope] NVARCHAR(1000),
    [id_token] NVARCHAR(max),
    [session_state] NVARCHAR(1000),
    CONSTRAINT [Account_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Account_provider_providerAccountId_key] UNIQUE NONCLUSTERED ([provider],[providerAccountId])
);

-- CreateTable
CREATE TABLE [dbo].[Session] (
    [id] NVARCHAR(1000) NOT NULL,
    [sessionToken] NVARCHAR(1000) NOT NULL,
    [userId] NVARCHAR(1000) NOT NULL,
    [expires] DATETIME2 NOT NULL,
    CONSTRAINT [Session_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Session_sessionToken_key] UNIQUE NONCLUSTERED ([sessionToken])
);

-- CreateTable
CREATE TABLE [dbo].[VerificationToken] (
    [identifier] NVARCHAR(1000) NOT NULL,
    [token] NVARCHAR(1000) NOT NULL,
    [expires] DATETIME2 NOT NULL,
    CONSTRAINT [VerificationToken_token_key] UNIQUE NONCLUSTERED ([token]),
    CONSTRAINT [VerificationToken_identifier_token_key] UNIQUE NONCLUSTERED ([identifier],[token])
);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Issue_volumeId_idx] ON [dbo].[Issue]([volumeId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Submission_clusterId_idx] ON [dbo].[Submission]([clusterId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Submission_submittedById_idx] ON [dbo].[Submission]([submittedById]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Submission_status_idx] ON [dbo].[Submission]([status]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Review_submissionId_idx] ON [dbo].[Review]([submissionId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Review_reviewerId_idx] ON [dbo].[Review]([reviewerId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Article_clusterId_idx] ON [dbo].[Article]([clusterId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Article_issueId_idx] ON [dbo].[Article]([issueId]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Article_publishedAt_idx] ON [dbo].[Article]([publishedAt]);

-- CreateIndex
CREATE NONCLUSTERED INDEX [Article_viewCount_idx] ON [dbo].[Article]([viewCount]);

-- AddForeignKey
ALTER TABLE [dbo].[Issue] ADD CONSTRAINT [Issue_volumeId_fkey] FOREIGN KEY ([volumeId]) REFERENCES [dbo].[Volume]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[Submission] ADD CONSTRAINT [Submission_clusterId_fkey] FOREIGN KEY ([clusterId]) REFERENCES [dbo].[ResearchCluster]([id]) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[Submission] ADD CONSTRAINT [Submission_submittedById_fkey] FOREIGN KEY ([submittedById]) REFERENCES [dbo].[User]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[SubmissionAuthor] ADD CONSTRAINT [SubmissionAuthor_submissionId_fkey] FOREIGN KEY ([submissionId]) REFERENCES [dbo].[Submission]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[SubmissionAuthor] ADD CONSTRAINT [SubmissionAuthor_userId_fkey] FOREIGN KEY ([userId]) REFERENCES [dbo].[User]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Revision] ADD CONSTRAINT [Revision_submissionId_fkey] FOREIGN KEY ([submissionId]) REFERENCES [dbo].[Submission]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[Review] ADD CONSTRAINT [Review_reviewerId_fkey] FOREIGN KEY ([reviewerId]) REFERENCES [dbo].[User]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Review] ADD CONSTRAINT [Review_submissionId_fkey] FOREIGN KEY ([submissionId]) REFERENCES [dbo].[Submission]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[SubmissionEvent] ADD CONSTRAINT [SubmissionEvent_submissionId_fkey] FOREIGN KEY ([submissionId]) REFERENCES [dbo].[Submission]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[Article] ADD CONSTRAINT [Article_clusterId_fkey] FOREIGN KEY ([clusterId]) REFERENCES [dbo].[ResearchCluster]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[Article] ADD CONSTRAINT [Article_issueId_fkey] FOREIGN KEY ([issueId]) REFERENCES [dbo].[Issue]([id]) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[Article] ADD CONSTRAINT [Article_submissionId_fkey] FOREIGN KEY ([submissionId]) REFERENCES [dbo].[Submission]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[ArticleAuthor] ADD CONSTRAINT [ArticleAuthor_articleId_fkey] FOREIGN KEY ([articleId]) REFERENCES [dbo].[Article]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[Citation] ADD CONSTRAINT [Citation_articleId_fkey] FOREIGN KEY ([articleId]) REFERENCES [dbo].[Article]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[SectionEditorArea] ADD CONSTRAINT [SectionEditorArea_userId_fkey] FOREIGN KEY ([userId]) REFERENCES [dbo].[User]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[Account] ADD CONSTRAINT [Account_userId_fkey] FOREIGN KEY ([userId]) REFERENCES [dbo].[User]([id]) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[Session] ADD CONSTRAINT [Session_userId_fkey] FOREIGN KEY ([userId]) REFERENCES [dbo].[User]([id]) ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH
