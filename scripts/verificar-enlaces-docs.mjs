import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

// Only versioned Markdown is checked; generated output and dependencies are excluded.
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' })
  .split('\0').filter(Boolean);
const files = tracked.filter((file) => /\.md$/i.test(file));
const paths = new Set(tracked);
for (const file of tracked) {
  let parent = path.posix.dirname(file);
  while (parent !== '.') {
    paths.add(parent);
    parent = path.posix.dirname(parent);
  }
}
paths.add('.');
const failures = [];
let checked = 0;
let external = 0;

function withoutFences(text) {
  let fence;
  return text.split('\n').map((line) => {
    const marker = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (marker && !fence) { fence = marker[1]; return ''; }
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length) fence = undefined;
      return '';
    }
    return line;
  }).join('\n').replace(/<!--[^]*?-->/g, '');
}

function destinations(text) {
  const found = [];
  // Inline links and images: scan balanced parentheses, including App Router groups.
  const starts = /!?\[[^\]\n]*\]\(/g;
  for (const match of text.matchAll(starts)) {
    let i = match.index + match[0].length;
    while (/\s/.test(text[i] ?? '') && i < text.length) i++;
    if (text[i] === '<') {
      const end = text.indexOf('>', i + 1);
      if (end >= 0) found.push({ value: text.slice(i + 1, end), index: match.index });
      continue;
    }
    const start = i;
    let depth = 0;
    for (; i < text.length; i++) {
      if (text[i] === '\\') { i++; continue; }
      if (text[i] === '(') depth++;
      else if (text[i] === ')') { if (depth === 0) break; depth--; }
      else if (/\s/.test(text[i]) && depth === 0) break;
    }
    found.push({ value: text.slice(start, i), index: match.index });
  }
  const definitions = new Map();
  for (const match of text.matchAll(/^\s{0,3}\[([^\]]+)\]:\s*(?:<([^>]+)>|(\S+))/gm)) {
    definitions.set(match[1].toLowerCase().replace(/\s+/g, ' '), match[2] ?? match[3]);
  }
  for (const match of text.matchAll(/!?\[([^\]\n]+)\](?:\[([^\]\n]*)\])?(?![\w\[(])/g)) {
    if (text.slice(match.index + match[0].length).startsWith(':')) continue;
    const key = (match[2] || match[1]).toLowerCase().replace(/\s+/g, ' ');
    if (definitions.has(key)) found.push({ value: definitions.get(key), index: match.index });
    else if (match[2] !== undefined) found.push({ value: `missing-reference:${key}`, index: match.index });
  }
  for (const match of text.matchAll(/<(?:img|source|a)\b[^>]*?\b(?:src|href)=["']([^"']+)["'][^>]*>/gi)) {
    found.push({ value: match[1], index: match.index });
  }
  return found;
}

function anchors(file) {
  const source = readFileSync(path.join(root, file), 'utf8');
  const ids = new Set([...source.matchAll(/\b(?:id|name)=["']([^"']+)["']/g)].map((m) => m[1]));
  const counts = new Map();
  for (const match of withoutFences(source).matchAll(/^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/gm)) {
    const slug = match[1].replace(/<[^>]*>/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .toLowerCase().replace(/[^\p{L}\p{N}_\-\s]/gu, '').replace(/\s/g, '-');
    const count = counts.get(slug) ?? 0;
    ids.add(count ? `${slug}-${count}` : slug);
    counts.set(slug, count + 1);
  }
  return ids;
}

for (const file of files) {
  const text = withoutFences(readFileSync(path.join(root, file), 'utf8'));
  for (const { value, index } of destinations(text)) {
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value) && !value.startsWith('missing-reference:')) { external++; continue; }
    checked++;
    const line = text.slice(0, index).split('\n').length;
    try {
      if (value.startsWith('missing-reference:')) throw new Error('undefined reference');
      const [pathname, fragment] = value.replace(/\\([() ])/g, '$1').split('#');
      const local = decodeURIComponent(pathname.split('?')[0]);
      const target = local ? path.posix.normalize(local.startsWith('/') ? local.slice(1) : path.posix.join(path.posix.dirname(file), local)) : file;
      if (!paths.has(target.replace(/\/$/, ''))) throw new Error('missing path or case mismatch');
      if (fragment && /\.(?:md|html)$/i.test(target) && !anchors(target).has(decodeURIComponent(fragment))) throw new Error('missing anchor');
    } catch (error) {
      failures.push(`${file}:${line}: ${value} (${error.message})`);
    }
  }
}
console.log(`Markdown files: ${files.length}`);
console.log(`Local links and images checked: ${checked}`);
console.log(`External URLs skipped (no network): ${external}`);
for (const failure of failures) console.error(failure);
console.log(`Broken links: ${failures.length}`);
process.exitCode = failures.length ? 1 : 0;
