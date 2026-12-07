# Staging only: rules and daily billing

After CI succeeds, from reviewed staging checkout install locked dependencies with npm ci. Authenticate Firebase CLI in your own terminal and run:

    node scripts/publish-staging-rules.mjs --confirm-kosku-management-staging

The project and database are fixed. Never run a general firebase deploy. Alternatively publish firestore.rules in Firebase Console for kosku-management-staging (default) only.

Vercel Cron targets production, and GitHub scheduled workflows run on the default branch; neither is appropriate for this preview. Use a separate Cloud Run Job and Cloud Scheduler in the staging GCP project. This requires authorized Google Cloud access, billing and enabled APIs; no service account JSON keys are needed. The job verifies runtime project, service identity, database and mode, and defaults to no operation when configuration is missing.

1. In project kosku-management-staging create dedicated runtime service account kosku-billing-job. Grant only Firestore read/create/update permissions in staging (custom role preferred; never grant production access). Create separate scheduler invoker service account with roles/run.invoker on this job alone. Enable Cloud Run, Cloud Build, Artifact Registry and Cloud Scheduler APIs as needed.
2. From reviewed staging checkout run node scripts/prepare-staging-billing-job.mjs; it outputs a minimal source directory containing no credentials. Set SOURCE_DIR to that path. Use a supported region chosen for your staging resources (example asia-southeast1).

    gcloud run jobs deploy kosku-billing-staging --project=kosku-management-staging --region=asia-southeast1 --source="$SOURCE_DIR" --service-account=kosku-billing-job@kosku-management-staging.iam.gserviceaccount.com --tasks=1 --max-retries=2 --task-timeout=20m --set-env-vars="KOSKU_BILLING_PROJECT=kosku-management-staging,KOSKU_BILLING_DATABASE=(default),KOSKU_BILLING_MODE=dry-run"

3. Execute dry run, inspect aggregate log; no writes. Review ambiguous legacy invoices and invalid contracts before enabling apply.

    gcloud run jobs execute kosku-billing-staging --project=kosku-management-staging --region=asia-southeast1 --wait

4. After explicit approval and a staging backup, enable apply via job environment only:

    gcloud run jobs update kosku-billing-staging --project=kosku-management-staging --region=asia-southeast1 --update-env-vars=KOSKU_BILLING_MODE=apply

5. Execute once, inspect staging invoices, rerun to verify no duplicate invoices. Then create a Cloud Scheduler HTTP trigger in the same project using OAuth and the dedicated invoker identity:

    gcloud scheduler jobs create http kosku-billing-daily --project=kosku-management-staging --location=asia-southeast1 --schedule="0 6 * * *" --time-zone=Asia/Makassar --uri="https://run.googleapis.com/v2/projects/kosku-management-staging/locations/asia-southeast1/jobs/kosku-billing-staging:run" --http-method=POST --oauth-service-account-email=kosku-billing-invoker@kosku-management-staging.iam.gserviceaccount.com --oauth-token-scope=https://www.googleapis.com/auth/cloud-platform

Pause via Cloud Scheduler if any anomaly. Retry is safe for already committed cycles: transaction reads contract, tenant and invoice history; commits contract lock and create-only invoice atomically. The server uses the same anniversary and revision keys as manual billing. No historical backfill or prorating; ambiguous paid legacy rows remain blocked. No personal data or tokens in logs. No live cloud deployment is performed by GitHub CI. IAM is essential because OAuth service account Firestore requests bypass security rules. Monitor job errors and review counts. API errors fail the job; rerun after resolving them. Do not grant access to production.
