---
layout: post
title: "The pen-test findings I see on every AEM site, and how to fix them"
seo_title: "AEM Pen-Test Findings: A Defensive Fix Checklist"
description: "A defensive AEM security review checklist for exposed publish paths, access control, CSRF, CORS, headers, caching and error handling."
ai_summary: "AEM penetration-test findings are often caused by project configuration or custom code rather than the platform itself. This checklist covers how to triage findings safely and fix common issues in Dispatcher filters, application authorization, CSRF handling, CORS, response headers, caching and error handling on AEM as a Cloud Service."
date: 2027-01-19 10:00:00 +0530
category: aem-cloud-service
image: /assets/img/og/aem-pen-test-findings-and-how-to-fix-them.png
tags: [AEM as a Cloud Service, Security, Penetration Testing, Dispatcher, OWASP]
---

A penetration-test report is useful when it tells you what happened, where the boundary failed, and how to verify the fix. A list of scary endpoint names without evidence is not a remediation plan.

There is no finding that appears on *every* AEM site. The same classes do recur, though, especially where Dispatcher rules, custom servlets, cache behavior and application authorization were built by different teams. The first job is to establish whether a finding is real in your environment and which layer owns it.

This is a defensive review guide, not a set of instructions for probing sites. Only test systems you own or have written authorization to assess. Use a staging environment where possible, and agree on scope and safe test limits before the assessment starts.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **A finding is a lead, not a verdict.** Confirm the affected environment, identity, data sensitivity, reproducibility and business impact before assigning work.
- **Keep the layers distinct.** The CDN and Dispatcher reduce exposure; application authorization decides whether a caller may access a resource.
- **Prefer allowlists.** Permit only the paths, methods, extensions and selectors the site needs. Re-test legitimate pages and APIs after each change.
- **Do not weaken CSRF protections to make a request work.** AEM requires valid tokens for authenticated state-changing requests; configure Dispatcher to pass the required token request and header.
- **CORS is not authorization.** Allow only the specific browser origins your integration needs, and still authenticate and authorize every request on the server.
- **Fix and verify together.** Record the expected result for anonymous, authorized and unauthorized users, then prove it in a safe test environment.

![Diagram: defense in depth for an AEM site, showing the CDN, Dispatcher, publish application and authorization controls, with a different class of review at each boundary.]({{ '/assets/img/blog/aem-pen-test-findings-and-how-to-fix-them/01-defense-in-depth.svg' | relative_url }}){: width="1200" height="560" loading="lazy" decoding="async"}

## Start by validating the report

Before changing a filter or servlet, ask the assessor for enough context to reproduce the issue safely:

| Ask for | Why it matters |
|---|---|
| Environment, host and assessment date | A result from an old stage environment may not describe production today |
| Affected role and authentication state | Anonymous access, an ordinary user and an administrator are different threat scenarios |
| Expected versus observed behavior | "This endpoint is exposed" is less useful than the specific security boundary it crossed |
| Evidence with secrets and personal data removed | Keep the investigation useful without copying sensitive records into tickets |
| Relevant request and response metadata | Status, cache headers and a redacted correlation ID can identify the responsible layer |
| Scope and test limits | Avoid destructive or high-volume checks, especially against production |

Then classify ownership: Adobe-managed service, CDN configuration, Dispatcher/web tier, custom AEM code, identity configuration, or an external integration. A configuration issue in your project is not automatically a vulnerability in AEM itself.

## 1. Publish exposes more than the site needs

**What the report may describe:** an administrative or internal path is reachable, an unexpected content representation is returned, or a request variation reaches publish that the public site does not use.

**How to fix it:** treat the Dispatcher filter as an allowlist. Deny by default, then permit only the paths, methods, extensions and selectors required by the site. Review any broad rules added for convenience, and protect administrative paths and internal content. Adobe's [Dispatcher Security Checklist](https://experienceleague.adobe.com/en/docs/experience-manager-dispatcher/using/getting-started/security-checklist) specifically recommends restricting external access, blocking administrative URLs and using allowlists.

Do not solve a report by blocking a whole content tree without checking what pages, client libraries or APIs rely on it. Start with the narrowest rule that addresses the finding and run both positive tests (the intended site still works) and negative tests (the restricted behavior stays unavailable).

Our [Dispatcher filter tester]({{ '/tools/aem-dispatcher-filter-tester/' | relative_url }}) can help check a filter configuration offline. The [Dispatcher and caching guide]({{ '/blog/2026/11/dispatcher-on-aem-as-a-cloud-service-caching-and-invalidation/' | relative_url }}) explains how filters and cache rules interact.

## 2. A response is available to the wrong user—or cached for the next one

**What the report may describe:** a logged-out visitor can read content intended for a restricted audience, one user can access another user's data, or personalized data is returned from a shared cache.

**How to fix it:** enforce authorization in the application for every protected operation and resource. Do not rely on a hidden button, an unpredictable URL, a CDN rule or a client-side check. In AEM, review the applicable groups and ACLs; for backend code, use a service user with only the permissions it needs. OWASP's [Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) recommends deny-by-default behavior and validating permissions on every request.

Check the cache separately. A correct authorization check can still be undermined if a response containing user-specific data is stored or reused by a shared cache. Confirm that private responses are not cached publicly and that cache variation matches the identity and content behavior. Test as anonymous, as the intended role, and as a different role; record what each should and should not receive.

## 3. State-changing requests fail—or CSRF protection was bypassed

**What the report may describe:** a legitimate form or API request is rejected because its token is missing, or a custom endpoint accepts a state change without the expected protection.

**How to fix it:** preserve AEM's CSRF framework and make the client follow it. Adobe documents that authenticated `POST`, `PUT` and `DELETE` requests need a valid CSRF token. On Publish, Dispatcher must also allow the token endpoint and pass the `CSRF-Token` header; Adobe's [AEM as a Cloud Service CSRF guide](https://experienceleague.adobe.com/en/docs/experience-manager-learn/cloud-service/developing/advanced/csrf-protection) describes the supported flow.

Do not disable a filter or accept missing tokens just to make an integration pass. If a custom endpoint changes state, review its authentication, authorization, token validation and method semantics together. Re-test the intended form or API after the Dispatcher change, including the case where a token is absent or invalid.

## 4. CORS is being treated as an access-control system

**What the report may describe:** the server returns permissive cross-origin headers, reflects an untrusted origin, or allows credentialed browser requests more broadly than intended.

**How to fix it:** write down which browser origins need access and allow only those exact origins. Avoid reflecting arbitrary `Origin` values, and do not combine credentialed access with a wildcard origin. Keep public, unauthenticated resources separate from APIs that use a logged-in session.

CORS is a browser rule about whether scripts can read a response; it does not stop non-browser clients from making requests and it does not replace server-side authorization. OWASP's [CORS Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/CORS_Security_Cheat_Sheet.html) makes this distinction explicit.

## 5. Headers are missing, or a copied policy breaks the site

**What the report may describe:** transport or browser protections are absent, framing is not restricted where it should be, or a content-security policy is too loose—or breaks required scripts and embeds.

**How to fix it:** inventory the headers at the public response, including cache hits, and set them at the layer that owns them. Adobe recommends HTTPS and documents `X-FRAME-OPTIONS: SAMEORIGIN` as a clickjacking mitigation in its Dispatcher checklist. For other policies, decide based on the site's actual needs: test a Content Security Policy in report-only mode before enforcing it, and verify any third-party integrations it affects.

Avoid pasting a generic header set into production. A policy that blocks the site's own authoring or analytics scripts can become an availability issue, while a header that disappears on cache hits is not consistently protecting users. The [HTTP header inspector]({{ '/tools/http-header-inspector/' | relative_url }}) helps review the response; use your browser and application tests to confirm behavior.

## 6. Errors or identity details reveal more than intended

**What the report may describe:** an error response includes implementation detail, or an endpoint reveals whether a particular account or user record exists.

**How to fix it:** return a consistent, useful message to the caller without stack traces, internal paths, configuration values or unnecessary identity details. Keep diagnostic detail in access-controlled logs with a correlation ID so the team can investigate without exposing it in the response. For sign-in and account-recovery flows, review whether response wording, status or timing lets an unauthenticated caller distinguish account states.

Also check caching on responses that contain user information. Adobe's Dispatcher checklist calls out user-specific information as data that must not be cached. Keep the public response small and predictable; keep the evidence needed for diagnosis on the server.

## A safe remediation loop

For each confirmed finding, write a small record:

1. **Impact:** what data or action is at risk, and under which identity?
2. **Owner:** which layer or team can change the behavior?
3. **Expected behavior:** what should anonymous, authorized and unauthorized callers receive?
4. **Change:** the smallest filter, permission, cache or code change that restores that behavior.
5. **Verification:** a safe regression test for the finding and for the legitimate user journey.
6. **Evidence:** the result, deployment version and any remaining accepted risk.

As a worked example, suppose a restricted page response is unexpectedly available to an anonymous user in a test environment. Confirm the role and response without collecting real personal data; trace whether the page is public by design, whether its ACL is correct, and whether the response can be cached; then fix the owning layer and verify anonymous and authorized behavior separately. Do not jump straight to a broad path block if the root cause is an application permission or cache policy.

The [AEM security and permissions lesson]({{ '/learn/aem/security-and-permissions/' | relative_url }}) covers ACLs, service users and the security layers in more detail. For CDN-level protections, see [WAF and traffic filter rules on AEM as a Cloud Service]({{ '/blog/2026/12/aem-cloud-service-waf-traffic-filter-rules-starter-set/' | relative_url }}).

## For AEM teams

Schedule the review before go-live, give the assessor a named owner for findings, and agree on safe scope before testing begins. After remediation, keep the test cases with the code or configuration so a future Dispatcher, ACL or CDN change does not quietly reopen the same gap.

If a report mixes confirmed exposure with generic scanner output, prioritize the evidence and impact—not the headline. A defensible fix is one you can explain, test and maintain.

## Closing thought

Security findings are not fixed by adding more rules everywhere. They are fixed by identifying which boundary failed, changing the smallest responsible layer, and proving that both the protected behavior and the intended site still work.

If you are reviewing an AEM security report or hardening a Cloud Service launch, [get in touch](/contact/).

### References

- [Dispatcher Security Checklist](https://experienceleague.adobe.com/en/docs/experience-manager-dispatcher/using/getting-started/security-checklist) (Adobe Experience League, updated 17 March 2026)
- [CSRF protection for AEM as a Cloud Service](https://experienceleague.adobe.com/en/docs/experience-manager-learn/cloud-service/developing/advanced/csrf-protection) (Adobe Experience League)
- [Authorization Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) (OWASP)
- [Cross-Site Request Forgery Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html) (OWASP)
- [CORS Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/CORS_Security_Cheat_Sheet.html) (OWASP)
