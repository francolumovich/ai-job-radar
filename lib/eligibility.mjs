// Remote eligibility from the structured fields of each source (raw_payload), without the model.
// ADR 0001: the LLM extracts, the code decides. This goes one step further: where the source already states
// the work arrangement and the countries, the model is not asked at all.
//
// eligibilityFromSource(source, raw, extra) returns either
//   { decided: true, modality, remote_eligibility, eligible_from_argentina, office_countries, basis, confidence }
// or { decided: false, basis } when the structured fields are not enough (the caller falls back to the model).
// `extra` carries normalized fields some rules use: { title, description }.
import { LATAM, isoCode, parseLocations } from './locations.mjs';

const eligibleFromArgentina = (re) => (['argentina', 'latam', 'global'].includes(re) ? true : re === 'unknown' ? null : false);

// confidence 'low' marks decisions that rest on a weak signal, to be shown as "check the posting".
const decided = (modality, remote_eligibility, office_countries, basis, confidence = 'high') => ({
  decided: true, modality, remote_eligibility, eligible_from_argentina: eligibleFromArgentina(remote_eligibility),
  office_countries: modality === 'hybrid' || modality === 'onsite' ? office_countries ?? [] : null, basis, confidence,
});
const undecided = (basis) => ({ decided: false, basis });

// For a remote posting: who can be hired, given the countries and regions it names.
function remoteScope(loc, basis) {
  const { codes, latamRegion, globalRegion, otherRegion } = loc;
  if (codes.includes('AR')) {
    const onlyLatam = codes.every((c) => LATAM.has(c));
    return decided('remote', onlyLatam && codes.length > 1 ? 'latam' : 'argentina', null, basis);
  }
  if (latamRegion) return decided('remote', 'latam', null, basis);
  if (codes.length > 0 || otherRegion) return decided('remote', 'other_country', null, basis);
  if (globalRegion) return decided('remote', 'global', null, basis);
  return null;
}

const WORKPLACE = { remote: 'remote', hybrid: 'hybrid', onsite: 'onsite' };

function fromAshby(raw) {
  const wt = WORKPLACE[String(raw.workplaceType ?? '').toLowerCase()];
  const country = raw.address?.postalAddress?.addressCountry;
  const names = [raw.location, ...(raw.secondaryLocations ?? []).map((l) => l.location), country];
  const loc = parseLocations(names);
  if (wt === 'hybrid' || wt === 'onsite') return decided(wt, 'not_remote', loc.codes, `ashby workplaceType ${raw.workplaceType}`);
  if (wt === 'remote') return remoteScope(loc, 'ashby workplaceType Remote + locations') ?? undecided('ashby remote without a known location');
  return undecided('ashby without workplaceType');
}

function fromLever(raw) {
  const wt = WORKPLACE[String(raw.workplaceType ?? '').toLowerCase()];
  const iso = isoCode(raw.country);
  const loc = parseLocations([raw.categories?.location, ...(raw.categories?.allLocations ?? [])]);
  const codes = [...new Set([...(iso ? [iso] : []), ...loc.codes])];
  if (wt === 'hybrid' || wt === 'onsite') return decided(wt, 'not_remote', codes, `lever workplaceType ${raw.workplaceType}`);
  if (wt === 'remote') return remoteScope({ ...loc, codes }, 'lever workplaceType remote + country') ?? undecided('lever remote without a country');
  return undecided('lever without workplaceType');
}

function fromGetOnBoard(raw, extra) {
  const a = raw.attributes ?? {};
  const listed = (a.countries ?? []).filter((c) => String(c).toLowerCase() !== 'remote');
  const loc = parseLocations(listed);
  switch (a.remote_modality) {
    case 'hybrid': return decided('hybrid', 'not_remote', loc.codes, 'getonboard remote_modality hybrid');
    case 'no_remote': return decided('onsite', 'not_remote', loc.codes, 'getonboard remote_modality no_remote');
    case 'fully_remote':
      // Get on Board's "fully remote" means candidates from anywhere; many LATAM consultancies still say LATAM in the title.
      return /\b(latam|latinoam[ée]rica)\b/i.test(extra.title ?? '')
        ? decided('remote', 'latam', null, 'getonboard fully_remote + LATAM in title')
        : decided('remote', 'global', null, 'getonboard fully_remote');
    case 'remote_local':
      // Remote, but limited to some country. Without the country in the record the text has to say which.
      return (listed.length ? remoteScope(loc, 'getonboard remote_local + countries') : null) ?? undecided('getonboard remote_local without countries');
    default: return undecided('getonboard without remote_modality');
  }
}

function fromGreenhouse(raw) {
  // Greenhouse has no work-arrangement field: only a free-form location name.
  const name = raw.location?.name ?? '';
  const loc = parseLocations(name.split(/;/));
  const remote = /\bremote\b/i.test(name);
  if (remote) return remoteScope(loc, 'greenhouse location with Remote') ?? undecided('greenhouse remote without a known location');
  // A region with no country ("Latin America") cannot be an office, so the posting is remote.
  if (loc.latamRegion && loc.codes.length === 0) return decided('remote', 'latam', null, 'greenhouse location is a region');
  // Without "Remote" the arrangement is unknown. A location outside Argentina rules the posting out either way.
  if (loc.codes.length && !loc.codes.includes('AR')) {
    return { ...decided('unknown', 'other_country', null, 'greenhouse location outside Argentina, arrangement unknown'), office_countries: null };
  }
  return undecided('greenhouse location without arrangement');
}

function fromWeWorkRemotely(raw, extra) {
  const region = String(raw.region ?? '');
  // The first description line WWR generates says where the company hires, and often narrows "Anywhere in the World".
  const hq = (String(extra.description ?? '').match(/^Headquarters:([^\n]*)/) || [])[1]?.trim() ?? '';
  if (/\bhybrid\b/i.test(hq) && !/\bremote\b/i.test(hq)) {
    return decided('hybrid', 'not_remote', parseLocations([hq]).codes, 'wwr headquarters line says hybrid');
  }
  if (region && !/anywhere in the world/i.test(region)) {
    return remoteScope(parseLocations([region.replace(/\bonly\b/i, '')]), `wwr region ${region}`) ?? undecided(`wwr region ${region} not recognized`);
  }
  const narrowed = parseLocations([raw.country, hq]);
  if (narrowed.codes.length || narrowed.latamRegion || narrowed.otherRegion) {
    return remoteScope(narrowed, 'wwr Anywhere narrowed by country or headquarters line');
  }
  // Outside the eval set some of these still name a country in the title ("Sales Director - USA & Europe").
  return decided('remote', 'global', null, 'wwr region Anywhere in the World', 'low');
}

export function eligibilityFromSource(source, raw, extra = {}) {
  if (!raw) return undecided('no raw_payload');
  const family = String(source).split(':')[0];
  if (family === 'ashby') return fromAshby(raw);
  if (family === 'lever') return fromLever(raw);
  if (family === 'getonboard') return fromGetOnBoard(raw, extra);
  if (family === 'greenhouse') return fromGreenhouse(raw);
  if (family === 'weworkremotely') return fromWeWorkRemotely(raw, extra);
  return undecided(`no rules for ${family}`);
}
