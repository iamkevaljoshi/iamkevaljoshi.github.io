---
layout: post
title: "Video on AEM: captions, audio tracks, interactivity and accessibility"
seo_title: "AEM Dynamic Media Video Accessibility Guide"
description: "Plan accessible AEM video with generated captions, multiple audio tracks, interactive controls and a practical review workflow."
ai_summary: "Dynamic Media with OpenAPI capabilities supports generating and translating captions, adding caption and audio tracks, and delivering approved captions in its video player. Accessibility still depends on human review, suitable audio description, an accessible player and interactive experience, and verification against the requirements applicable to the service."
date: 2027-02-16 10:00:00 +0530
last_reviewed: 2026-12-24
category: aem-assets
image: /assets/img/og/aem-dynamic-media-video-accessibility.png
tags: [AEM Assets, Dynamic Media, Video, Accessibility, Captions, WCAG]
---

A video can be delivered quickly, play on a phone and still leave a visitor unable to understand or use it. Captions may mistranscribe the product name; an audio track may omit an important instruction shown on screen; a clickable product panel may be inaccessible from a keyboard.

Dynamic Media with OpenAPI capabilities now documents caption generation and translation, as well as multiple caption and audio tracks. Those features make an accessible workflow easier; they do not prove that the published experience is accessible. This guide separates what the product can do from what content, design and accessibility teams still need to verify.

The [AEM image optimisation guide]({{ '/blog/2026/11/image-optimisation-on-aem-dynamic-media-and-edge-delivery-services/' | relative_url }}) covers image delivery rather than video. For the wider legal context, see the [European Accessibility Act overview]({{ '/blog/2026/12/european-accessibility-act-enforcement-en-301-549-wcag-2-2/' | relative_url }}).

<nav class="toc" aria-label="Contents" markdown="1">
**Contents**

* TOC
{:toc}
</nav>

{::options toc_levels="2" /}

## TL;DR

- **Generate or upload captions, then review them.** Check speech, speaker changes, meaningful sounds, timing and each translation.
- **Audio description is not another subtitle.** If the normal audio does not convey important visual information, plan a suitable described version or track.
- **An approved file is not a passed accessibility test.** Check the published player, selectors, keyboard behavior and assistive-technology experience.
- **Interactive video adds another interface.** Product links, panels and dialogs need accessible names, focus handling and a usable alternative. Video Interactivity in OpenAPI delivery is beta (December 2026); the branded video viewer is generally available.
- **Scope the legal obligation with counsel.** The European Accessibility Act covers specified products and services; WCAG testing does not by itself determine legal compliance.
- **Keep a release record.** Capture the video version, languages, track versions, review results and owners so updates can be rechecked.

![Accessible video workflow: plan content and rights, generate or upload tracks, review and approve, test the published player, then monitor and update.]({{ '/assets/img/blog/aem-dynamic-media-video-accessibility/01-video-workflow.svg' | relative_url }}){: width="1200" height="420" loading="lazy" decoding="async"}

## What is documented—and what still needs testing

Adobe's documentation for [generating and translating captions](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/dynamicmedia/dynamic-media-open-apis/generate-translate-captions), updated 29 October 2026, describes generating captions from supported audio tracks, translating supported captions, editing generated captions and approving them for delivery. It says approved captions are available through the CC control on the OpenAPI `/play` URL.

The separate [multiple audio and caption tracks guide](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/dynamicmedia/dynamic-media-open-apis/multi-audio-multi-caption), updated the same day, documents uploaded `.mp3` audio and `.vtt` caption files, language and track labels, and an audio-description track type. Check entitlement, availability and the current documentation for your environment. These are documented capabilities, not a claim that I tested them in your Adobe account or that every custom player supports them.

| Need | Documented capability | What the team still owns |
|---|---|---|
| Caption a video | Generate from a supported audio track or upload a caption file | Accuracy, timing, speaker identification and meaningful non-speech sounds |
| Localize captions | Translate supported captions or upload language-specific files | Translation review, terminology and language selection in the published player |
| Offer another audio track | Upload supported audio and label its language and type | Correct synchronization, intelligibility and whether the content meets the need |
| Describe visual information | Label an uploaded track as audio description | A description that actually communicates the necessary visual information |
| Add interactive product links | Dynamic Media also documents an [interactive video workflow](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/dynamicmedia/interactive-videos) | Accessibility of the specific viewer, embedding, links and any resulting dialogs |

The interactive-video documentation and the OpenAPI track documentation describe different workflows, and Video Interactivity in OpenAPI is a third, beta, option. Do not assume that a viewer or interactive feature from one workflow automatically supports every feature in the other. Verify the supported combination and licence in your environment.

## Generated captions are a first draft

Automatic generation can save transcription time, but the result needs review by a person who understands the language and subject. Brand names, acronyms, numbers, overlapping speakers and background sound are common places to look for errors. A caption is not just dialogue: it also conveys who is speaking and important sounds when that information is needed to understand the video.

Review translated captions independently. A correct transcription in one language does not prove that a translation is accurate, well timed or culturally appropriate. If the video changes, check whether existing captions and translations still match the new cut. Keep an accessible transcript when it helps users search, review or consume the content in another way; do not assume a transcript automatically substitutes for captions in every situation.

Adobe's generation guide describes a processing and approval lifecycle for generated captions. Its multiple-track guide separately notes that files added to an already approved parent video can be automatically approved after processing. Design the editorial process around your actual workflow: verify status and published behavior rather than assuming every new file will wait for a manual approval step.

## Captions, audio description and the actual standard

For **WCAG 2.2** testing, distinguish the requirements rather than calling every track a subtitle:

| Criterion | Level | What to check |
|---|---|---|
| [1.2.2 Captions (Prerecorded)](https://www.w3.org/WAI/WCAG22/Understanding/captions-prerecorded.html) | A | Captions for prerecorded audio in synchronized media, subject to the clearly labelled media-alternative-for-text exception |
| [1.2.3 Audio Description or Media Alternative (Prerecorded)](https://www.w3.org/WAI/WCAG22/Understanding/audio-description-or-media-alternative-prerecorded.html) | A | An alternative for time-based media, or audio description, for prerecorded video content in synchronized media, subject to the clearly labelled alternative-for-text exception |
| [1.2.4 Captions (Live)](https://www.w3.org/WAI/WCAG22/Understanding/captions-live.html) | AA | Captions for live audio in synchronized media within the criterion's scope |
| [1.2.5 Audio Description (Prerecorded)](https://www.w3.org/WAI/WCAG22/Understanding/audio-description-prerecorded.html) | AA | Audio description for important visual information not already conveyed by the main audio |

At Level A, criterion 1.2.3 lets you meet the need with either audio description or a media alternative such as a full text transcript. At Level AA, 1.2.5 asks for audio description itself, so a transcript alone does not meet it. W3C explains that an additional audio description is not necessary when the existing audio already conveys all important visual information. Otherwise, a translated dialogue track or a text transcript alone is not automatically equivalent to the audio description required by 1.2.5. Assess the content and the applicable exceptions against the actual criteria.

For example, a product demonstration may show a button label and a warning without speaking either. Captions of the dialogue will not communicate those visual details to someone who cannot see the video. An accessible production plan either makes the original narration convey that information or provides an appropriate described version; the team then tests how a viewer finds and uses it.

## Do not stop at the CC button

Test the actual published page, including its embed, surrounding content and any custom player controls. A vendor capability statement is useful evidence, but it does not certify the page you assembled.

1. **Keyboard:** reach play, pause, volume, captions, audio selection and fullscreen where provided; operate and leave controls without a keyboard trap.
2. **Screen reader:** check control names, states and announcements with the browser and assistive-technology combinations your support policy covers.
3. **Captions:** turn them on and off, change languages where offered, and confirm the right track, timing and legibility throughout playback.
4. **Audio:** switch tracks where supported and confirm the chosen language or description remains synchronized and understandable.
5. **Responsive use:** check zoom, mobile orientation and small screens; controls and captions should remain usable and not obscure essential content.
6. **Failure and change:** test an unavailable track and a revised video. Ensure the viewer gets a usable, explained alternative rather than silently receiving stale information.

Adobe's [Dynamic Media accessibility documentation](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/dynamicmedia/accessibility-dm) describes supported accessibility features, including authoring controls and caption delivery. Test the viewer and version you actually deploy; authoring keyboard support does not by itself prove public playback controls or a custom embed are accessible.

## Interactive video is a separate user journey

There are now two Adobe routes, with different statuses. The established one is the classic [interactive video workflow](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/dynamicmedia/interactive-videos). The newer one is **Video Interactivity** in Dynamic Media with OpenAPI capabilities, which the release notes (2026.12.0, updated 22 December 2026) list under beta features. It lets authors add chapters and text, image and card overlays, and plays them in the new Video Viewer. Because it is beta, check the terms and availability for your environment before you plan a launch around it. Separately, the **branded video viewer and customizable presets** were listed as generally available in the 2026.10.0 notes (29 October 2026). Neither status tells you whether the player meets WCAG, so the tests below still apply.

Adobe documents interactive videos with time-linked product or information thumbnails. An interactive panel can be valuable, but it creates additional questions: can someone reach each link by keyboard, understand its name and destination, and use it without reacting to a fleeting timed cue? If a link opens a quick-view dialog, test focus movement, the close control and return of focus.

Offer a persistent, clearly labelled list of the relevant products or destinations outside the timed interaction when that is appropriate for the experience. Test that the alternative contains the same meaningful choices and stays synchronized with the current campaign. Do not assume an alternative list fixes an inaccessible player or makes every interactive control conformant.

## Make the review a release gate

Assign a content owner, a caption reviewer for each language, an accessibility tester and an operations owner. Record the source-video version, rights, language, track type, review status, published URL, test environment and unresolved defects. Re-open the review when the cut, captions, viewer, embed or interactive destinations change.

As an illustrative planning example, **10 videos × 2 caption languages = 20 caption-track reviews**. If each review takes 15 minutes, that is 300 minutes, or five person-hours, before translation, audio-description production, remediation and player testing. Actual time varies with duration, content and error rate; measure a representative pilot rather than treating this as a standard rate.

The [Dynamic Media URL and srcset builder]({{ '/tools/dynamic-media-url-builder/' | relative_url }}) is useful for related **image** delivery, such as a video poster; it does not generate video playback URLs, captions or an accessibility assessment.

{% assign governed_delivery_post = site.posts | where: 'url', '/blog/2027/03/governed-dynamic-media-openapi-delivery/' | first %}
{% if governed_delivery_post %}For restricted asset delivery, see [governed Dynamic Media delivery]({{ governed_delivery_post.url | relative_url }}).{% endif %}

## EAA and common mistakes

The [European Commission's EAA overview](https://commission.europa.eu/strategy-and-policy/policies/justice-and-fundamental-rights/disability/european-accessibility-act-eaa_en) lists covered categories, including e-commerce and access to audiovisual media services. Whether a particular organization, service, content item or exception is covered depends on the applicable law and facts. Ask qualified counsel to assess scope and national implementation; do not infer a legal verdict solely from a WCAG checklist or a vendor feature.

Common mistakes:

- **Publishing automated captions without review.** Syntactically valid text can still misstate essential information.
- **Confusing subtitles with captions or audio description.** They serve different needs.
- **Approving a track without checking the public player.** The embed or selector may behave differently from author preview.
- **Testing only the video, not the interactive journey.** Links and dialogs have their own accessibility requirements.
- **Assuming the image URL builder handles video.** Poster images and video delivery are different workflows.
- **Treating a feature as a compliance certificate.** Record the actual scope, testing, defects and legal assessment.

An accessible video is a maintained content product, not just a file with a caption attached. If you are reviewing video delivery or accessibility on AEM, [get in touch]({{ '/contact/' | relative_url }}).

### References

- [Generate and translate captions in Dynamic Media with OpenAPI capabilities](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/dynamicmedia/dynamic-media-open-apis/generate-translate-captions) (Adobe Experience League, 29 October 2026)
- [Multi Audio and Multi Captions in Dynamic Media with OpenAPI capabilities Videos](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/dynamicmedia/dynamic-media-open-apis/multi-audio-multi-caption) (Adobe Experience League, 29 October 2026)
- [Interactive Videos](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/dynamicmedia/interactive-videos) (Adobe Experience League)
- [Current release notes, 2026.12.0](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/release-notes-current) and [2026.10.0 release notes](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/release-notes/release-notes/2026/2026-10-0) (Adobe Experience League)
- [Accessibility in Dynamic Media](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/assets/dynamicmedia/accessibility-dm) (Adobe Experience League)
- [WCAG 2.2: Captions (Prerecorded)](https://www.w3.org/WAI/WCAG22/Understanding/captions-prerecorded.html), [Audio Description or Media Alternative (Prerecorded)](https://www.w3.org/WAI/WCAG22/Understanding/audio-description-or-media-alternative-prerecorded.html), [Captions (Live)](https://www.w3.org/WAI/WCAG22/Understanding/captions-live.html) and [Audio Description (Prerecorded)](https://www.w3.org/WAI/WCAG22/Understanding/audio-description-prerecorded.html) (W3C)
- [European Accessibility Act](https://commission.europa.eu/strategy-and-policy/policies/justice-and-fundamental-rights/disability/european-accessibility-act-eaa_en) (European Commission)
