# AI log

For each larger part: what we asked the AI, what we accepted, and what we changed and why.

| Date   | Who   | Part                                | What the AI suggested                                                     | What we accepted / changed                                                                                                                                                                    |
| ------ | ----- | ----------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3.12.  | Naida | Monorepo skeleton, photo upload, CI | Workspace structure, Zod schemas, photo processing (exifr + sharp), tests | Accepted. TypeScript 6 instead of 7, because ESLint (typescript-eslint) does not support 7 yet. The EXIF-removal test was verified by breaking the processing on purpose, so the test failed. |
| 7.12.  | Naida | Deployment setup (Render, Vercel)   | `render.yaml`, Vercel install/build settings, `TRUST_PROXY` setting       | Accepted. `TRUST_PROXY` is 2 in production because requests pass through Vercel and Render; with 1, all users would share one rate limit.                                                     |
| 11.12. | Naida | Trust proxy test                    | A test that `trust proxy` is read from `TRUST_PROXY`                      | Accepted. It guards the merge of the session branch, which still has `trust proxy` fixed to 1.                                                                                                |
