You are working inside my existing CareClarify Next.js project.

Implement ALL FIVE features below in the existing application.

IMPORTANT RULES:
- Inspect the existing codebase before editing.
- Preserve the current UI theme, authentication, Prisma ORM SQLite setup, private file storage, Gemini integration and existing routes.
- Do not replace working functionality.
- Create backups before modifying files.
- Use the existing database architecture and migrations appropriately.
- Implement real working functionality, not placeholder buttons or mock data.
- Make the UI responsive and consistent with the existing dark green/teal design.
- Run TypeScript, ESLint and production build.
- Fix errors introduced by your changes.

FEATURE 1: X-RAY COMPARISON
- Allow users to select two previously uploaded X-rays.
- Compare images side by side.
- Show examination dates and body regions.
- Explain differences cautiously using AI.
- Never claim disease progression from image comparison alone.
- Require the same anatomical region for meaningful comparisons.

FEATURE 2: DOWNLOADABLE PDF REPORT
- Add a Download PDF action to analysis results.
- Include examination details, uploaded date, image quality, anatomical observations, plain-language explanations and doctor questions.
- Include educational disclaimer.
- Format the PDF professionally.
- Do not fabricate medical information.

FEATURE 3: MEDICAL HISTORY TIMELINE
- Add a chronological medical history section.
- Show previous uploaded reports, X-rays, dates and examination types.
- Allow users to open their saved reports.
- Ensure users can access only their own records.

FEATURE 4: ASK CARECLARIFY
- Add a contextual AI chat for uploaded reports.
- Ground answers in the selected document and its saved analysis.
- Explain medical terminology in simple language.
- Do not invent findings or provide diagnoses.
- Include appropriate medical safety guidance.

FEATURE 5: REGIONAL LANGUAGE SUPPORT
- Support English, Kannada and Hindi.
- Add a language selector.
- Translate patient-friendly explanations and summaries.
- Preserve original medical terminology where appropriate.
- Add text-to-speech if the existing stack supports it.
- Never translate or alter the meaning of medical findings.

FINAL REQUIREMENTS:
1. Inspect existing components and reuse them.
2. Implement all five features end-to-end.
3. Add necessary API routes and database changes.
4. Add loading, empty, success and error states.
5. Protect private user data.
6. Avoid breaking existing X-ray and document analysis.
7. Run npx tsc --noEmit.
8. Run npx eslint app lib.
9. Run npm run build.
10. Report exactly which features are complete, partially complete or blocked.
11. Give me the exact commands to start and test the application.

Do not stop after creating a plan. Implement the features.
