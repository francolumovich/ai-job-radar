// Unit tests for the eligibility rules. Synthetic records shaped like each source's API, not real postings.
// Run: node --test lib/
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eligibilityFromSource } from './eligibility.mjs';
import { parseLocation } from './locations.mjs';

const pick = (r) => (r.decided ? { modality: r.modality, re: r.remote_eligibility, ar: r.eligible_from_argentina } : 'undecided');

test('locations: countries, US states after a comma, regions', () => {
  assert.deepEqual(parseLocation('Remote, Canada; Remote, United States').codes.sort(), ['CA', 'US']);
  assert.deepEqual(parseLocation('San Francisco, CA or Remote, US').codes, ['US']);
  assert.deepEqual(parseLocation('Denver, CO').codes, ['US']);
  assert.deepEqual(parseLocation('Türkiye, Remote').codes, ['TR']);
  assert.deepEqual(parseLocation('🇨🇦 Canada, 🇵🇱 Poland').codes.sort(), ['CA', 'PL']);
  assert.deepEqual(parseLocation('Argentina').codes, ['AR']);
  assert.equal(parseLocation('Latin America').latamRegion, true);
  assert.equal(parseLocation('EMEA').otherRegion, true);
  assert.deepEqual(parseLocation('Elvoro').codes, []);
});

test('ashby: remote list with Argentina among other regions is argentina', () => {
  const raw = { workplaceType: 'Remote', location: 'Poland', secondaryLocations: [{ location: 'Brazil' }, { location: 'Argentina' }], address: { postalAddress: { addressCountry: 'Poland' } } };
  assert.deepEqual(pick(eligibilityFromSource('ashby:x', raw)), { modality: 'remote', re: 'argentina', ar: true });
});

test('ashby: remote list of Latin American countries only is latam', () => {
  const raw = { workplaceType: 'Remote', location: 'Mexico', secondaryLocations: [{ location: 'Colombia [Remote]' }, { location: 'Argentina' }] };
  assert.deepEqual(pick(eligibilityFromSource('ashby:x', raw)), { modality: 'remote', re: 'latam', ar: true });
});

test('ashby: remote in US cities is other_country; hybrid is not_remote with the office country', () => {
  const us = { workplaceType: 'Remote', location: 'Denver', secondaryLocations: [{ location: 'Austin' }], address: { postalAddress: { addressCountry: 'United States' } } };
  assert.deepEqual(pick(eligibilityFromSource('ashby:x', us)), { modality: 'remote', re: 'other_country', ar: false });
  const hybrid = eligibilityFromSource('ashby:x', { workplaceType: 'Hybrid', location: 'Argentina', address: { postalAddress: { addressCountry: 'Argentina' } } });
  assert.equal(hybrid.remote_eligibility, 'not_remote');
  assert.deepEqual(hybrid.office_countries, ['AR']);
});

test('lever: ISO country decides; state-like codes are not misread', () => {
  assert.deepEqual(pick(eligibilityFromSource('lever:x', { workplaceType: 'remote', country: 'AR', categories: { location: 'Buenos Aires' } })), { modality: 'remote', re: 'argentina', ar: true });
  assert.deepEqual(pick(eligibilityFromSource('lever:x', { workplaceType: 'remote', country: 'BR' })), { modality: 'remote', re: 'other_country', ar: false });
  assert.deepEqual(eligibilityFromSource('lever:x', { workplaceType: 'hybrid', country: 'DE', categories: { location: 'Berlin' } }).office_countries, ['DE']);
  assert.equal(eligibilityFromSource('lever:x', { workplaceType: '' }).decided, false);
});

test('getonboard: modality values, LATAM in the title, remote_local without countries', () => {
  const gob = (remote_modality, countries) => ({ attributes: { remote_modality, countries } });
  assert.deepEqual(pick(eligibilityFromSource('getonboard', gob('hybrid', ['Chile']))), { modality: 'hybrid', re: 'not_remote', ar: false });
  assert.deepEqual(pick(eligibilityFromSource('getonboard', gob('no_remote', ['Chile']))), { modality: 'onsite', re: 'not_remote', ar: false });
  assert.deepEqual(pick(eligibilityFromSource('getonboard', gob('fully_remote', ['Remote']), { title: 'Backend Developer' })), { modality: 'remote', re: 'global', ar: true });
  assert.deepEqual(pick(eligibilityFromSource('getonboard', gob('fully_remote', ['Remote']), { title: 'Backend Go LATAM' })), { modality: 'remote', re: 'latam', ar: true });
  assert.deepEqual(pick(eligibilityFromSource('getonboard', gob('remote_local', ['Chile']))), { modality: 'remote', re: 'other_country', ar: false });
  assert.equal(eligibilityFromSource('getonboard', gob('remote_local', ['Remote'])).decided, false);
  const tenants = (...ids) => ({ attributes: { remote_modality: 'remote_local', countries: ['Remote'], location_tenants: { data: ids.map((id) => ({ id, type: 'location_tenant' })) } } });
  assert.deepEqual(pick(eligibilityFromSource('getonboard', tenants(1))), { modality: 'remote', re: 'other_country', ar: false });
  assert.deepEqual(pick(eligibilityFromSource('getonboard', tenants(6, 21))), { modality: 'remote', re: 'other_country', ar: false });
  assert.deepEqual(pick(eligibilityFromSource('getonboard', tenants(2))), { modality: 'remote', re: 'argentina', ar: true });
  assert.deepEqual(pick(eligibilityFromSource('getonboard', tenants(2, 20))), { modality: 'remote', re: 'latam', ar: true });
  assert.deepEqual(pick(eligibilityFromSource('getonboard', tenants(7, 24))), { modality: 'remote', re: 'other_country', ar: false });
  assert.equal(eligibilityFromSource('getonboard', tenants(1, 999)).decided, false);
  const regions = (modality, tenantIds, regionIds) => ({ attributes: { remote_modality: modality, countries: ['Remote'],
    location_tenants: { data: tenantIds.map((id) => ({ id })) }, location_regions: { data: regionIds.map((id) => ({ id })) } } });
  assert.deepEqual(pick(eligibilityFromSource('getonboard', regions('remote_local', [7], [9, 6]))), { modality: 'remote', re: 'latam', ar: true });
  assert.deepEqual(pick(eligibilityFromSource('getonboard', regions('remote_local', [], [9]))), { modality: 'remote', re: 'other_country', ar: false });
  assert.deepEqual(pick(eligibilityFromSource('getonboard', regions('fully_remote', [], [6]))), { modality: 'remote', re: 'latam', ar: true });
});

test('greenhouse: remote locations, regions, and locations without arrangement', () => {
  assert.deepEqual(pick(eligibilityFromSource('greenhouse:x', { location: { name: 'Remote, Australia' } })), { modality: 'remote', re: 'other_country', ar: false });
  assert.deepEqual(pick(eligibilityFromSource('greenhouse:x', { location: { name: 'Latin America' } })), { modality: 'remote', re: 'latam', ar: true });
  assert.deepEqual(pick(eligibilityFromSource('greenhouse:x', { location: { name: 'Chile' } })), { modality: 'unknown', re: 'other_country', ar: false });
  assert.equal(eligibilityFromSource('greenhouse:x', { location: { name: 'Buenos Aires, Argentina' } }).decided, false);
});

test('a title that names the arrangement settles an unknown city', () => {
  const r = eligibilityFromSource('greenhouse:x', { location: { name: 'Barcelona' } }, { title: 'React Software Engineer - Barcelona - (Hybrid)' });
  assert.deepEqual(pick(r), { modality: 'hybrid', re: 'not_remote', ar: false });
  assert.equal(eligibilityFromSource('greenhouse:x', { location: { name: 'Barcelona' } }, { title: 'React Software Engineer' }).decided, false);
  // Source fields win over the title.
  assert.equal(eligibilityFromSource('lever:x', { workplaceType: 'remote', country: 'AR' }, { title: 'Engineer (Hybrid)' }).modality, 'remote');
});

test('weworkremotely: region, and Anywhere narrowed by the headquarters line', () => {
  const wwr = (region, hq, country = '') => eligibilityFromSource('weworkremotely', { region, country }, { description: `Headquarters: ${hq}\nAbout us` });
  assert.deepEqual(pick(wwr('USA Only', 'United States')), { modality: 'remote', re: 'other_country', ar: false });
  assert.deepEqual(pick(wwr('Latin America Only', 'Remote')), { modality: 'remote', re: 'latam', ar: true });
  assert.deepEqual(pick(wwr('Anywhere in the World', 'Remote')), { modality: 'remote', re: 'global', ar: true });
  assert.equal(wwr('Anywhere in the World', 'Remote').confidence, 'low');
  assert.equal(wwr('USA Only', 'United States').confidence, 'high');
  assert.deepEqual(pick(wwr('Anywhere in the World', 'Remote - Mexico')), { modality: 'remote', re: 'other_country', ar: false });
  assert.deepEqual(pick(wwr('Anywhere in the World', 'US CA - Remote')), { modality: 'remote', re: 'other_country', ar: false });
  assert.deepEqual(pick(wwr('Anywhere in the World', 'Remote', '🇨🇦 Canada')), { modality: 'remote', re: 'other_country', ar: false });
  assert.deepEqual(pick(wwr('Anywhere in the World', 'Prague - Hybrid')), { modality: 'hybrid', re: 'not_remote', ar: false });
});
