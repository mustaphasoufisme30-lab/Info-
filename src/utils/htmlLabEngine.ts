export type HtmlValidationRule =
  | {
      id: string;
      kind: 'doctype';
      label: string;
      hint: string;
    }
  | {
      id: string;
      kind: 'tagCount';
      tag: string;
      min: number;
      max?: number;
      label: string;
      hint: string;
    }
  | {
      id: string;
      kind: 'tagText';
      tag: string;
      minLength?: number;
      pattern?: RegExp;
      label: string;
      hint: string;
    }
  | {
      id: string;
      kind: 'attrPresent';
      tag: string;
      attr: string;
      valuePattern?: RegExp;
      minCount?: number;
      label: string;
      hint: string;
    }
  | {
      id: string;
      kind: 'pairedHierarchy';
      parent: string;
      child: string;
      minChildren: number;
      label: string;
      hint: string;
    }
  | {
      id: string;
      kind: 'anchorLinks';
      minMatches: number;
      label: string;
      hint: string;
    };

export interface HtmlCheckResult {
  id: string;
  label: string;
  ok: boolean;
  hint: string;
}

export interface HtmlEvaluationResult {
  score: number;
  maxScore: number;
  passedCount: number;
  totalChecks: number;
  percent: number;
  passed: boolean;
  hasDangerousCode: boolean;
  checks: HtmlCheckResult[];
  summaryFeedback: string;
}

export interface HtmlToken {
  type: 'comment' | 'doctype' | 'tag' | 'attr' | 'string' | 'text';
  value: string;
}

const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

function stripComments(html: string): string {
  return html.replace(/<!--[\s\S]*?-->/g, '');
}

function getOpeningTags(cleanHtml: string, tagName: string): { rawTag: string; attrs: string }[] {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`<${escaped}(?=\\s|>|\\/)([^>]*)>`, 'gi');
  const matches: { rawTag: string; attrs: string }[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(cleanHtml)) !== null) {
    matches.push({ rawTag: match[0], attrs: match[1] ?? '' });
  }
  return matches;
}

function getTagInnerBlocks(cleanHtml: string, tagName: string): string[] {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'gi');
  const blocks: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(cleanHtml)) !== null) {
    blocks.push(match[1] ?? '');
  }
  return blocks;
}

function extractAttrValue(attrsStr: string, attrName: string): string | null {
  const escaped = attrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const quoted = new RegExp(`(?:^|\\s)${escaped}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i');
  const mQuoted = attrsStr.match(quoted);
  if (mQuoted) {
    return (mQuoted[1] ?? mQuoted[2] ?? '').trim();
  }
  const unquoted = new RegExp(`(?:^|\\s)${escaped}\\s*=\\s*([^\\s>]+)`, 'i');
  const mUnquoted = attrsStr.match(unquoted);
  if (mUnquoted) {
    return (mUnquoted[1] ?? '').trim();
  }
  return null;
}

function stripTagsToText(htmlFragment: string): string {
  return htmlFragment.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function detectUnsafeHtmlConstructs(rawHtml: string): boolean {
  const clean = rawHtml || '';
  return (
    /<script[\s>]/i.test(clean) ||
    /\son[a-z]+\s*=/i.test(clean) ||
    /javascript\s*:/i.test(clean)
  );
}

export function evaluateHtmlSubmission(
  rawHtml: string,
  rules: HtmlValidationRule[]
): HtmlEvaluationResult {
  const source = (rawHtml || '').trim();
  const clean = stripComments(source);
  const hasDangerousCode = detectUnsafeHtmlConstructs(clean);

  const checks: HtmlCheckResult[] = rules.map((rule) => {
    switch (rule.kind) {
      case 'doctype': {
        const ok = /<!doctype\s+html\s*>/i.test(clean);
        return { id: rule.id, label: rule.label, ok, hint: rule.hint };
      }

      case 'tagCount': {
        const found = getOpeningTags(clean, rule.tag);
        const closedCount = VOID_TAGS.has(rule.tag.toLowerCase())
          ? found.length
          : Math.min(
              found.length,
              getTagInnerBlocks(clean, rule.tag).length || found.length
            );
        const meetsMin = found.length >= rule.min && closedCount >= rule.min;
        const meetsMax = rule.max === undefined || found.length <= rule.max;
        return {
          id: rule.id,
          label: rule.label,
          ok: meetsMin && meetsMax,
          hint: rule.hint,
        };
      }

      case 'tagText': {
        const blocks = getTagInnerBlocks(clean, rule.tag);
        const minLen = rule.minLength ?? 1;
        const ok = blocks.some((block) => {
          const text = stripTagsToText(block);
          if (text.length < minLen) return false;
          if (rule.pattern) return rule.pattern.test(text);
          return true;
        });
        return { id: rule.id, label: rule.label, ok, hint: rule.hint };
      }

      case 'attrPresent': {
        const tags = getOpeningTags(clean, rule.tag);
        const minCount = rule.minCount ?? 1;
        let matches = 0;
        for (const t of tags) {
          const val = extractAttrValue(t.attrs, rule.attr);
          if (val !== null && val.length > 0) {
            if (!rule.valuePattern || rule.valuePattern.test(val)) {
              matches += 1;
            }
          }
        }
        return {
          id: rule.id,
          label: rule.label,
          ok: matches >= minCount,
          hint: rule.hint,
        };
      }

      case 'pairedHierarchy': {
        const parentBlocks = getTagInnerBlocks(clean, rule.parent);
        const ok = parentBlocks.some((block) => {
          const childTags = getOpeningTags(block, rule.child);
          if (childTags.length < rule.minChildren) return false;
          if (VOID_TAGS.has(rule.child.toLowerCase())) return true;
          const closedChildren = getTagInnerBlocks(block, rule.child);
          return closedChildren.length >= rule.minChildren;
        });
        return { id: rule.id, label: rule.label, ok, hint: rule.hint };
      }

      case 'anchorLinks': {
        const links = getOpeningTags(clean, 'a');
        const allOpening = clean.match(/<[a-z0-9]+\s[^>]*id\s*=\s*(?:"[^"]+"|'[^']+')[^>]*>/gi) ?? [];
        const ids = new Set<string>();
        for (const tag of allOpening) {
          const idVal = extractAttrValue(tag, 'id');
          if (idVal) ids.add(idVal.toLowerCase());
        }
        let matched = 0;
        for (const link of links) {
          const href = extractAttrValue(link.attrs, 'href');
          if (href && href.startsWith('#') && href.length > 1) {
            const targetId = href.slice(1).toLowerCase();
            if (ids.has(targetId)) {
              matched += 1;
            }
          }
        }
        return {
          id: rule.id,
          label: rule.label,
          ok: matched >= rule.minMatches,
          hint: rule.hint,
        };
      }
    }
  });

  if (hasDangerousCode) {
    checks.push({
      id: 'safe-html-only',
      label: 'Code HTML sécurisé (sans balise <script> ni attribut on*)',
      ok: false,
      hint: 'Retire les scripts JavaScript (<script> ou onclick=...) : cet exercice évalue uniquement le code HTML/CSS.',
    });
  }

  const totalChecks = checks.length;
  const passedCount = checks.filter((c) => c.ok).length;
  const maxScore = 20;
  const score =
    totalChecks > 0 ? Math.round((passedCount / totalChecks) * maxScore) : 0;
  const percent =
    totalChecks > 0 ? Math.round((passedCount / totalChecks) * 100) : 0;
  const passed = totalChecks > 0 && passedCount === totalChecks && !hasDangerousCode;

  let summaryFeedback = '';
  if (source.length === 0) {
    summaryFeedback =
      'L’éditeur est vide : écris ton code HTML dans la zone gauche puis clique sur « Exécuter » et « Vérifier ma réponse ».';
  } else if (passed) {
    summaryFeedback =
      'Bravo ! Tous les critères HTML demandés sont validés avec succès (20 / 20).';
  } else if (passedCount >= Math.ceil(totalChecks / 2)) {
    summaryFeedback = `Bon début (${score} / 20) ! Vérifie les éléments encore en orange ci-dessous pour obtenir 20 / 20.`;
  } else {
    summaryFeedback = `Continue ton essai (${score} / 20) : lis les indices ci-dessous et corrige chaque balise manquante.`;
  }

  return {
    score,
    maxScore,
    passedCount,
    totalChecks,
    percent,
    passed,
    hasDangerousCode,
    checks,
    summaryFeedback,
  };
}

/**
 * Construit un document HTML autonome sécurisé pour <iframe sandbox="allow-forms" srcDoc={...}>.
 * Supprime toute balise script, gestionnaire d'événement on*, schéma javascript:, <base> et redirection meta.
 */
export function buildSafeSandboxedSrcdoc(rawHtml: string): string {
  let sanitized = String(rawHtml ?? '');

  // 1. Neutraliser scripts, iframes imbriqués dangereux et balises de redirection
  sanitized = sanitized
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<script\b[^>]*\/?>/gi, '')
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, '')
    .replace(/<base\b[^>]*>/gi, '')
    .replace(/<meta[^>]*http-equiv\s*=\s*["']?refresh["']?[^>]*>/gi, '');

  // 2. Retirer les gestionnaires d'événements JS inline (onclick, onload, onerror...)
  sanitized = sanitized.replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // 3. Neutraliser les URLs javascript:, vbscript: ou data:text/html
  sanitized = sanitized.replace(
    /(href|src|action|poster)\s*=\s*(["'])\s*(?:javascript|vbscript|data\s*:\s*text\/html):[^"']*\2/gi,
    '$1="#"'
  );

  // 4. Forcer target="_blank" et rel="noopener noreferrer" sur liens externes http(s)
  sanitized = sanitized.replace(
    /<a\b([^>]*href\s*=\s*["']https?:\/\/[^"']*["'][^>]*)>/gi,
    (_full, attrs: string) => {
      const cleanedAttrs = attrs
        .replace(/\starget\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
        .replace(/\srel\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
      return `<a${cleanedAttrs} target="_blank" rel="noopener noreferrer">`;
    }
  );

  const cspMeta =
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src https: http: data: blob:; media-src https: http: data:; style-src \'unsafe-inline\'; font-src https: data:; frame-src https:; form-action \'none\';">';
  const basePreviewStyle =
    '<style>body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;line-height:1.55;color:#0f172a;padding:18px;margin:0;background:#ffffff;}img{max-width:100%;height:auto;}table{border-collapse:collapse;}th,td{border:1px solid #cbd5e1;padding:6px 10px;}th{background:#f1f5f9;text-align:left;}form{max-width:460px;}input,select,textarea,button{font:inherit;}</style>';

  const hasHtmlShell = /<html[\s>]/i.test(sanitized);
  if (!hasHtmlShell) {
    return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
${cspMeta}
${basePreviewStyle}
</head>
<body>
${sanitized}
</body>
</html>`;
  }

  if (/<head[\s>]/i.test(sanitized)) {
    return sanitized.replace(/<head([^>]*)>/i, `<head$1>\n${cspMeta}\n${basePreviewStyle}`);
  }

  return sanitized.replace(/<html([^>]*)>/i, `<html$1>\n<head><meta charset="UTF-8">${cspMeta}${basePreviewStyle}</head>`);
}

export function formatHtmlIndentation(rawHtml: string): string {
  const trimmed = (rawHtml || '').replace(/\r\n/g, '\n').trim();
  if (!trimmed) return '';

  const blockTagsPattern =
    '(?:!doctype|html|head|body|header|nav|main|section|article|aside|footer|ul|ol|li|table|tr|th|td|form|select|option|div|h[1-6]|p|meta|title|br|hr)';

  // Tokeniser les balises structurelles en préservant les balises inline dans <p>/<li>
  const normalized = trimmed
    .replace(new RegExp(`(>)\\s*(<\\/?${blockTagsPattern}\\b)`, 'gi'), '$1\n$2')
    .replace(new RegExp(`(<\\/${blockTagsPattern}>)\\s*(?=<)`, 'gi'), '$1\n');

  const lines = normalized
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  let indent = 0;
  const formatted: string[] = [];

  for (const line of lines) {
    const isClosingOnly = /^<\/[a-z0-9-]+\s*>$/i.test(line);
    if (isClosingOnly) {
      indent = Math.max(0, indent - 1);
    }

    formatted.push(`${'  '.repeat(indent)}${line}`);

    const openMatch = line.match(/^<([a-z0-9-]+)(?:\s[^>]*)?>$/i);
    if (openMatch) {
      const tagName = openMatch[1].toLowerCase();
      const hasSameLineClose = new RegExp(`<\\/${tagName}\\s*>$`, 'i').test(line);
      const isSelfClosing = /\/>$/.test(line) || VOID_TAGS.has(tagName);
      if (!hasSameLineClose && !isSelfClosing) {
        indent += 1;
      }
    }
  }

  return formatted.join('\n');
}

export function tokenizeHtmlLine(line: string): HtmlToken[] {
  if (!line) return [{ type: 'text', value: '' }];
  const tokens: HtmlToken[] = [];
  let cursor = 0;

  while (cursor < line.length) {
    if (line.startsWith('<!--', cursor)) {
      const end = line.indexOf('-->', cursor + 4);
      const sliceEnd = end === -1 ? line.length : end + 3;
      tokens.push({ type: 'comment', value: line.slice(cursor, sliceEnd) });
      cursor = sliceEnd;
      continue;
    }

    if (line[cursor] === '<') {
      const closeIdx = line.indexOf('>', cursor + 1);
      if (closeIdx === -1) {
        tokens.push({ type: 'tag', value: line.slice(cursor) });
        break;
      }
      const rawTag = line.slice(cursor, closeIdx + 1);
      if (/^<!doctype/i.test(rawTag)) {
        tokens.push({ type: 'doctype', value: rawTag });
      } else {
        // Colorer nom de balise + attributs + valeurs "..."
        const tagPartsRegex = /(<\/?[a-zA-Z0-9-]+|\s+[a-zA-Z0-9:-]+(?==)|\s*="[^"]*"|\s*='[^']*'|>|\/>|=)/g;
        let lastInner = 0;
        let m: RegExpExecArray | null;
        while ((m = tagPartsRegex.exec(rawTag)) !== null) {
          if (m.index > lastInner) {
            tokens.push({ type: 'text', value: rawTag.slice(lastInner, m.index) });
          }
          const part = m[0];
          if (part.startsWith('<') || part === '>' || part === '/>') {
            tokens.push({ type: 'tag', value: part });
          } else if (part.includes('"') || part.includes("'")) {
            tokens.push({ type: 'string', value: part });
          } else if (part === '=') {
            tokens.push({ type: 'text', value: part });
          } else {
            tokens.push({ type: 'attr', value: part });
          }
          lastInner = m.index + part.length;
        }
        if (lastInner < rawTag.length) {
          tokens.push({ type: 'tag', value: rawTag.slice(lastInner) });
        }
      }
      cursor = closeIdx + 1;
      continue;
    }

    const nextLt = line.indexOf('<', cursor);
    const sliceEnd = nextLt === -1 ? line.length : nextLt;
    tokens.push({ type: 'text', value: line.slice(cursor, sliceEnd) });
    cursor = sliceEnd;
  }

  return tokens;
}
