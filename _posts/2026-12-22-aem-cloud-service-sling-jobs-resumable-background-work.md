---
layout: post
title: "Code that survives pod recycling: Sling Jobs and resumable background work on AEM as a Cloud Service"
seo_title: "Sling Jobs on AEM Cloud Service: Resumable Background Work"
description: "Write AEM as a Cloud Service background work that survives pod recycling: Sling Jobs, checkpoints, scheduling, HTTP timeouts and 429 backoff, with working Java."
ai_summary: "On AEM as a Cloud Service an instance can be stopped and replaced at any time, old and new code run side by side during updates, state in memory and on disk is lost, and observation events are not guaranteed to run locally. Adobe's development guidelines therefore say background tasks must be resumable, long-running jobs should be avoided, and Sling Jobs, which have an at-least-once guarantee, should be used for guaranteed execution, with the Sling Jobs scheduler rather than the Sling Commons Scheduler for scheduling. A job that is interrupted is run again by another instance, so process() must be idempotent and should save a checkpoint in the repository every batch so the re-run resumes near where it stopped. A JobResult of FAILED triggers a retry after the queue's retry delay, while an exception is not retried. Outgoing HTTP calls need explicit timeouts (Adobe suggests 1 second to connect and 5 seconds to read; the platform enforces 10 and 60) and callers should back off exponentially on HTTP 429."
date: 2026-12-22 10:00:00 +0530
last_modified_at: 2026-12-24
last_reviewed: 2026-12-24
category: aem-cloud-service
image: /assets/img/og/aem-cloud-service-sling-jobs-resumable-background-work.png
tags: [AEM as a Cloud Service, Sling Jobs, OSGi, Background Jobs, Resilience, Cloud Manager, Java]
---

Picture a nightly job that rebuilds a content index. On AEM 6.5 it ran for about three hours on one server and nobody gave it a second thought. This is a fictional example, but a very familiar one. Move that same job to AEM as a Cloud Service and one night the instance it is running on is stopped and replaced. The job starts again, from the top, on a different instance, while the half-finished first run has already written part of the index. Nothing in the code changed. What changed is that the machine is no longer yours.

That scenario is the whole reason this post exists. AEM as a Cloud Service is not a server you own. It is a cluster of instances that Adobe updates, scales and replaces, and your code is a guest in it. Background work that assumed a stable machine will eventually misbehave, and "eventually" arrives quickly.

This post sets out what Adobe's development guidelines require, how Sling Jobs give you guaranteed execution, how to design a job that is safe to run twice and resumes where it stopped, and how to schedule, queue, time out and test it. It includes a working checkpointed `JobConsumer` and the queue configuration. For passing values between environments, see my [OSGi config generator]({{ '/tools/osgi-config-generator/' | relative_url }}), and for the wider integration choices, [integrating AEM with everything else]({{ '/blog/2026/12/integrating-aem-app-builder-io-events-api-mesh-edge-functions/' | relative_url }}).

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **Assume your code runs in a cluster that changes under it.** An instance can be stopped at any time, and during an update old and new code run in parallel.
- **Do not keep state in memory or on disk.** Memory is lost when an instance stops. The disk is ephemeral and discarded when instances are recycled. Persist state in the repository.
- **Use Sling Jobs for guaranteed work.** Adobe says they have an at-least-once guarantee, and an interrupted job is run again as soon as possible.
- **Use the Sling Jobs scheduler, not the Sling Commons Scheduler.** Adobe says execution through the Commons Scheduler cannot be guaranteed.
- **Design for twice.** At-least-once means process() must be idempotent, and should checkpoint progress so a re-run resumes near where it stopped.
- **Retries are controlled by your return value.** Returning `FAILED` triggers a retry after the queue's delay; an exception is not retried.
- **Set HTTP timeouts and back off on 429.** Adobe suggests 1 second to connect and 5 seconds to read, and the platform enforces 10 and 60 if you do not.
- **Test the failure, not the happy path.** Kill the instance mid-run and check the job completes correctly on the second attempt.

## What Adobe's guidelines require

Adobe's development guidelines for AEM as a Cloud Service describe a platform that behaves differently from on-premise and Managed Services. The rules that matter for background work are these.

| Guideline | What it means for a job |
|---|---|
| **Code must be cluster-aware** | More than one instance is always running. Code must be resilient because an instance might be stopped at any time. |
| **Old and new code run in parallel during updates** | Old code must not break on content or job payloads created by new code, and new code must handle old content. |
| **Do not keep state in memory** | Persist it in the repository, or it can be lost when an instance stops. |
| **Do not use the instance's file system** | The disk is ephemeral and disposed of when instances are recycled. Limited, temporary use for a single request is possible, but it should not hold huge files. |
| **Observation events are not guaranteed to run locally** | The instance may be replaced when a change happens, and another instance reacts, possibly with no active leader during an election. |
| **Background tasks must be resumable** | Code can be taken down at any time, so if re-executed it should resume close to where it left off. Avoid long-running jobs where you can. |
| **Use Sling Jobs for such work** | They have an at-least-once guarantee, so interrupted jobs are re-executed as soon as possible. |
| **Do not use the Sling Commons Scheduler** | Adobe says execution cannot be guaranteed. Use the Sling Jobs scheduler instead. |
| **Set timeouts on outgoing HTTP** | Suggested 1 s connect, 5 s read. The platform enforces 10 s and 60 s otherwise. |
| **Handle HTTP 429** | When requests to AEM exceed healthy levels, AEM returns 429. Retry after a few seconds with exponential backoff. |
| **No reverse replication** | Publish to Author replication is not supported. Use an external store shared by the publish farm. |

If there is a need to identify the primary instance in the cluster, Adobe points to the Apache Sling Discovery API.

## Sling Jobs in five minutes

Sling Jobs are part of the Apache Sling Event Support bundle. A job is a special event that is persisted when you add it and has to be processed. The Sling documentation is precise about the guarantee: processing is *at least once*. Exactly once cannot be guaranteed in a small window, if the instance crashes after the work finished but before that state is persisted, so a job consumer must be prepared to process a job more than once.

The pieces:

- **A topic and a payload.** The topic is a string such as `com/example/myapp/reindex`. The payload is a map of serialisable values. The payload is persisted and unmarshalled before processing, so keep it small and use simple types.
- **A job manager.** You call `JobManager.createJob(topic)` (or `addJob`) to create and persist a job.
- **A job consumer.** An OSGi service that registers for one or more topics and implements `process(Job)`.
- **A queue.** Jobs are mapped to queues by configuration. A queue defines ordering, parallelism and retry behaviour.
- **Persistence.** Jobs are stored below `/var/eventing/jobs` and, for scheduled jobs, `/var/eventing/scheduled-jobs`. By default, history (cancelled and finished jobs) is kept for two days.

![Life of a Sling Job on AEM as a Cloud Service: create, queue, consume, then OK, FAILED with retry, or a re-run after a pod is recycled, with a repository checkpoint letting the re-run resume]({{ '/assets/img/blog/aem-cloud-service-sling-jobs-resumable-background-work/01-job-lifecycle.svg' | relative_url }}){: width="1200" height="520" loading="lazy" decoding="async"}

### Creating a job

```java
import java.util.Map;
import java.util.UUID;
import org.apache.sling.event.jobs.Job;
import org.apache.sling.event.jobs.JobManager;
import org.osgi.service.component.annotations.Component;
import org.osgi.service.component.annotations.Reference;

@Component(service = ReindexTrigger.class)
public class ReindexTrigger {

    static final String TOPIC = "com/example/myapp/reindex";

    @Reference
    private JobManager jobManager;

    public String start(final String rootPath) {
        final String runId = UUID.randomUUID().toString();
        final Job job = jobManager.createJob(TOPIC)
                .properties(Map.of("root", rootPath, "runId", runId))
                .add();
        if (job == null) {
            throw new IllegalStateException("The job could not be created");
        }
        return runId;
    }
}
```

`add()` returns `null` if the job could not be created, so check it. The `runId` is a stable identifier you invent. It matters later: it is what a re-run uses to find its checkpoint.

## Designing a job that is safe to run twice

At-least-once is a statement about the platform. Your code has to make it harmless. I use four rules.

**1. Make every unit of work idempotent.** Running the same item again must produce the same result. Writing a value is idempotent; appending to a list is not. Updating by business key is idempotent; inserting a new row each time is not.

**2. Keep job properties immutable and small.** Properties are fixed when the job is created. Use them for the input (a root path, a run identifier), not for progress.

**3. Store progress in the repository, not in memory.** Save a checkpoint every N items: the last processed key. A re-run, possibly on another instance, reads it and continues.

**4. Keep the unit of work small and commit often.** A job that runs for three hours is a job that gets interrupted. Adobe says to avoid long-running jobs where possible, and to make them resumable at a minimum. Batch size is your resume granularity.

Here is a complete consumer that follows those rules. It walks the children of a folder in a stable order, processes each, and saves the name of the last processed child every 100 items. A re-run skips what the first run already did.

```java
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

import org.apache.sling.api.resource.LoginException;
import org.apache.sling.api.resource.ModifiableValueMap;
import org.apache.sling.api.resource.PersistenceException;
import org.apache.sling.api.resource.Resource;
import org.apache.sling.api.resource.ResourceResolver;
import org.apache.sling.api.resource.ResourceResolverFactory;
import org.apache.sling.api.resource.ResourceUtil;
import org.apache.sling.event.jobs.Job;
import org.apache.sling.event.jobs.consumer.JobConsumer;
import org.osgi.service.component.annotations.Component;
import org.osgi.service.component.annotations.Reference;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Component(service = JobConsumer.class, property = {
        JobConsumer.PROPERTY_TOPICS + "=com/example/myapp/reindex"
})
public class ReindexJobConsumer implements JobConsumer {

    private static final Logger LOG = LoggerFactory.getLogger(ReindexJobConsumer.class);
    private static final int CHECKPOINT_EVERY = 100;
    private static final String STATE_ROOT = "/var/myapp/state";

    @Reference
    private ResourceResolverFactory resolverFactory;

    @Override
    public JobResult process(final Job job) {
        final String root = job.getProperty("root", String.class);
        final String runId = job.getProperty("runId", String.class);
        if (root == null || runId == null) {
            LOG.error("Job {} is missing root or runId; cancelling", job.getId());
            return JobResult.CANCEL;            // retrying cannot fix bad input
        }

        final Map<String, Object> auth = Map.of(ResourceResolverFactory.SUBSERVICE, "myapp-reindex");
        try (ResourceResolver resolver = resolverFactory.getServiceResourceResolver(auth)) {
            final Resource rootRes = resolver.getResource(root);
            if (rootRes == null) {
                LOG.warn("Root {} does not exist; cancelling run {}", root, runId);
                return JobResult.CANCEL;
            }

            final Resource state = ResourceUtil.getOrCreateResource(
                    resolver, STATE_ROOT + "/" + runId,
                    Map.of("jcr:primaryType", "nt:unstructured"), "nt:unstructured", true);
            String cursor = state.getValueMap().get("cursor", "");

            final List<Resource> children = new ArrayList<>();
            rootRes.getChildren().forEach(children::add);
            children.sort(Comparator.comparing(Resource::getName));   // stable order across runs

            int sinceCheckpoint = 0;
            for (final Resource child : children) {
                if (child.getName().compareTo(cursor) <= 0) {
                    continue;                                          // done by an earlier attempt
                }
                reindex(child);                                        // must be idempotent
                cursor = child.getName();
                if (++sinceCheckpoint >= CHECKPOINT_EVERY) {
                    saveCheckpoint(resolver, state, cursor);
                    sinceCheckpoint = 0;
                }
            }
            resolver.delete(state);                                    // finished: remove the checkpoint
            resolver.commit();
            return JobResult.OK;

        } catch (LoginException | PersistenceException e) {
            LOG.warn("Run {} failed, will be retried by the queue", runId, e);
            return JobResult.FAILED;                                   // FAILED triggers a retry
        } catch (RuntimeException e) {
            LOG.error("Run {} hit an unexpected error", runId, e);
            return JobResult.FAILED;                                   // an exception would NOT be retried
        }
    }

    private void saveCheckpoint(final ResourceResolver resolver, final Resource state, final String cursor)
            throws PersistenceException {
        final ModifiableValueMap values = state.adaptTo(ModifiableValueMap.class);
        if (values != null) {
            values.put("cursor", cursor);
            resolver.commit();
        }
    }

    private void reindex(final Resource child) {
        // your idempotent unit of work
    }
}
```

A few points worth explaining.

**The service user.** `getServiceResourceResolver` with a sub-service name needs a service user mapping and permissions on both the content and `/var/myapp/state`. That is configured with a service-user mapping and repoinit, which I cover in {% include post-link.html url="/blog/2027/02/aem-filter-xml-repoinit-cloud-service/" text="packages, filters and repoinit" date="9 February" %}. Never use an administrative resolver.

**The ordering.** The checkpoint is only meaningful if the order is the same on every run. Sorting by name is stable. If the children list can be huge, do not load them all into memory: page with a query ordered by path or another stable key, and read my guidance on [JCR queries and Oak indexes]({{ '/blog/2026/11/jcr-queries-oak-indexes-aem-performance/' | relative_url }}).

**The return value.** `JobResult.OK` finishes the job. `FAILED` asks the queue to retry. `CANCEL` stops it for good. The queue documentation says that in case of exceptions there is no retry, so I catch unexpected runtime exceptions and return `FAILED` deliberately when a retry is the right behaviour.

**The checkpoint node.** It lives under `/var`, which is mutable on AEM as a Cloud Service, not under `/apps`. I delete it when the run finishes, and a nightly clean-up job should remove orphans from runs that were cancelled.

**Stopping cleanly.** For long loops, the Sling `JobExecutor` interface is an alternative to `JobConsumer` that gives you an execution context with a stopped flag and progress reporting, so a bundle stop ends the loop cleanly. I keep `JobConsumer` for the sample because it is the simplest correct form.

## Queues: ordering, parallelism and retries

A queue is configured with an OSGi factory configuration. Without one, your topic goes to the default queue and shares its settings with every other topic. For anything important, give it its own queue. The [OSGi config generator]({{ '/tools/osgi-config-generator/' | relative_url }}) has a "Sling job queue" preset that produces a file of this shape, named `org.apache.sling.event.jobs.QueueConfiguration~myapp-reindex.cfg.json`:

```json
{
  "queue.name": "myapp-reindex",
  "queue.type": "ORDERED",
  "queue.topics": ["com/example/myapp/reindex"],
  "queue.maxparallel": 1,
  "queue.retries": 5,
  "queue.retrydelay": 60000,
  "queue.priority": "NORM",
  "queue.keepJobs": false
}
```

The properties, from the Sling documentation:

| Property | Meaning |
|---|---|
| `queue.name` | The queue name |
| `queue.type` | `ORDERED` (one job after the other), `UNORDERED` (parallel) or `TOPIC_ROUND_ROBIN` |
| `queue.topics` | Topics handled by this queue; a trailing `/*` matches all sub-topics, a trailing `/.` only direct ones |
| `queue.maxparallel` | How many jobs run in parallel; -1 means the number of processors |
| `queue.retries` | How often to retry on failure; -1 means retry forever. In case of exceptions there is no retry |
| `queue.retrydelay` | Wait between retries, in milliseconds |
| `queue.priority` | Thread priority: `NORM`, `MIN` or `MAX` |
| `queue.keepJobs` | Keep metadata about successful jobs in the repository instead of removing it |
| `service.ranking` | Ranking of this configuration; the first matching queue is used |

My defaults: `ORDERED` with `maxparallel` 1 for work that touches shared structures, a **finite** retry count (never `-1` for a job that can fail permanently, or a bad payload retries for ever), and a retry delay long enough for a transient dependency to recover. Alert on jobs that end up in the `cancelled` state.

## Scheduling: use the Sling Jobs scheduler

Adobe is direct: do not use the Sling Commons Scheduler for scheduling work that must run, because execution cannot be guaranteed, it is only more likely. Use the Sling Jobs scheduler, which persists the schedule below `/var/eventing/scheduled-jobs` so it survives restarts, and which adds a regular job when the time arrives.

```java
@Component(immediate = true)
public class NightlyScheduler {

    private static final String TOPIC = "com/example/myapp/nightly";

    @Reference
    private JobManager jobManager;

    @Activate
    protected void activate() {
        if (jobManager.getScheduledJobs(TOPIC, 1, null).isEmpty()) {       // only schedule once
            final JobBuilder.ScheduleBuilder schedule = jobManager.createJob(TOPIC).schedule();
            schedule.cron("0 30 2 * * ?");                                 // 02:30 every day (Quartz syntax)
            if (schedule.add() == null) {
                // scheduling failed: log it, and alert
            }
        }
    }
}
```

Three rules from the Sling documentation apply. **Check before you schedule**, because the API does not stop you registering the same job twice. **Do not unschedule in `@Deactivate`**: in a cluster, nodes start and stop in unexpected orders, and the job could end up unscheduled. And **periodic (cron) jobs are not unscheduled automatically**: you remove them when they are no longer needed. The cron expression is in Quartz syntax, not Unix cron. My [Quartz cron builder]({{ '/tools/quartz-cron-builder/' | relative_url }}) explains an expression in plain English and shows the next run times.

Because the schedule is created by whichever instance runs `activate()`, treat creation as idempotent and tolerate being called on several instances at once. If you need to know which instance is the primary, Adobe points to the Sling Discovery API.

## Calling other systems from a job

Jobs often call something else. Three habits stop that turning into a stuck queue.

**Set timeouts explicitly.** Adobe recommends reasonable connect and read timeouts, with 1 second and 5 seconds as suggested values, to be tuned to the backend. If you set none, the platform applies a global 10 second connect and 60 second read timeout. A job thread blocked for 60 seconds per call is a queue that does not drain. Adobe recommends the provided Apache HttpComponents Client 4.x library.

```java
import org.apache.http.client.config.RequestConfig;
import org.apache.http.client.methods.CloseableHttpResponse;
import org.apache.http.client.methods.HttpGet;
import org.apache.http.impl.client.CloseableHttpClient;
import org.apache.http.impl.client.HttpClients;

final RequestConfig config = RequestConfig.custom()
        .setConnectTimeout(1000)            // 1 second to connect
        .setSocketTimeout(5000)             // 5 seconds to read
        .setConnectionRequestTimeout(1000)
        .build();
try (CloseableHttpClient client = HttpClients.custom().setDefaultRequestConfig(config).build();
     CloseableHttpResponse response = client.execute(new HttpGet(url))) {
    final int status = response.getStatusLine().getStatusCode();
    if (status == 429 || status >= 500) {
        return JobResult.FAILED;            // transient: let the queue retry after its delay
    }
    if (status >= 400) {
        return JobResult.CANCEL;            // the request is wrong; retrying will not help
    }
    // handle the body
}
```

**Map status codes to results.** A transient failure (timeouts, 429, 5xx) is `FAILED`, and the queue's retry delay provides the backoff. A permanent failure (a 4xx other than 429, a malformed payload) is `CANCEL`. Adobe adds that when requests to AEM exceed healthy levels AEM responds with HTTP 429, and callers should retry after a few seconds with exponential backoff.

**Do not stream binaries through AEM.** Adobe's guideline says to access binaries through the CDN, and warns that something like `asset.getOriginal().getStream()` downloads the binary to the service's ephemeral disk. A job that copies large assets this way will exhaust disk and time. Use delivery URLs or external processing, as I describe in the [integration post]({{ '/blog/2026/12/integrating-aem-app-builder-io-events-api-mesh-edge-functions/' | relative_url }}).

## When not to use a Sling Job

| If you need | Prefer | Why |
|---|---|---|
| Guaranteed processing of a unit of work inside AEM | Sling Job | At-least-once, persisted, retried |
| A guaranteed scheduled task | Sling Jobs scheduler | Persisted schedule that survives restarts |
| Best-effort periodic housekeeping where a miss is fine | Sling Commons Scheduler, with care | Not guaranteed; Adobe warns about relying on it |
| Reacting to content changes | A job created from an event, with a reconciliation | Observation events are not guaranteed to run locally |
| Heavy processing, large files or long compute | External service or App Builder, called from a small job | Keeps AEM instances light and avoids ephemeral disk |
| Pushing changes to other systems | AEM Events, with idempotent consumers | Decouples the consumer from the AEM lifecycle; see {% include post-link.html url="/blog/2027/01/event-driven-aem-adobe-io-events-idempotency/" text="event-driven AEM" date="29 January" %} |
| Exactly once, always | Redesign for idempotency | Neither Sling Jobs nor anything else gives it to you |

## Testing the failure path

The SDK on your laptop is a single instance, so it will not show you cluster behaviour. You have to provoke it.

1. **Kill it mid-run.** Start a job that processes 1,000 items, stop the SDK process abruptly after a few hundred, restart it, and confirm the job runs again and the result is correct. The checkpoint should make the second run skip the first part.
2. **Return `FAILED` on purpose** on the first attempt (a test flag) and check the retry happens after the configured delay.
3. **Run the consumer twice in parallel** against the same input in a unit test and confirm the second run is a no-op. This is a cheap idempotency test.
4. **Test payload compatibility.** Create a job with the old payload shape, deploy the new code, and confirm the new consumer handles it. During an update old and new code run side by side, so both shapes will exist.
5. **Deploy while a job runs on Stage.** Stage is sized like Production, so a pipeline run during a long job shows how a rolling update treats it. Do not do this on a Development environment, which Adobe says is not designed for large workloads.
6. **Log the lifecycle yourself.** The Sling job audit logger records state transitions at DEBUG, which you should not leave on in production. Log start, checkpoint, retry and finish with the `runId`, and forward them as in the {% include post-link.html url="/blog/2027/01/observability-on-aem-cloud-service-log-forwarding-cdn-logs-alerts/" text="observability post" date="8 January" %}.

A static review helps too: my [code checker]({{ '/tools/aem-cloud-code-checker/' | relative_url }}) flags patterns such as raw threads, local file writes and schedulers that conflict with these guidelines.

## Mistakes I keep seeing

- **A `while (true)` thread started in `@Activate`.** It dies with the instance and starts again on every instance.
- **State in a static field or a local file.** It is lost, or invisible to the other instance that takes over.
- **A three-hour job.** The fix is smaller units and a checkpoint, not a longer timeout.
- **Relying on the Commons Scheduler** for work that must happen.
- **`queue.retries` of -1** on a job that can fail for ever.
- **Throwing instead of returning `FAILED`.** An exception is not retried.
- **No timeouts on HTTP calls,** so one slow dependency blocks the queue.
- **Registering a scheduled job on every activation** without checking.
- **Untested payload changes,** which break during rolling updates.

## For AEM teams

If you inherit background code, search for `Thread`, `ScheduledExecutorService`, `Scheduler` and `@Component(... immediate = true)` classes that start work on activation. For each, ask three questions: what happens if this instance disappears halfway, what happens if two instances run it at once, and where is its state. Move guaranteed work to Sling Jobs, add a checkpoint, give it a queue and write the failure test. The related post on [Cloud Manager pipelines]({{ '/blog/2026/11/aem-cloud-manager-pipelines-quality-gates-rde-config-pipeline/' | relative_url }}) covers how rolling deployments interact with the code you ship, and the lesson on [configuration, secrets and run modes]({{ '/learn/aem/config-secrets-run-modes/' | relative_url }}) covers how to configure the queue per environment.

{% assign events_post = site.posts | where: 'url', '/blog/2027/01/event-driven-aem-adobe-io-events-idempotency/' | first %}
{% if events_post %}For event delivery to external systems, see [AEM Eventing, retries and the dual-write trap]({{ events_post.url | relative_url }}).{% endif %}

## Closing thought

The cloud platform did not make background work harder. It removed an assumption that was never true: that the machine you started on is the machine you finish on. Once you design for interruption, with idempotent units, a checkpoint in the repository, a queue with sensible retries and explicit timeouts, the platform's constant replacement stops being a risk and becomes a routine event your code simply absorbs.

If you are reviewing background jobs and schedulers on an AEM as a Cloud Service estate and want a second opinion, [get in touch](/contact/).

### References

- [AEM as a Cloud Service development guidelines](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/development-guidelines) (Adobe Experience League, updated 9 October 2026)
- [Apache Sling Eventing and Job Handling](https://sling.apache.org/documentation/bundles/apache-sling-eventing-and-job-handling.html) (Apache Sling)
- [QueueConfiguration API](https://sling.apache.org/apidocs/sling14/org/apache/sling/event/jobs/QueueConfiguration.html) (Apache Sling)
- [Configuring OSGi for AEM as a Cloud Service](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/deploying/configuring-osgi) (Adobe Experience League)
- [Logging for AEM as a Cloud Service](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/developing/logging) (Adobe Experience League)
- [Apache HttpComponents HttpClient 4.x](https://hc.apache.org/httpcomponents-client-ga/) (Apache HttpComponents)
- [Apache Sling Commons Scheduler](https://sling.apache.org/documentation/bundles/scheduler-service-commons-scheduler.html) (Apache Sling)
