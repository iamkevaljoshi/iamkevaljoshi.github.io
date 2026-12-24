#!/usr/bin/env node
// British-spelling word list check for prose. Report only: every hit is a warning, exit code is always 0.
// Ignores fenced code, inline code, URLs, HTML tags, Liquid tags and front-matter keys that hold code or names.
import fs from 'node:fs';
import { argRoot, isMain, markLines, parseFrontMatter, prose, Report, rel, sourceFiles } from './lib.mjs';

// American -> British. Whole words, case-insensitive. Keep the list to words that are safe in this site's prose.
// Product and API names that must stay American (e.g. "color" in CSS, "Authorization") sit in ALLOW_CONTEXT below.
export const PAIRS = {
  color: 'colour', colors: 'colours', colored: 'coloured', coloring: 'colouring',
  behavior: 'behaviour', behaviors: 'behaviours', behavioral: 'behavioural',
  favorite: 'favourite', favorites: 'favourites', honor: 'honour', neighbor: 'neighbour', labor: 'labour',
  center: 'centre', centers: 'centres', centered: 'centred', meter: 'metre', fiber: 'fibre', theater: 'theatre',
  organize: 'organise', organizes: 'organises', organized: 'organised', organizing: 'organising', organization: 'organisation', organizations: 'organisations', organizational: 'organisational',
  optimize: 'optimise', optimizes: 'optimises', optimized: 'optimised', optimizing: 'optimising', optimization: 'optimisation', optimizations: 'optimisations',
  customize: 'customise', customizes: 'customises', customized: 'customised', customizing: 'customising', customization: 'customisation', customizations: 'customisations',
  normalize: 'normalise', normalizes: 'normalises', normalized: 'normalised', normalizing: 'normalising', normalization: 'normalisation',
  analyze: 'analyse', analyzes: 'analyses', analyzed: 'analysed', analyzing: 'analysing', analyzer: 'analyser',
  recognize: 'recognise', recognizes: 'recognises', recognized: 'recognised', recognizing: 'recognising',
  summarize: 'summarise', summarizes: 'summarises', summarized: 'summarised', summarizing: 'summarising',
  prioritize: 'prioritise', prioritizes: 'prioritises', prioritized: 'prioritised', prioritizing: 'prioritising',
  standardize: 'standardise', standardized: 'standardised', standardization: 'standardisation',
  minimize: 'minimise', minimized: 'minimised', maximize: 'maximise', maximized: 'maximised',
  authorize: 'authorise', authorized: 'authorised', authorization: 'authorisation',
  initialize: 'initialise', initialized: 'initialised', initialization: 'initialisation',
  synchronize: 'synchronise', synchronized: 'synchronised', synchronization: 'synchronisation',
  serialize: 'serialise', serialized: 'serialised', serialization: 'serialisation',
  localize: 'localise', localized: 'localised', localization: 'localisation',
  modernize: 'modernise', modernized: 'modernised', modernization: 'modernisation',
  categorize: 'categorise', categorized: 'categorised', categorization: 'categorisation',
  generalize: 'generalise', generalized: 'generalised', visualize: 'visualise', visualized: 'visualised', visualization: 'visualisation',
  utilize: 'utilise', utilized: 'utilised', utilization: 'utilisation',
  realize: 'realise', realized: 'realised', specialize: 'specialise', specialized: 'specialised',
  emphasize: 'emphasise', emphasized: 'emphasised', apologize: 'apologise', capitalize: 'capitalise',
  monetize: 'monetise', containerize: 'containerise', virtualize: 'virtualise', parameterize: 'parameterise',
  defense: 'defence', offense: 'offence',
  program: null, // ambiguous (computer program is fine in British English): intentionally not flagged
  gray: 'grey', judgment: 'judgement', fulfill: 'fulfil', fulfillment: 'fulfilment', enrollment: 'enrolment',
  traveled: 'travelled', canceled: 'cancelled', canceling: 'cancelling', modeling: 'modelling', modeled: 'modelled',
  labeled: 'labelled', labeling: 'labelling', signaled: 'signalled', signaling: 'signalling', fueled: 'fuelled',
  skeptical: 'sceptical', skeptic: 'sceptic', aluminum: 'aluminium', tire: null,
  artifact: null, // "artefact" is British but "artifact" is the technical term in build tooling: not flagged
  whilst: null, acknowledgment: 'acknowledgement', mold: 'mould', plow: 'plough', pajamas: 'pyjamas',
  sulfur: 'sulphur', draft: null, cozy: 'cosy', ax: null, practise: null, sizable: 'sizeable',
  'e-mail': null, learnt: null, toward: null, afterward: 'afterwards', cancelation: 'cancellation',
};

// Words that are code identifiers, product names or protocol terms and legitimately American.
const SKIP_WORDS = new Set(['license', 'authorization', 'authorized', 'authorize', 'center', 'color', 'colors', 'catalog', 'dialog', 'analyzer', 'program']);
// A word is skipped when it appears next to these tokens (CSS properties, headers, API names).
const CONTEXT_SKIP = /(?:authorization\s*(?:header|:)|\bAuthorization\b|text-align|background-color|color:|license\s*(?:key|file|server|id)|dialog\s*(?:box)?\s*(?:component|\.)|\bcatalog\s*(?:api|service))/i;

export function findHits(text, { strictWords = false } = {}) {
  const hits = [];
  const re = /[A-Za-z][A-Za-z'-]*[A-Za-z]|[A-Za-z]/g; let m;
  while ((m = re.exec(text))) {
    const w = m[0], lw = w.toLowerCase();
    const alt = PAIRS[lw];
    if (!alt) continue;
    // skip camelCase / snake / identifiers adjacent to _ . / - joined tokens
    const prev = text[m.index - 1], next = text[m.index + w.length];
    if (prev === '_' || prev === '/' || prev === '.' || prev === '-' || prev === '#' || prev === '$' || prev === '@') continue;
    if (next === '_' || next === '/' || next === '(' || next === '=' || next === '.' && /[A-Za-z]/.test(text[m.index + w.length + 1] || '')) continue;
    // product and feature names in Title Case ("Best Practices Analyzer", "Dynamic Media Optimization"): skip
    if (/^[A-Z]/.test(w)) {
      const before = /([A-Za-z][A-Za-z-]*)\s$/.exec(text.slice(0, m.index));
      const after = /^\s([A-Za-z][A-Za-z-]*)/.exec(text.slice(m.index + w.length));
      if ((before && /^[A-Z]/.test(before[1]) && !/[.!?:]\s*$/.test(text.slice(0, m.index).trimEnd().slice(-2))) || (after && /^[A-Z]/.test(after[1]) && before)) continue;
    }
    // allow capitalised mid-word identifiers like "Authorization"
    if (/[a-z][A-Z]/.test(w)) continue;
    if (!strictWords && SKIP_WORDS.has(lw)) { if (CONTEXT_SKIP.test(text.slice(Math.max(0, m.index - 20), m.index + w.length + 20))) continue; }
    hits.push({ word: w, suggest: alt, col: m.index });
  }
  return hits;
}

const FM_PROSE_KEYS = ['title', 'description', 'lede', 'summary', 'seo_title', 'ai_summary', 'outcome', 'prereq', 'mistake'];

export function run(root = process.cwd()) {
  const rep = new Report('spelling');
  for (const f of sourceFiles(root, ['_posts', '_learn', '_tools', '_topics', '_work'])) {
    const src = fs.readFileSync(f, 'utf8');
    const p = parseFrontMatter(src);
    const r = rel(root, f);
    const seen = new Set();
    const report = (line, hit, ctx) => {
      const key = line + ':' + hit.word.toLowerCase();
      if (seen.has(key)) return; seen.add(key);
      rep.warn(r, line, `"${hit.word}" -> "${hit.suggest}"`);
    };
    if (p) {
      for (const k of FM_PROSE_KEYS) if (typeof p.data[k] === 'string') for (const h of findHits(prose(p.data[k]))) report(0, h);
      for (const fq of Array.isArray(p.data.faq) ? p.data.faq : []) for (const k of ['q', 'a']) if (fq && typeof fq[k] === 'string') for (const h of findHits(prose(fq[k]))) report(0, h);
    }
    const body = p ? p.body : src;
    const isHtml = f.endsWith('.html');
    let inScript = false;
    for (const ln of markLines(body, (p ? p.fmLines : 0) + 1)) {
      if (ln.inCode) continue;
      let t = ln.text;
      if (isHtml) {
        if (/<script\b/i.test(t) && !/<\/script>/i.test(t)) inScript = true;
        if (inScript) { if (/<\/script>/i.test(t)) inScript = false; continue; }
      }
      for (const h of findHits(prose(t))) report(ln.line, h);
    }
  }
  return rep;
}

if (isMain(import.meta.url)) {
  const rep = run(argRoot(process.argv.slice(2)));
  rep.print(Number(process.env.SPELLING_LIMIT) || 40);
  process.exit(0);
}
