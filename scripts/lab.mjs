#!/usr/bin/env node
/*
  Rebuilds the Motion Lab from @jake-chvatal's "ui research [intake]" channel.

  It reads the channel through the public Are.na API, recomputes the measured
  counts in `src/lab.ts`, and — unless `--data` — downloads every picked block
  and transcodes it to the 720px poster and four-second clip in
  `public/images/lab/` (a still workshop keeps only the poster).

  The curation (lanes, rules, cadence, open questions and the picked block
  ids) lives in `scripts/lab-curation.json`; one workshop per picked block
  lives in `scripts/lab-workshops.json`, including the kind of interactive
  demo (`enter`, `deck`, `split`, `mask`, `type`, `spring`, `drag`, `press`,
  `scroll`, `orbit`, `knob`, `count`, `inspect`, `construct`) that teaches
  that post's move. This script owns the measured data and the media, so
  `src/lab.ts` is generated: edit the JSON, not it.

  Usage:
    node scripts/lab.mjs             # data and media
    node scripts/lab.mjs --data      # data only, keep existing clips (still
                                    # needs ffmpeg to read their size)
    node scripts/lab.mjs --force     # data, and re-encode every clip

  Needs `ffmpeg` on PATH for the media step, or FFMPEG=/path/to/ffmpeg.
*/

import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const curationPath = join(root, 'scripts/lab-curation.json')
const workshopsPath = join(root, 'scripts/lab-workshops.json')
const labPath = join(root, 'src/lab.ts')
const mediaDir = join(root, 'public/images/lab')
const API = 'https://api.are.na/v2/channels'

/* The interactive demos the lab ships; one per workshop. */
const DEMO_KINDS = [
  'enter',
  'deck',
  'split',
  'mask',
  'type',
  'spring',
  'drag',
  'press',
  'scroll',
  'orbit',
  'knob',
  'count',
  'inspect',
  'construct',
]

const args = new Set(process.argv.slice(2))
const dataOnly = args.has('--data')
const force = args.has('--force')

const fmt = (n) => n.toLocaleString('en-US')
const pad = (n) => String(n).padStart(2, '0')

function fail(message) {
  console.error(`lab: ${message}`)
  process.exit(1)
}

function usage() {
  console.log(`Rebuilds the Motion Lab from Are.na.

  node scripts/lab.mjs            data and clips
  node scripts/lab.mjs --data     data only (keeps existing clips; still
                                  needs ffmpeg to read their size)
  node scripts/lab.mjs --force    re-encode every clip
  node scripts/lab.mjs --help     this message

The lane rules, picked blocks and copy live in scripts/lab-curation.json.
FFMPEG=/path/to/ffmpeg overrides the ffmpeg binary on PATH.`)
}

function valid(value) {
  return typeof value === 'string' && value.trim().length > 0
}

/* Single quotes, escaped like the rest of src/. */
function q(value) {
  return `'${String(value).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' ')}'`
}

/* Decodes the entities Are.na leaves in descriptions. */
function decode(text) {
  return text
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
}

/*
  The intake's text is markdown-ish: links point at the source, bold marks the
  first line, and most descriptions are just a URL. Keep the prose, drop the
  machinery, so a note only exists when the block actually says something.
*/
function plain(text) {
  return decode(String(text ?? ''))
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\*\*|__|~~|`/g, '')
    .replace(/[\u200e\u200f\u202a-\u202e]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/* Cuts at a word boundary with an ellipsis. */
function clip(text, max) {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const space = cut.lastIndexOf(' ')
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[.,;:—-]$/, '')}…`
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return undefined
  }
}

const isGif = (block) => /gif/i.test(block.image?.content_type ?? '')

function typeOf(block) {
  if (block.class === 'Image') return isGif(block) ? 'Gif' : 'Still'
  if (block.class === 'Attachment') return /^video\//.test(block.attachment?.content_type ?? '') ? 'Video' : 'File'
  if (block.class === 'Media') return 'Embed'
  if (block.class === 'Link') return 'Link'
  if (block.class === 'Text') return 'Note'
  throw new Error(`block ${block.id}: cannot place a ${block.class} in the lab`)
}

/* The file a block's clip is cut from: an original GIF or an uploaded video. */
function mediaSource(block) {
  if (block.class === 'Image' && isGif(block)) return block.image?.original?.url
  if (block.class === 'Attachment' && /^video\//.test(block.attachment?.content_type ?? '')) {
    return block.attachment?.url
  }
  return undefined
}

/* A `still` workshop keeps one frame of the block; no clip is cut. */
function stillSource(block) {
  return block.class === 'Image' ? block.image?.original?.url : undefined
}

function summarize(blocks) {
  const count = (test) => blocks.filter(test).length
  const images = count((b) => b.class === 'Image')
  const gifs = count((b) => b.class === 'Image' && isGif(b))
  const files = count((b) => b.class === 'Attachment')
  const links = blocks.filter((b) => b.class === 'Link')
  const linkHosts = links.map((b) => hostOf(b.source?.url) ?? '')
  const embeds = count((b) => b.class === 'Media')

  return {
    read: blocks.length,
    images,
    stills: images - gifs,
    gifs,
    links: links.length,
    x: linkHosts.filter((h) => /(^|\.)(x|twitter)\.com$/.test(h)).length,
    instagram: linkHosts.filter((h) => h === 'instagram.com').length,
    files,
    videoFiles: count((b) => b.class === 'Attachment' && /^video\//.test(b.attachment?.content_type ?? '')),
    pdfs: count((b) => b.class === 'Attachment' && /pdf/.test(b.attachment?.content_type ?? '')),
    embeds,
    notes: count((b) => b.class === 'Text'),
    channels: count((b) => b.class === 'Channel'),
    described: count((b) => valid(b.description)),
  }
}

function mapContributors(blocks) {
  const counts = new Map()
  for (const block of blocks) {
    const slug = block.user?.slug
    if (slug) counts.set(slug, (counts.get(slug) ?? 0) + 1)
  }
  const ranked = [...counts].sort((a, b) => b[1] - a[1])
  return { contributors: counts.size, top: ranked[0] ?? ['jake-chvatal', 0] }
}

function validateWorkshops(curation, workshops) {
  for (const { id } of curation.picks) {
    const workshop = workshops[id]
    if (!workshop) fail(`block ${id} has no workshop in scripts/lab-workshops.json`)
    for (const key of ['move', 'why', 'try', 'watch']) {
      if (!valid(workshop[key])) fail(`workshop ${id} needs a ${key}`)
    }
    if (!Array.isArray(workshop.rebuild) || workshop.rebuild.length !== 3 || !workshop.rebuild.every(valid)) {
      fail(`workshop ${id} needs exactly three rebuild steps`)
    }
    if (workshop.still !== undefined && typeof workshop.still !== 'boolean') {
      fail(`workshop ${id} has a still flag that is not a boolean`)
    }
    if (!DEMO_KINDS.includes(workshop.demo)) {
      fail(`workshop ${id} needs a demo: one of ${DEMO_KINDS.join(', ')}`)
    }
  }
  const picked = new Set(curation.picks.map((pick) => String(pick.id)))
  for (const id of Object.keys(workshops)) {
    if (!picked.has(id)) fail(`workshop ${id} has no picked block in scripts/lab-curation.json`)
  }
}

function validate(curation) {
  if (!valid(curation.slug) || !valid(curation.url)) fail('scripts/lab-curation.json needs a slug and url')
  for (const key of ['lanes', 'picks', 'rules', 'cadence', 'open']) {
    if (!Array.isArray(curation[key]) || !curation[key].length) fail(`no ${key} in scripts/lab-curation.json`)
  }

  const lanes = new Set()
  for (const lane of curation.lanes) {
    if (!valid(lane.id) || !valid(lane.name) || !valid(lane.blurb) || !valid(lane.test)) {
      fail(`lane ${lane.id ?? '?'} needs an id, name, blurb and test`)
    }
    if (lanes.has(lane.id)) fail(`lane ${lane.id} is listed twice`)
    lanes.add(lane.id)
    if (lane.match !== undefined) {
      try {
        new RegExp(lane.match, 'i')
      } catch {
        fail(`lane ${lane.id} has an invalid match pattern`)
      }
    }
  }

  const picks = new Set()
  for (const pick of curation.picks) {
    if (!Number.isInteger(pick.id)) fail(`pick ${pick.id ?? '?'} has no numeric block id`)
    if (picks.has(pick.id)) fail(`block ${pick.id} is picked twice`)
    picks.add(pick.id)
    if (!lanes.has(pick.lane)) fail(`block ${pick.id} is in unknown lane "${pick.lane}"`)
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/*
  Are.na answers a burst with a Cloudflare challenge or a 429, so back off
  (and honour Retry-After) instead of hammering it. A challenge page is HTML,
  not JSON, which is why the body is parsed here.
*/
async function getJson(url, what) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(url, { headers: { 'user-agent': 'inspo-motion-lab' } })
    const body = await res.text()
    if (res.ok) {
      try {
        return JSON.parse(body)
      } catch {
        /* a challenge page, retry */
      }
    }
    const json = body.trimStart().startsWith('{')
    if (json && res.status !== 429 && res.status < 500) throw new Error(`${what}: HTTP ${res.status}`)
    if (attempt === 4) break
    const after = Number(res.headers.get('retry-after')) * 1000
    await sleep(Math.min(Math.max(after || attempt * 2000, 1500), 20000))
  }
  throw new Error(`${what}: gave up after four tries`)
}

/*
  Every page of the channel, keyed by id so a duplicate or a shifted page is
  harmless. `length` is only a snapshot: if the channel gains or loses a block
  while we page through it, the set can come up short. Re-read the pages that
  came back short once; if Are.na still serves fewer than it lists, keep what
  it served and say so rather than failing the rebuild.
*/
async function readChannel(slug) {
  const per = 100
  const seen = new Map()
  const shortPages = new Set()
  const take = (blocks) => {
    for (const block of blocks ?? []) seen.set(block.id, block)
  }

  const first = await getJson(`${API}/${slug}?per=${per}&page=1`, 'the channel')
  const total = first.length
  take(first.contents)

  for (let page = 2; page <= Math.ceil(total / per); page++) {
    const body = await getJson(`${API}/${slug}?per=${per}&page=${page}`, `page ${page}`)
    if ((body.contents?.length ?? 0) < per) shortPages.add(page)
    take(body.contents)
    if (page % 5 === 0) console.error(`  read page ${page}: ${seen.size} / ${total} blocks`)
  }

  if (seen.size < total) {
    for (const page of shortPages) {
      const body = await getJson(`${API}/${slug}?per=${per}&page=${page}`, `page ${page} again`)
      take(body.contents)
    }
    if (seen.size < total) {
      console.error(`  warning: Are.na lists ${total} blocks but served ${seen.size}; using what it served`)
    }
  }

  return { blocks: [...seen.values()] }
}

function ffmpegPath() {
  const bin = process.env.FFMPEG || 'ffmpeg'
  const probe = spawnSync(bin, ['-version'], { encoding: 'utf8' })
  if (probe.error || probe.status !== 0) {
    fail(`ffmpeg not found at ${bin}; install it or set FFMPEG=/path/to/ffmpeg`)
  }
  return bin
}

function existingMedia(id) {
  const clip = join(mediaDir, `${id}.mp4`)
  const poster = join(mediaDir, `${id}.webp`)
  return existsSync(clip) && existsSync(poster) ? { clip, poster } : null
}

/* Width and height from ffmpeg's own stream line, so ffprobe is not needed. */
function dimensions(file) {
  const run = spawnSync(ffmpegPath(), ['-hide_banner', '-i', file], { encoding: 'utf8' })
  const match = /Stream #\S+.*?Video: .*?(\d{2,5})x(\d{2,5})/.exec(run.stderr ?? '')
  if (!match) throw new Error(`cannot read the size of ${file}`)
  return { w: Number(match[1]), h: Number(match[2]) }
}

function encode(bin, argv, what) {
  const run = spawnSync(bin, ['-hide_banner', '-loglevel', 'error', '-y', ...argv], { encoding: 'utf8' })
  if (run.status !== 0) throw new Error(`${what}: ${(run.stderr ?? '').trim().split('\n').pop()}`)
}

async function buildMedia(id, source, { force }) {
  const clip = join(mediaDir, `${id}.mp4`)
  const poster = join(mediaDir, `${id}.webp`)
  if (!force && existsSync(clip) && existsSync(poster)) return { clip, poster }

  mkdirSync(mediaDir, { recursive: true })
  const dir = mkdtempSync(join(tmpdir(), 'lab-'))
  const input = join(dir, 'source')
  // Encode next to the destination: /tmp can be another filesystem (EXDEV),
  // and a partly written clip must never be renamed into place.
  const outClip = join(mediaDir, `${id}.tmp.mp4`)
  const outPoster = join(mediaDir, `${id}.tmp.webp`)
  const ffmpeg = ffmpegPath()

  try {
    console.error(`  ${id}: download`)
    const res = await fetch(source, { headers: { 'user-agent': 'inspo-motion-lab' } })
    if (!res.ok) throw new Error(`download ${id}: HTTP ${res.status}`)
    writeFileSync(input, Buffer.from(await res.arrayBuffer()))

    console.error(`  ${id}: transcode`)
    encode(ffmpeg, ['-i', input, '-t', '4', '-vf', 'fps=12,scale=720:-2', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '32', '-preset', 'veryfast', '-movflags', '+faststart', outClip], `clip ${id}`)
    encode(ffmpeg, ['-i', outClip, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '75', outPoster], `poster ${id}`)

    renameSync(outClip, clip)
    renameSync(outPoster, poster)
    return { clip, poster }
  } finally {
    rmSync(dir, { recursive: true, force: true })
    rmSync(outClip, { force: true })
    rmSync(outPoster, { force: true })
  }
}

/* A still workshop gets the frame as a 720px poster and no clip. */
async function buildStill(id, source, { force }) {
  const poster = join(mediaDir, `${id}.webp`)
  if (!force && existsSync(poster)) return { poster }

  mkdirSync(mediaDir, { recursive: true })
  const dir = mkdtempSync(join(tmpdir(), 'lab-'))
  const input = join(dir, 'source')
  const outPoster = join(mediaDir, `${id}.tmp.webp`)
  const ffmpeg = ffmpegPath()

  try {
    console.error(`  ${id}: download a still`)
    const res = await fetch(source, { headers: { 'user-agent': 'inspo-motion-lab' } })
    if (!res.ok) throw new Error(`download ${id}: HTTP ${res.status}`)
    writeFileSync(input, Buffer.from(await res.arrayBuffer()))

    console.error(`  ${id}: still frame`)
    encode(ffmpeg, ['-i', input, '-frames:v', '1', '-vf', 'scale=720:-2', '-c:v', 'libwebp', '-quality', '75', outPoster], `still ${id}`)

    renameSync(outPoster, poster)
    return { poster }
  } finally {
    rmSync(dir, { recursive: true, force: true })
    rmSync(outPoster, { force: true })
  }
}

function makePicks(curation, byId) {
  const lanes = curation.lanes
  const texts = [...byId.values()].map((block) => `${block.title ?? ''} ${block.description ?? ''}`)
  const mentions = new Map(
    lanes.map((lane) => {
      if (!lane.match) return [lane.id, 0]
      const re = new RegExp(lane.match, 'i')
      return [lane.id, texts.filter((text) => re.test(text)).length]
    }),
  )

  const picks = curation.picks.map(({ id, lane }) => {
    const block = byId.get(id)
    if (!block) throw new Error(`block ${id} is no longer in the channel`)
    const source = block.source?.url
    return {
      id,
      type: typeOf(block),
      lane,
      title: titleOf(block),
      note: noteOf(block),
      source,
      host: hostOf(source),
      by: block.user?.slug ?? 'unknown',
      added: (block.created_at ?? '').slice(0, 10),
    }
  })

  return { picks, mentions }
}

function titleOf(block) {
  const title = plain(block.title)
  if (!title || /\.(gif|mp4|m4v|mov|webm|png|jpe?g|webp|svg)$/i.test(title) || /^screenshot/i.test(title)) {
    return ''
  }
  return clip(title, 120)
}

function noteOf(block) {
  const note = plain(block.description)
  return /[\p{L}\p{N}]/u.test(note) ? clip(note, 220) : ''
}

function renderLab(lab) {
  return `export const LAB = {
  title: ${q(lab.title)},
  tagline: ${q(lab.tagline)},
  channel: ${q(lab.channel)},
  owner: ${q(lab.owner)},
  url: ${q(lab.url)},
  read: ${lab.read},
  moving: ${lab.moving},
  updated: ${q(lab.updated)},
} as const
`
}

function renderMix(mix) {
  return `export const MIX: { type: string; count: number; note: string }[] = [
${mix.map((m) => `  { type: ${q(m.type)}, count: ${m.count}, note: ${q(m.note)} },`).join('\n')}
]
`
}

function renderLanes(lanes) {
  const body = lanes
    .map(
      (lane) => `  {
    id: ${q(lane.id)},
    name: ${q(lane.name)},
    blurb: ${q(lane.blurb)},
    test: ${q(lane.test)},
    mentions: ${lane.mentions},
  },`,
    )
    .join('\n')
  return `export const LANES: Lane[] = [
${body}
]
`
}

function renderRules(rules) {
  const body = rules
    .map((rule) => `  {
    title: ${q(rule.title)},
    body: ${q(rule.body)},
  },`)
    .join('\n')
  return `export const RULES: { title: string; body: string }[] = [
${body}
]
`
}

function renderCadence(cadence) {
  const body = cadence.map((step) => `  { when: ${q(step.when)}, what: ${q(step.what)} },`).join('\n')
  return `export const CADENCE: { when: string; what: string }[] = [
${body}
]
`
}

function renderFindings(findings) {
  const body = findings
    .map(
      (finding) => `  {
    figure: ${q(finding.figure)},
    label: ${q(finding.label)},
    body: ${q(finding.body)},
  },`,
    )
    .join('\n')
  return `export const FINDINGS: { figure: string; label: string; body: string }[] = [
${body}
]
`
}

function renderOpen(open) {
  return `export const OPEN: string[] = [
${open.map((question) => `  ${q(question)},`).join('\n')}
]
`
}

function renderPicks(picks) {
  const body = picks
    .map((pick) => {
      const fields = [
        `    id: ${pick.id},`,
        `    type: ${q(pick.type)},`,
        `    lane: ${q(pick.lane)},`,
        `    title: ${q(pick.title)},`,
      ]
      if (pick.note) fields.push(`    note: ${q(pick.note)},`)
      if (pick.source) fields.push(`    source: ${q(pick.source)},`)
      if (pick.host) fields.push(`    host: ${q(pick.host)},`)
      fields.push(`    by: ${q(pick.by)},`, `    added: ${q(pick.added)},`)
      if (pick.poster) fields.push(`    poster: ${q(pick.poster)},`)
      if (pick.clip) fields.push(`    clip: ${q(pick.clip)},`)
      if (pick.w) fields.push(`    w: ${pick.w},`)
      if (pick.h) fields.push(`    h: ${pick.h},`)
      return `  {\n${fields.join('\n')}\n  },`
    })
    .join('\n')
  return `export const PICKS: Pick[] = [
${body}
]
`
}

function renderWorkshops(workshops, picks) {
  const body = picks
    .map((pick) => {
      const workshop = workshops[pick.id]
      return `  {
    id: ${pick.id},
${workshop.still ? '    still: true,\n' : ''}    demo: ${q(workshop.demo)},
    move: ${q(workshop.move)},
    why: ${q(workshop.why)},
    rebuild: [
${workshop.rebuild.map((step) => `      ${q(step)},`).join('\n')}
    ],
    try: ${q(workshop.try)},
    watch: ${q(workshop.watch)},
  },`
    })
    .join('\n')
  return `export const WORKSHOPS: Workshop[] = [
${body}
]
`
}

function render(curation, lab, mix, lanes, findings, picks, workshops) {
  return `/*
  Generated by \`node scripts/lab.mjs\` from @${curation.owner}'s "${curation.channel}"
  channel on Are.na (read ${lab.updated}). Every count is measured, every pick
  links back to its block, and the media in public/images/lab/ is cut from the
  originals.

  Do not edit this file. The lanes, rules and picks live in
  scripts/lab-curation.json and the workshops in scripts/lab-workshops.json;
  the measured data and the clips are rebuilt by \`node scripts/lab.mjs\`
  (needs ffmpeg).
*/

export type LabLane = 'easing' | 'choreo' | 'gesture' | 'transition' | 'scroll' | 'feedback' | 'unfiled'

export type LabType = 'Gif' | 'Video' | 'Still' | 'Link' | 'Embed' | 'Note' | 'File'

export type Lane = {
  id: LabLane
  name: string
  blurb: string
  test: string
  /** Posts in the intake whose title or description matches this lane's words. */
  mentions: number
}

export type Pick = {
  id: number
  type: LabType
  lane: LabLane
  /** Empty when the block has no title of its own, which is most GIFs. */
  title: string
  note?: string
  source?: string
  host?: string
  by: string
  added: string
  poster?: string
  clip?: string
  w?: number
  h?: number
}

export type DemoKind =
  | 'enter'
  | 'deck'
  | 'split'
  | 'mask'
  | 'type'
  | 'spring'
  | 'drag'
  | 'press'
  | 'scroll'
  | 'orbit'
  | 'knob'
  | 'count'
  | 'inspect'
  | 'construct'

export type Workshop = {
  id: number
  /** True when the block no longer moves and the workshop is about its frame. */
  still?: boolean
  /** The interactive demo that teaches this post's move. */
  demo: DemoKind
  /** The mechanism, named in one line. */
  move: string
  why: string
  /** Three steps that rebuild the move. */
  rebuild: [string, string, string]
  try: string
  watch: string
}

${renderLab(lab)}
${renderMix(mix)}
${renderLanes(lanes)}
${renderRules(curation.rules)}
${renderCadence(curation.cadence)}
${renderFindings(findings)}
${renderOpen(curation.open)}
${renderPicks(picks)}
${renderWorkshops(workshops, picks)}
/** Every block links back to Are.na. */
export const blockUrl = (id: number) => \`https://www.are.na/block/\${id}\`
`
}

async function main() {
  if (args.has('--help')) return usage()
  for (const arg of args) {
    if (!['--data', '--force', '--help'].includes(arg)) fail(`unknown flag ${arg} (try --help)`)
  }

  const curation = JSON.parse(readFileSync(curationPath, 'utf8'))
  const workshops = JSON.parse(readFileSync(workshopsPath, 'utf8'))
  validate(curation)
  validateWorkshops(curation, workshops)

  console.error(`Reading @${curation.owner}'s "${curation.channel}"...`)
  const { blocks } = await readChannel(curation.slug)
  const byId = new Map(blocks.map((block) => [block.id, block]))
  const stats = summarize(blocks)
  const { contributors, top } = mapContributors(blocks)
  const { picks, mentions } = makePicks(curation, byId)

  if (!dataOnly) {
    mkdirSync(mediaDir, { recursive: true })
    for (const pick of picks) {
      const block = byId.get(pick.id)
      if (workshops[pick.id].still) {
        const source = stillSource(block)
        if (!source) throw new Error(`block ${pick.id} is a still workshop but has no image`)
        await buildStill(pick.id, source, { force })
        pick.type = 'Still'
        pick.poster = `/images/lab/${pick.id}.webp`
        delete pick.clip
        Object.assign(pick, dimensions(join(mediaDir, `${pick.id}.webp`)))
        continue
      }
      const source = mediaSource(block)
      if (!source) {
        console.error(`  ${pick.id}: no motion to cut`)
        continue
      }
      const media = await buildMedia(pick.id, source, { force })
      pick.poster = `/images/lab/${pick.id}.webp`
      pick.clip = `/images/lab/${pick.id}.mp4`
      Object.assign(pick, dimensions(media.clip))
    }
  } else {
    for (const pick of picks) {
      const block = byId.get(pick.id)
      if (workshops[pick.id].still) {
        const poster = join(mediaDir, `${pick.id}.webp`)
        if (!existsSync(poster)) {
          console.error(`  ${pick.id}: no still poster yet, run without --data to build it`)
          continue
        }
        pick.type = 'Still'
        pick.poster = `/images/lab/${pick.id}.webp`
        delete pick.clip
        Object.assign(pick, dimensions(poster))
        continue
      }
      if (!mediaSource(block)) continue
      const media = existingMedia(pick.id)
      if (!media) {
        console.error(`  ${pick.id}: no clip yet, run without --data to cut it`)
        continue
      }
      pick.poster = `/images/lab/${pick.id}.webp`
      pick.clip = `/images/lab/${pick.id}.mp4`
      Object.assign(pick, dimensions(media.clip))
    }
  }

  const updated = new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date())

  const moving = stats.gifs + stats.embeds + stats.videoFiles
  const stillPct = Math.round((stats.stills / stats.images) * 100)
  const describedPct = Math.round((stats.described / stats.read) * 100)
  const topPct = Math.round((top[1] / stats.read) * 100)
  const topSlug = top[0]

  const lab = {
    title: curation.title,
    tagline: curation.tagline,
    channel: curation.channel,
    owner: curation.owner,
    url: curation.url,
    read: stats.read,
    moving,
    updated,
  }

  const mix = [
    { type: 'Still images', count: stats.stills, note: 'screenshots of interfaces, no motion' },
    { type: 'GIFs', count: stats.gifs, note: 'the closest thing the intake has to a motion language' },
    { type: 'Links', count: stats.links, note: `${stats.x} to X/Twitter, ${stats.instagram} to Instagram` },
    { type: 'Files', count: stats.files, note: 'PDFs, video and screen recordings' },
    { type: 'Embeds', count: stats.embeds, note: 'YouTube, Vimeo, TED, CodePen' },
    { type: 'Notes', count: stats.notes, note: 'prose without an image' },
    { type: 'Channels', count: stats.channels, note: 'whole channels nested inside it' },
  ]

  const lanes = curation.lanes.map((lane) => ({ ...lane, mentions: mentions.get(lane.id) ?? 0 }))

  const findings = [
    {
      figure: `${fmt(stats.stills)} / ${fmt(stats.images)}`,
      label: 'images are stills',
      body: `The intake is a screenshot archive first. ${stillPct}% of its images do not move at all, which is why a motion channel has to be cut from it rather than search it.`,
    },
    {
      figure: `${describedPct}%`,
      label: 'of posts carry any note',
      body: `${fmt(stats.described)} of ${fmt(stats.read)} blocks say anything in their description, and most of those are just the source URL. Titles are largely machine-made, so the channel cannot be searched by intent.`,
    },
    {
      figure: `${topPct}%`,
      label: 'of the posts are one person’s',
      body: `${fmt(top[1])} blocks were added by @${topSlug}; ${fmt(contributors)} people have contributed in total. This is one person’s eye, kept in public — a lab needs a second reader or it will calcify.`,
    },
    {
      figure: `${fmt(mentions.get('transition') ?? 0)}`,
      label: 'posts mention “transition”',
      body: `The motion vocabulary is barely present in the text: ${fmt(mentions.get('easing') ?? 0)} posts mention easing, ${fmt(mentions.get('scroll') ?? 0)} scroll, ${fmt(mentions.get('transition') ?? 0)} transitions. Labelling is the work, not a filter on existing labels.`,
    },
  ]

  writeFileSync(labPath, render(curation, lab, mix, lanes, findings, picks, workshops))

  const clipped = picks.filter((pick) => pick.clip).length
  console.error(
    `\nWrote src/lab.ts: ${fmt(stats.read)} blocks read, ${fmt(moving)} carry motion, ${picks.length} kept, ${clipped} clipped, ${picks.length} workshops.`,
  )
  if (dataOnly) console.error('Media was left as it is; run without --data to cut new clips.')
  console.log(`Done: ${picks.length} picks across ${lanes.length} lanes.`)
}

main().catch((error) => fail(error.message))
