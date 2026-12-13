Write-Host "==================================================" -ForegroundColor Cyan
Write-Host " Starting SCDS Journal Standalone Packaging... " -ForegroundColor Cyan
Write-Host "==================================================" -ForegroundColor Cyan

# Check quality and build before replacing the previous deployment bundle.
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot
if (-not $env:NEXT_PUBLIC_APP_URL -or -not $env:NEXT_PUBLIC_APP_URL.StartsWith('https://')) { throw 'Set NEXT_PUBLIC_APP_URL to the university HTTPS journal URL before packaging.' }
$previousLocalMode = $env:JOURNAL_LOCAL_MODE
$env:JOURNAL_LOCAL_MODE = 'false'
try {
npm run check
if ($LASTEXITCODE -ne 0) { throw "Quality checks failed." }
npm run build
if ($LASTEXITCODE -ne 0) { throw "Build failed." }
} finally { $env:JOURNAL_LOCAL_MODE = $previousLocalMode }
$deploymentPath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot "deployment-package"))
$expectedPath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot "deployment-package"))
if ($deploymentPath -ne $expectedPath -or (Split-Path $deploymentPath -Parent) -ne $PSScriptRoot) { throw "Unsafe deployment directory." }
if (Test-Path -LiteralPath $deploymentPath) { Remove-Item -LiteralPath $deploymentPath -Recurse -Force }
New-Item -ItemType Directory -Force -Path "deployment-package\scds-app" | Out-Null

# 3. Copy standalone output
Write-Host "Copying standalone server files..." -ForegroundColor Yellow
Copy-Item -Path ".next\standalone\*" -Destination "deployment-package\scds-app" -Recurse -Force
Copy-Item -Path ".next\standalone\.next" -Destination "deployment-package\scds-app\" -Recurse -Force

# Never ship build-machine credentials.
Get-ChildItem -LiteralPath "deployment-package\scds-app" -Force -File | Where-Object { $_.Name -like ".env*" } | Remove-Item -Force

# 4. Copy missing static and public directories (Fixes UI/CSS)
Write-Host "Copying public assets and static CSS/JS..." -ForegroundColor Yellow
Copy-Item -Path "public" -Destination "deployment-package\scds-app\public" -Recurse -Force
New-Item -ItemType Directory -Force -Path "deployment-package\scds-app\.next\static" | Out-Null
Copy-Item -Path ".next\static\*" -Destination "deployment-package\scds-app\.next\static" -Recurse -Force

# 5. Patch server.js to automatically load .env and .env.production via @next/env
Write-Host "Patching server.js to auto-load .env files on startup..." -ForegroundColor Yellow
$serverJsPath = "deployment-package\scds-app\server.js"
$serverJsContent = Get-Content -Path $serverJsPath -Raw
$envLoaderCode = @"
// Automatically load .env and .env.production from the application directory
try {
  const { loadEnvConfig } = require('@next/env');
  loadEnvConfig(__dirname, false);
} catch (e) {
  console.warn('Notice: @next/env loadEnvConfig not available, relying on process environment.');
}

"@
Set-Content -Path $serverJsPath -Value ($envLoaderCode + $serverJsContent)

# 6. Generate fresh database-schema.sql for SQL Server
Write-Host "Generating database-schema.sql for Microsoft SQL Server..." -ForegroundColor Yellow
$rawSql = (& node node_modules/prisma/build/index.js migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script | Out-String)
if ($LASTEXITCODE -ne 0) { throw "Database schema generation failed." }
$sqlHeader = @"
-- ============================================================================
-- SCDS Journal - Microsoft SQL Server Database Initialization Script
-- ============================================================================
-- 1. In SQL Server Management Studio (SSMS), make sure you are in the target DB:
--    USE [scds_journal];
--    GO
-- ============================================================================

"@
Set-Content -Path "deployment-package\database-schema.sql" -Value ($sqlHeader + $rawSql) -Encoding utf8

# 7. Copy Prisma schema and seed files into package
Write-Host "Copying prisma schema and seed files..." -ForegroundColor Yellow
Copy-Item -Path "prisma" -Destination "deployment-package\prisma" -Recurse -Force
Copy-Item -Path "IT_INSTRUCTIONS.txt" -Destination "deployment-package\IT_INSTRUCTIONS.txt" -Force

# 8. Create production .env template inside scds-app
Write-Host "Creating production .env template..." -ForegroundColor Yellow
$envTemplate = @"
# ─── Database (Microsoft SQL Server) ─────────────────────────
# IT DEPT: Provide the connection string for your SQL Server instance
# Obtain an encrypted, certificate-validated SQL Server connection string from IT.
DATABASE_URL=""
JOURNAL_LOCAL_MODE=false
CITATION_AI_MODE="concept"

# ─── NextAuth.js Configuration ──────────────────────────────
# Generate a 32+ character random string for production
NEXTAUTH_SECRET=""
NEXTAUTH_URL="$env:NEXT_PUBLIC_APP_URL"
NEXT_PUBLIC_APP_URL="$env:NEXT_PUBLIC_APP_URL"
AUTH_TRUST_HOST=true

# ─── Object Storage (MinIO / S3) ─────────────────────────────
AWS_REGION="us-east-1"
AWS_ACCESS_KEY_ID=""
AWS_SECRET_ACCESS_KEY=""
AWS_S3_BUCKET_NAME="scds-journal-files"
MINIO_ENDPOINT=""

# University Microsoft 365 / SMTP
SMTP_AUTH_MODE="oauth2"
SMTP_HOST="smtp.office365.com"
SMTP_PORT="587"
SMTP_USER="editorialSCDS@badyauni.edu.eg"
M365_TENANT_ID=""
M365_CLIENT_ID=""
M365_CLIENT_SECRET=""
SMTP_PASSWORD=""
EMAIL_FROM="SCDS Journal <editorialSCDS@badyauni.edu.eg>"

# ─── CRON Scheduled Tasks ────────────────────────────────────
CRON_SECRET=""
EMAIL_OUTBOX_KEY=""
"@
Set-Content -Path "deployment-package\scds-app\.env.example" -Value $envTemplate -Encoding utf8

Write-Host "==================================================" -ForegroundColor Green
Write-Host " Packaging Complete! 'deployment-package' is ready. " -ForegroundColor Green
Write-Host "==================================================" -ForegroundColor Green
