# Studio Desk publishing

## Rollout

Deploy the website backend first and retain the existing D1, R2, owner account, origin and service credentials. Deploy the Vercel frontend from website/vercel afterwards. The Vercel build alone cannot activate writes. Confirm that the signed-in publishing endpoint returns the original projects before saving changes.

Export a Studio Desk backup before rollout. The first save or media upload snapshots the existing projects and their overrides under the reserved @showcase key in project_content. Subsequent edits use a single revision for the collection and reject stale saves. There is no schema migration. Earlier application versions cannot read this snapshot. Rolling back the backend restores the legacy display and can re-expose old listings. Keep the backend on the new version if rolling back just the frontend.

## Publishing

- Open Founder & team. The founder starts as a draft. Add approved details, upload a portrait, choose Use portrait, preview and select Published. Save changes. Check the homepage and About page in a signed-out window.
- Choose Add team member for each colleague. Enter their name, role and optional biography, portrait and LinkedIn profile. Arrange the order with Move up or Move down. Only the founder appears on the homepage. These profiles do not create login accounts.
- Open Portfolio. Choose New project and give it a unique lowercase URL slug. Add a category, summary and gallery. The first image is the cover. Choose a film if needed. Feature moves a project to the front of the collection.
- Save changes applies all pending edits in the current editor. Draft and Archived both remove an entry from public listings after saving. Deletion retires the project URL. Changing a project URL also retires the old one and does not transfer grants or enquiries. Archive instead when preserving a URL matters.
- Keep confidential files in Private files. Only upload approved public-facing media to Media library. Removing an entry keeps the upload for reuse. Existing static assets and previously downloaded copies cannot be recalled by unpublishing. An upload used by another published entry remains accessible.

## Limits and checks

JPEG, PNG and WebP images up to 6 MiB and MP4 videos up to 24 MiB are transferred in 3 MiB parts. Stage objects under showcase-parts/ can remain after interrupted uploads. Configure an R2 lifecycle policy for that prefix only. The collection supports 150 people, 150 projects and up to 750,000 bytes of metadata in total. Media bytes live in R2 and are excluded from JSON backups.

Run node tests/check-showcase.mjs with Node 24. Before release, test owner sign-in, portrait and MP4 uploads, playback and seeking, contact form project selection, two-tab edit conflicts and the archive/restore flow against staging. Verify signed-out requests for newly hidden, otherwise unused media return 404.
