# Deploy the SCDS Journal

Use a separate staging database and private bucket for the first deployment. Run the publishing workflow with synthetic manuscripts before opening an institutional journal to authors.

## Free-tier staging

1. Create or select an encrypted SQL Server database. An eligible Azure subscription can create a new Azure SQL Database with the free limit and **Auto-pause** at the monthly cap. Allow the Render service’s regional outbound addresses and set `DATABASE_URL` with encryption and certificate validation. [Azure SQL free offer](https://learn.microsoft.com/en-us/azure/azure-sql/database/free-offer), [Render outbound addresses](https://render.com/docs/outbound-ip-addresses)
2. Create a private S3-compatible bucket. Backblaze B2 supports S3-compatible private bucket CORS and includes a free storage allocation. Use a bucket-scoped application key, its region, and the service endpoint as `MINIO_ENDPOINT`. Set CORS in the S3-compatible API for the deployed HTTPS origin and allow PUT, GET, HEAD, and the content-type header. Configure lifecycle rules for temporary uploads and your journal's retention policy. [Backblaze pricing](https://www.backblaze.com/cloud-storage/pricing), [Backblaze S3 CORS](https://www.backblaze.com/docs/cloud-storage-cross-origin-resource-sharing-rules)
3. Create a Render Blueprint from the journal repository and the release branch. The blueprint uses the Free web plan in Frankfurt, supplies the HTTPS origin, and generates independent authentication, cron, and outbox secrets. Set the database and bucket values in Render. Startup applies forward migrations and initializes the research catalog. Render Free sleeps when idle and uses an ephemeral filesystem. [Render Blueprint reference](https://render.com/docs/blueprint-spec), [Render Free limits](https://render.com/docs/free)
4. Give the journal an authorized Microsoft 365 application with Exchange access scoped to the journal mailbox. The blueprint uses Microsoft Graph over HTTPS for mail. Supply the tenant ID, client ID, client secret, and confirmed sender. The web process starts its outbox and reminder worker while the instance runs. For an institutional host with approved SMTP connectivity, the existing SMTP options are also available. [Exchange application RBAC](https://learn.microsoft.com/en-us/graph/auth-limit-mailbox-access), [Graph sendMail](https://learn.microsoft.com/en-us/graph/api/user-sendmail)
5. Initialize the first administrator by running `npm run admin:bootstrap` from a workstation authorized to reach the staging database. Supply `DATABASE_URL`, `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_NAME`, and `INITIAL_ADMIN_PASSWORD` via private environment variables for that command. The demo accounts are created by the loopback-only presentation setup.

Render's process check calls `/api/live`. Use `/api/health` to confirm database readiness after deployment. An uptime check that queries Azure SQL can keep serverless database compute active. An external scheduler can call `/api/cron/reminders` and `/api/cron/email` with `Authorization: Bearer <CRON_SECRET>` when scheduled delivery during idle periods is important.

## Verify a deployment

- Run `npm run services:check` with the deployed environment. Check the actual verification and password-reset messages at a controlled destination to establish mailbox delivery.
- Upload a test manuscript using the deployed browser, pass desk review, assign reviewers, test a revision, and publish the accepted article. Confirm an anonymous user can retrieve its PDF, see it in search, and open the published issue.
- Confirm a second account cannot read a private submission and that reviewer feedback is anonymous.
- Use a fresh environment and the existing [migration and bootstrap procedures](../DEPLOYMENT_READINESS.md) when moving from staging to the university's database.

## Citation inference

Configure the [verified NVIDIA serving profile](CITATION_AI.md) and check model readiness with `npm run ai:status`. A hosted journal connects to a private HTTPS citation service with `CITATION_AI_SERVICE_URL` and `CITATION_AI_TOKEN`. Set `CITATION_AI_MODE=live` after connecting the service and validate both an assessment and its explanation in the editor panel.

The Render Free web instance is the journal host. Hugging Face ZeroGPU is a quota-limited Gradio runtime. It requires a separate integration and validation for the journal's persistent CUDA worker and two frozen checkpoints. [ZeroGPU availability and quotas](https://huggingface.co/docs/hub/spaces-zerogpu)
