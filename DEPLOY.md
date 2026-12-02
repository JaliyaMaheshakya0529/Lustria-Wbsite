# Deploy Lustria with Convex and Netlify

1. Use Node.js 24. Run `npm ci`, `npm run lint`, `npm test`, and `npm run build`. Run `npx playwright install chromium` and `npm run test:e2e` for browser checks with fixture data.
2. Verify the development environment first. Configure production Convex Auth with `JWT_PRIVATE_KEY` and `JWKS` as needed, then deploy the backend with `npx convex deploy`. The updated frontend requires the new catalogue and admin functions.
3. In Netlify, set `VITE_CONVEX_URL` to the production Convex deployment URL in both the **Builds** and **Functions** scopes. The Edge Function uses the Functions value to check product routes and set their HTTP status and metadata.
4. Set `VITE_WHATSAPP_NUMBER` in the **Builds** scope to the customer-facing number, including the country code. `VITE_CONTACT_MOBILE`, `VITE_CONTACT_EMAIL`, and `VITE_CONTACT_MAP_QUERY` can override the public mobile number, email and map pin displayed on the Contact page.
5. Deploy the frontend. Approve administrator access in the production deployment's `admins` table. For new accounts, follow the setup-code provisioning steps in [README.md](README.md).
6. Check direct loads of `/collection`, `/gemstones`, `/custom-order`, `/about`, `/admin`, and an available product. Verify the old `/jewellery` link redirects, `/admin` sends `X-Robots-Tag: noindex`, and missing or hidden products return HTTP 404 on Netlify. Verify that an inquiry opens the correct WhatsApp conversation. In the development deployment, verify publishing and editing a product, replacing an image, and viewing analytics.
7. On the preview, verify that the collection price handles filter results and survive a reload. Check the security headers, sitemap, and keyboard navigation. The analytics dashboard shows a notice while recent historical events are backfilled.

The frontend build generates route-specific HTML metadata for the static pages and a branded `404.html`. Product metadata comes from Convex through the Netlify Edge Function on direct requests. During a Convex outage, the edge serves the storefront shell so a temporary lookup failure does not produce a false 404.

Keep authentication secrets out of `VITE_` variables.

To enable storefront tracking, set `VITE_GA4_MEASUREMENT_ID` and/or `VITE_META_PIXEL_ID` in the production build environment. The storefront sends page views, product selections and WhatsApp clicks. Disable history-based page views in GA4 enhanced measurement when using the storefront's manual page views. Check one catalogue visit, product click and WhatsApp handoff in each configured account before starting ads.

## Switching lustriagems.com to the replacement site

Test in a Netlify deploy preview first. Publish the matching Convex functions before switching the domain. Keep the previous hosting configuration available during the cutover. Set lustriagems.com as the primary domain with HTTPS and redirect its www alias there.

On the live domain, check the homepage, a published product, a hidden product, and the sitemap. Inspect the source of a published product and check that its canonical URL, LKR price and product image match the page. Verify the domain in Google Search Console, submit https://lustriagems.com/sitemap.xml and inspect the homepage, the custom jewellery page and a product URL. Check the Pages report for indexing and the Performance report for impressions and clicks on branded and jewellery searches.
After cutover, check mobile Core Web Vitals and verify the collection and inquiry flow with a screen reader.

For the same reporting period, compare the admin inquiry-click counts with the number of actual design conversations and confirmed orders in your business records. Record counts only. A WhatsApp handoff by itself does not confirm a conversation or sale.
