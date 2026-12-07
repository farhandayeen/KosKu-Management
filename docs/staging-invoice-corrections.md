# Staging invoice corrections

Deploy the updated firestore.rules ONLY to the default Firestore database of Firebase project kosku-management-staging after emulator CI succeeds. Do not publish to any other project or named database. Vercel preview deployment does not publish rules. Until the staging rules are published, cancellation fails closed. No data migration is automatic.

Unpaid erroneous invoices: review original dates and amounts, cancel with a reason, then use Periksa & Terbitkan Tagihan to create a replacement if a full current/next cycle is eligible. Original invoice and cancellation metadata are retained. Existing paid legacy invoices are flagged for review, not rewritten or automatically mapped; ambiguous paid coverage continues blocking automatic invoices for that contract. Reconciliation of paid periods requires a separate reviewed migration or append-only coverage mapping. No refunds or historical backfill are performed.

Before release, test cancellation, replacement, concurrent payment, and financial totals using only staging test records. Rules deployment requires authorized Firebase access; do not use production credentials.
