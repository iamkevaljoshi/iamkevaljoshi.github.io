---
layout: post
title: "Event-driven AEM: Adobe I/O Events, retries and the dual-write trap"
seo_title: "AEM Eventing: Idempotency, Retries and Dual Writes"
description: "Design AEM Eventing consumers for duplicate and out-of-order deliveries, safe retries, reconciliation and dual-write failures."
ai_summary: "AEM Eventing sends state-change notifications through Adobe I/O Events. Consumers should verify webhook authenticity, durably accept work before acknowledging it, handle duplicate and out-of-order events, and reconcile with the source of truth. A transactional outbox can prevent dual-write gaps only when the business change and outbox record share a transaction."
date: 2027-01-29 10:00:00 +0530
category: integration
image: /assets/img/og/event-driven-aem-adobe-io-events-idempotency.png
tags: [AEM Eventing, Adobe I/O Events, Integration, Idempotency, Architecture]
---

A content update can be successful in AEM and still be missing from the search index. The reverse can happen too: a downstream system is updated, but the operation that was meant to record that update fails. Adding a webhook does not make these two systems one transaction.

The [AEM integration decision guide]({{ '/blog/2026/12/integrating-aem-app-builder-io-events-api-mesh-edge-functions/' | relative_url }}) compares events with request-time APIs and other options. This article concentrates on what happens *after* you choose an event: duplicates, ordering, partial failure and recovery.

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **A notification is not a transaction across systems.** Separate the source change, event delivery and downstream side effect.
- **Expect duplicate and out-of-order deliveries.** Adobe I/O Events explicitly documents both; do not infer ordering from arrival time.
- **Verify authenticity and persist accepted work before acknowledging it.** A success response followed by a crash must not silently lose work.
- **Use durable, atomic deduplication and idempotent downstream operations.** A marker written before an external call can itself create a lost-update window.
- **Reconcile independently.** Transport retry is not proof every source change was emitted or reflected downstream.
- **An outbox is transactional only when the change and outbox record commit together.** Do not assume an AEM-generated event and an external database write share a transaction.

![An AEM event consumer verifies and durably accepts a notification, then processes it idempotently; reconciliation compares source and target separately.]({{ '/assets/img/blog/event-driven-aem-adobe-io-events-idempotency/01-event-flow.svg' | relative_url }}){: width="1200" height="460" loading="lazy" decoding="async"}

## What the event does—and does not—promise

Adobe describes [AEM Eventing](https://experienceleague.adobe.com/en/docs/experience-manager-learn/cloud-service/aem-eventing/overview) as a way to subscribe to AEM state changes for processing in external systems. AEM emits supported events to Adobe I/O Events; a registration then delivers them to a consumer such as a webhook or Runtime action. The particular event type, payload and availability depend on the product and registration: check the relevant provider documentation, not a fictional sample.

Adobe's [I/O Events FAQ](https://developer.adobe.com/events/docs/support/faq) documents at-least-once delivery for registrations, possible duplicates and no guaranteed ordering. Its webhook retry policy describes retryable responses, a finite retry period and eventual dropping after retries are exhausted. Check the current policy and configuration for your registration. Even a reliable delivery mechanism does not prove that every business change was emitted, received, processed and reflected in the target.

| Boundary | Example failure | Design response |
|---|---|---|
| Source to notification | A change is not represented by the expected event | Reconcile against an authoritative inventory or change source |
| Delivery to consumer | Timeout after the consumer accepted the event | Durable deduplication; make retry safe |
| Consumer to target | Target applied the change but the response was lost | Target idempotency key or a safe repeatable operation |
| Between different events | A later update arrives before an earlier one | Compare reliable versions or fetch current state |
| Operations | Retries expire or a worker is stuck | Alert, repair, replay where supported and reconcile |

## Accept quickly, but do not acknowledge imaginary work

The endpoint should validate the request using the provider's current [signature verification guidance](https://developer.adobe.com/events/docs/guides/sdk/sdk-signature-verification), including the intended recipient. Treat the initial webhook registration challenge separately from event delivery. Do not fetch arbitrary key URLs supplied by a request; follow the provider SDK and trusted key origin.

After verification and basic validation, durably record the event or enqueue it in a system whose acknowledgement means the record is durable. Only then return the success response required by the provider. If durable acceptance fails, return an appropriate retryable response according to the current delivery contract; do not return success and hope an in-memory worker finishes.

Workers can then fetch the current source representation when appropriate, transform it and update the target with bounded timeouts and retries. Keep payloads, logs and dead-letter records access-controlled and minimal. A webhook's response code, a queue acknowledgement and a completed target update are three different milestones.

## Idempotency needs a failure model

Use the event identity supplied by the actual provider format and scope the key appropriately—for example, a composite of source and event ID when the contract supports it. Enforce uniqueness atomically in durable storage, not in an in-memory set. Track processing state and make stalled work recoverable; retention must cover your replay and operational recovery window.

Consider this illustrative sequence:

1. Event `E1` is stored and acknowledged.
2. A worker updates the search document, but loses the response before recording completion.
3. The worker retries `E1`.

If the target supports an idempotency key, use a stable key for the same operation. If replacing a document, an upsert of the **current authoritative state** may be safely repeatable, subject to version and concurrency controls. If the side effect is not naturally repeatable and the target lacks idempotency, design explicit recovery and reconciliation; a local database flag cannot create exactly-once behavior in a remote service.

The opposite order is dangerous too: writing “processed” before the target update means a crash can cause every retry to skip an update that never happened. Mark completion only when the workflow's durable state reflects the result, and account for uncertain external outcomes.

Try a fictional payload in the [event and idempotency simulator]({{ '/tools/event-idempotency-simulator/' | relative_url }}). It illustrates duplicate and distinct delivery scenarios; it does not verify signatures, provider schemas or a production handler.

## Different events can arrive out of order

Deduplicating `E1` does not stop `E1` from arriving after `E2`. For example, an update to version 12 may be delivered before the notification for version 11. Blindly applying both in arrival order can replace fresh data with stale data.

If the source exposes a reliable monotonically comparable version for the resource, use a conditional target write and reject older versions. Otherwise, where the source API and permissions allow it, treat the event as a signal to fetch the current authoritative state rather than treating an old payload as the final truth. Define how deletes are represented: fetching a deleted item, handling a tombstone and distinguishing a real deletion from a temporary authorization or network failure need explicit rules.

Do not treat timestamps as sequence numbers without a documented ordering guarantee. For actions that must happen once per business transition, a “fetch latest” strategy may discard intermediate transitions; choose a source and delivery contract that preserves the required business history.

## The dual-write trap and the outbox

A dual write is a business update plus a separate notification or downstream write. A crash between them leaves the systems inconsistent. A [transactional outbox](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html) addresses this when **the application owns a transactional store**: it commits the business change and an outbox record in the same transaction, then a relay publishes the record. The relay can publish twice, so consumers still need idempotency.

That is not a switch to enable for every AEM Eventing integration. If AEM owns the original change and an external service owns a separate database, writing an outbox record in that external database does not make it atomic with the AEM change. The external service may still use an inbox or outbox for its *own* database changes and outgoing messages; source-to-consumer completeness requires a separate supported source of truth and reconciliation.

| Situation | Useful pattern | What remains to solve |
|---|---|---|
| One service owns the business data and transaction | Transactional outbox and relay | Duplicate publication and consumer recovery |
| An AEM notification reaches an external consumer | Durable inbox and idempotent worker | Missed source changes and remote side effects |
| Target supports conditional versioned writes | Reject stale updates | Obtaining a trustworthy source version |
| Target has no idempotency support | Reconciliation and explicit repair | Ambiguous outcomes cannot be assumed exactly once |

## Build reconciliation into the contract

Agree on the authoritative source, the records in scope, an acceptable drift window and a responsible owner. Periodically compare source and target using stable identifiers and, where available, versions or content hashes. Repair missing or stale target records using the same safe update path, and review deletions separately.

Monitor time since the last successful reconciliation, accepted events awaiting processing, worker failures, duplicate rate, retry exhaustion and the age of the oldest unprocessed item. Set thresholds from the business recovery objective rather than inventing a universal number. Test a lost response after a target write, repeated delivery, out-of-order updates, downstream outage and a missed notification in a non-production environment.

## Myths I keep hearing

- **“At least once means exactly once in practice.”** Duplicates and uncertain outcomes are normal failure cases.
- **“A queue makes the integration complete.”** It only protects work that reached that queue.
- **“An event timestamp tells us which update wins.”** Only a documented version or ordering contract can support that conclusion.
- **“A processed flag is enough.”** A separate external side effect can fail before or after the flag is written.
- **“Retries solve outages.”** Retries are finite; monitoring, repair and reconciliation must cover what happens afterward.

For in-AEM background processing, the [Sling Jobs and resumable work guide]({{ '/blog/2026/12/aem-cloud-service-sling-jobs-resumable-background-work/' | relative_url }}) covers a different execution boundary. If you are designing an event-driven AEM integration, [get in touch]({{ '/contact/' | relative_url }}).

### References

- [AEM Eventing overview](https://experienceleague.adobe.com/en/docs/experience-manager-learn/cloud-service/aem-eventing/overview) (Adobe Experience League)
- [Webhooks and AEM Events](https://experienceleague.adobe.com/en/docs/experience-manager-learn/cloud-service/aem-eventing/examples/webhook) (Adobe Experience League)
- [Adobe I/O Events FAQ](https://developer.adobe.com/events/docs/support/faq) (Adobe Developer)
- [Signature verification for events](https://developer.adobe.com/events/docs/guides/sdk/sdk-signature-verification) (Adobe Developer)
- [Transactional outbox pattern](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html) (AWS Prescriptive Guidance)
