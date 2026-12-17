import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildJsonLdSchemas,
  buildPageSeoConfig,
  normalizeSiteOrigin,
  resolveSeoRouteKey,
} from './seoLogic';

test('normalizeSiteOrigin handles missing or malformed origins safely', () => {
  assert.equal(normalizeSiteOrigin('https://college-info.vercel.app/'), 'https://college-info.vercel.app');
  assert.equal(normalizeSiteOrigin(''), 'https://info-college.vercel.app');
  assert.equal(normalizeSiteOrigin('null'), 'https://info-college.vercel.app');
});

test('resolveSeoRouteKey separates public pages from private authenticated or preview spaces', () => {
  assert.equal(
    resolveSeoRouteKey({
      activeTab: 'accueil',
      hasActiveStudent: false,
      hasActiveParent: false,
      isProfMode: false,
      isAutostartPreview: false,
    }),
    'landing'
  );

  assert.equal(
    resolveSeoRouteKey({
      activeTab: 'formation-python',
      hasActiveStudent: false,
      hasActiveParent: false,
      isProfMode: false,
      isAutostartPreview: false,
    }),
    'formation-python'
  );

  assert.equal(
    resolveSeoRouteKey({
      activeTab: 'formation-word',
      hasActiveStudent: true,
      hasActiveParent: false,
      isProfMode: false,
      isAutostartPreview: false,
    }),
    'formation-word'
  );

  assert.equal(
    resolveSeoRouteKey({
      activeTab: 'contact',
      hasActiveStudent: false,
      hasActiveParent: false,
      isProfMode: false,
      isAutostartPreview: false,
    }),
    'contact'
  );

  assert.equal(
    resolveSeoRouteKey({
      activeTab: 'contact',
      hasActiveStudent: true,
      hasActiveParent: false,
      isProfMode: false,
      isAutostartPreview: false,
    }),
    'contact'
  );

  assert.equal(
    resolveSeoRouteKey({
      activeTab: 'lecons',
      hasActiveStudent: true,
      hasActiveParent: false,
      isProfMode: false,
      isAutostartPreview: false,
    }),
    'private-student'
  );

  assert.equal(
    resolveSeoRouteKey({
      activeTab: 'accueil',
      hasActiveStudent: false,
      hasActiveParent: true,
      isProfMode: false,
      isAutostartPreview: false,
    }),
    'private-parent'
  );

  assert.equal(
    resolveSeoRouteKey({
      activeTab: 'prof',
      hasActiveStudent: false,
      hasActiveParent: false,
      isProfMode: true,
      isAutostartPreview: false,
    }),
    'private-prof'
  );

  assert.equal(
    resolveSeoRouteKey({
      activeTab: 'accueil',
      hasActiveStudent: false,
      hasActiveParent: false,
      isProfMode: false,
      isAutostartPreview: true,
    }),
    'private-preview'
  );
});

test('buildPageSeoConfig emits unique indexable metadata for public routes and noindex for private routes', () => {
  const publicRoutes = [
    'landing',
    'contact',
    'formation-word',
    'formation-excel',
    'formation-web',
    'formation-python',
  ] as const;

  const titles = new Set<string>();
  const canonicals = new Set<string>();

  for (const route of publicRoutes) {
    const cfg = buildPageSeoConfig(route, 'fr', 'https://example-college.vercel.app');
    assert.equal(cfg.robots, 'index, follow');
    assert.ok(cfg.title.length >= 35 && cfg.title.length <= 65, `Unexpected title len: ${cfg.title}`);
    assert.ok(
      cfg.description.length >= 115 && cfg.description.length <= 165,
      `Unexpected description len for ${route}: ${cfg.description.length}`
    );
    assert.ok(cfg.canonicalUrl.startsWith('https://example-college.vercel.app/'));
    assert.ok(!titles.has(cfg.title), `Duplicate title for ${route}`);
    assert.ok(!canonicals.has(cfg.canonicalUrl), `Duplicate canonical for ${route}`);
    titles.add(cfg.title);
    canonicals.add(cfg.canonicalUrl);
  }

  for (const privateRoute of ['private-student', 'private-parent', 'private-prof', 'private-preview'] as const) {
    const cfg = buildPageSeoConfig(privateRoute, 'fr', 'https://example-college.vercel.app');
    assert.equal(cfg.robots, 'noindex, nofollow');
  }
});

test('buildJsonLdSchemas produces EducationalOrganization, WebSite, and Course + BreadcrumbList on formation routes', () => {
  const landingGraph = buildJsonLdSchemas('landing', 'fr', 'https://example-college.vercel.app');
  assert.equal(landingGraph.length, 2);
  assert.equal(landingGraph[0]['@type'], 'EducationalOrganization');
  assert.equal(landingGraph[1]['@type'], 'WebSite');
  assert.equal('telephone' in landingGraph[0], false);
  assert.equal('address' in landingGraph[0], false);

  const pythonGraph = buildJsonLdSchemas('formation-python', 'fr', 'https://example-college.vercel.app');
  assert.equal(pythonGraph.length, 4);
  const types = pythonGraph.map((item) => item['@type']);
  assert.deepEqual(types, ['EducationalOrganization', 'WebSite', 'BreadcrumbList', 'Course']);
  assert.equal(pythonGraph[3].isAccessibleForFree, true);

  const contactGraph = buildJsonLdSchemas('contact', 'fr', 'https://example-college.vercel.app');
  assert.equal(contactGraph.length, 4);
  assert.deepEqual(
    contactGraph.map((item) => item['@type']),
    ['EducationalOrganization', 'WebSite', 'BreadcrumbList', 'ContactPage']
  );
});
