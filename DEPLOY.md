# Deploy Lustria with Convex and Netlify

1. Use Node.js 24. Run `npm ci`, `npm run lint`, `npm test`, and `npm run build`. Run `npx playwright install chromium` and `npm run test:e2e` for browser checks with fixture data.
2. Verify the development environment first. Configure production Convex Auth with `JWT_PRIVATE_KEY` and `JWKS` as needed, then deploy the backend with `npx convex deploy`. The updated frontend requires the new catalogue and admin functions.
3. In Netlify, set `VITE_CONVEX_URL` to the production Convex deployment URL in both the **Builds** and **Functions** scopes. The Edge Function uses the Functions value to check product routes and set their HTTP status and metadata.
4. Set `VITE_WHATSAPP_NUMBER` in the **Builds** scope to the customer-facing business number, including the country code. The inquiry links are shown when this number is configured.
5. Deploy the frontend. Approve administrator access in the production deployment's `admins` table. For new accounts, follow the setup-code provisioning steps in [README.md](README.md).
6. Check direct loads of `/collection`, `/about`, `/admin`, and an available product. Check that a missing page and a missing or hidden product return HTTP 404 on Netlify, and verify that an inquiry opens the correct WhatsApp conversation. In the development deployment, verify publishing and editing a product, replacing an image, and viewing analytics.
7. On the preview, verify that the collection price handles filter results and survive a reload. Check the security headers, sitemap, and keyboard navigation. The analytics dashboard shows a notice while recent historical events are backfilled.

The frontend build generates route-specific HTML metadata for the static pages and a branded `404.html`. Product metadata comes from Convex through the Netlify Edge Function on direct requests. During a Convex outage, the edge serves the storefront shell so a temporary lookup failure does not produce a false 404.

Keep authentication secrets out of `VITE_` variables.

## Switching lustriagems.com to the replacement site

Test in a Netlify deploy preview first. Publish the matching Convex functions before switching the domain. Keep the previous hosting configuration available during the cutover. Set lustriagems.com as the primary domain with HTTPS and redirect its www alias there.

On the live domain, check the homepage, a published product, a hidden product, and the sitemap. Verify the domain in Google Search Console, submit https://lustriagems.com/sitemap.xml and inspect the homepage and a product URL. Check the Pages report for indexing and the Performance report for impressions and clicks on branded and jewellery searches.
After cutover, check mobile Core Web Vitals and verify the collection and inquiry flow with a screen reader.

For the same reporting period, compare the admin inquiry-click counts with the number of actual design conversations and confirmed orders in your business records. Record counts only. A WhatsApp handoff by itself does not confirm a conversation or sale.
