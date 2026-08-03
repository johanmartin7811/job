/**
 * Jobbtrackr — Automatisk länk-hämtning från jobbsajter
 * 
 * Hämtar metadata från en jobbannons-URL och extraherar:
 * - titel (job title)
 * - företag (company name)
 * - stad (city/location)
 * 
 * Metod:
 * 1. Försök hämta via Vite-proxyn (för att undvika CORS)
 * 2. Parsa Open Graph-taggar från HTML
 * 3. Fallback: regex-parser för kända svenska jobbsajter
 */

const KNOWN_SITES = {
  'arbetsformedlingen.se': { name: 'Arbetsförmedlingen', parser: 'af' },
  'linkedin.com': { name: 'LinkedIn', parser: 'linkedin' },
  'manpower.se': { name: 'Manpower', parser: 'manpower' },
  'randstad.se': { name: 'Randstad', parser: 'randstad' },
  'adecco.se': { name: 'Adecco', parser: 'adecco' },
  'monster.se': { name: 'Monster', parser: 'monster' },
  'indeed.com': { name: 'Indeed', parser: 'indeed' },
  'stepstone.se': { name: 'Stepstone', parser: 'stepstone' },
  'academicwork.se': { name: 'Academic Work', parser: 'academicwork' },
  'studentconsulting.se': { name: 'StudentConsulting', parser: 'studentconsulting' },
};

/**
 * Huvudfunktion: hämta jobbdata från en URL
 * @param {string} url - Jobbannonsens URL
 * @returns {Promise<{title: string, company: string, city: string, source: string}>}
 */
export async function fetchJobData(url) {
  if (!url || typeof url !== 'string') {
    throw new Error('Ange en giltig URL');
  }

  // Validera URL
  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error('Ogiltig URL-format. Kontrollera länken och försök igen.');
  }

  if (!parsedUrl.protocol.startsWith('http')) {
    throw new Error('URL måste börja med http:// eller https://');
  }

  const siteKey = Object.keys(KNOWN_SITES).find(site => parsedUrl.hostname.includes(site));
  const siteInfo = siteKey ? KNOWN_SITES[siteKey] : null;

  try {
    // Försök hämta HTML via proxy
    const html = await fetchHTML(url);
    
    // Försök först med Open Graph-taggar
    const ogData = parseOGTags(html);
    if (ogData.title && ogData.title.length > 5) {
      const fallback = parseFallback(html, url, siteInfo?.parser);
      return {
        title: ogData.title,
        company: ogData.description ? extractCompanyFromDescription(ogData.description, fallback.company) : fallback.company,
        city: ogData.description ? extractCityFromDescription(ogData.description, fallback.city) : fallback.city,
        source: 'Open Graph',
      };
    }

    // Fallback: använd parsers
    const result = parseFallback(html, url, siteInfo?.parser);
    return {
      title: result.title || 'Okänd titel',
      company: result.company || 'Okänt företag',
      city: result.city || 'Okänd stad',
      source: siteInfo ? `${siteInfo.name}-parser` : 'generisk parser',
    };
  } catch (error) {
    if (error.message.includes('CORS') || error.message.includes('fetch')) {
      throw new Error('Kunde inte nå sidan. Detta kan bero på CORS-begränsningar. Försök att fylla i manuellt.');
    }
    throw new Error(`Kunde inte hämta jobbdata: ${error.message}`);
  }
}

/**
 * Hämta HTML-innehåll från en URL via Vite-proxyn
 */
async function fetchHTML(url) {
  const proxyUrl = `/api/fetch-url?url=${encodeURIComponent(url)}`;
  const response = await fetch(proxyUrl);
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || `HTTP ${response.status}: Kunde inte hämta sidan`);
  }
  
  const data = await response.json();
  return data.html;
}

/**
 * Parsa Open Graph-taggar från HTML
 */
function parseOGTags(html) {
  const result = { title: '', description: '', image: '' };
  
  // og:title
  const ogTitleMatch = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["'][^>]*\/?>/i) 
    || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:title["'][^>]*\/?>/i);
  if (ogTitleMatch) result.title = decodeHtmlEntities(ogTitleMatch[1].trim());
  
  // Vanlig title-tagg som fallback för og:title
  if (!result.title) {
    const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i);
    if (titleMatch) result.title = decodeHtmlEntities(titleMatch[1].trim());
  }
  
  // og:description
  const ogDescMatch = html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)["'][^>]*\/?>/i)
    || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+property=["']og:description["'][^>]*\/?>/i);
  if (ogDescMatch) result.description = decodeHtmlEntities(ogDescMatch[1].trim());
  
  // Meta description som fallback
  if (!result.description) {
    const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["'][^>]*\/?>/i)
      || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["'][^>]*\/?>/i);
    if (descMatch) result.description = decodeHtmlEntities(descMatch[1].trim());
  }
  
  // og:image
  const ogImgMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']*)["'][^>]*\/?>/i);
  if (ogImgMatch) result.image = ogImgMatch[1].trim();
  
  return result;
}

/**
 * Fallback-parser: extrahera information från HTML och URL
 */
function parseFallback(html, url, siteParser) {
  let title = '';
  let company = '';
  let city = '';

  // Försök med sajtspecifik parser först
  if (siteParser) {
    const specific = parseBySite(html, siteParser);
    title = specific.title || '';
    company = specific.company || '';
    city = specific.city || '';
  }

  // Generisk fallback: hitta H1 med jobbtitel
  if (!title) {
    // H1-taggar är ofta jobbtiteln
    const h1Match = html.match(/<h1[^>]*>([^<]*)<\/h1>/i);
    if (h1Match) {
      const h1Text = decodeHtmlEntities(h1Match[1].trim());
      // Filtera bort uppenbart icke-titlar
      if (h1Text.length > 3 && h1Text.length < 200 && !h1Text.match(/^(välkommen|kontakt|om oss|start|hem)$/i)) {
        title = h1Text;
      }
    }
  }

  // Extrahera från URL om inget annat fungerar
  if (!title) {
    const urlPath = new URL(url).pathname;
    const pathParts = urlPath.split('/').filter(Boolean);
    // Sista delen av URL:en är ofta jobbtiteln
    const lastPart = pathParts[pathParts.length - 1]
      .replace(/[-_]/g, ' ')
      .replace(/\.html?$/, '')
      .replace(/\b\w/g, c => c.toUpperCase());
    if (lastPart && lastPart.length > 3 && lastPart.length < 100) {
      title = lastPart;
    }
  }

  // JSON-LD parsing (strukturerad data)
  if (!company || !city) {
    const jsonLd = extractJsonLd(html);
    if (jsonLd) {
      if (!company && jsonLd.hiringOrganization?.name) {
        company = jsonLd.hiringOrganization.name;
      }
      if (!city && jsonLd.jobLocation?.address) {
        const addr = jsonLd.jobLocation.address;
        city = [addr.addressLocality, addr.addressRegion].filter(Boolean).join(', ');
      }
      if (!title && jsonLd.title) {
        title = jsonLd.title;
      }
    }
  }

  return { title, company, city };
}

/**
 * Sajtspecifika parsers
 */
function parseBySite(html, parser) {
  switch (parser) {
    case 'af': // Arbetsförmedlingen
      return parseAF(html);
    case 'linkedin':
      return parseLinkedIn(html);
    case 'manpower':
      return parseManpower(html);
    default:
      return {};
  }
}

/**
 * Arbetsförmedlingen-parser
 */
function parseAF(html) {
  const result = {};
  // AF använder ofta data-attributes eller specifika klasser
  const titleMatch = html.match(/<h1[^>]*class=["'][^"']*job-title[^"']*["'][^>]*>([^<]*)<\/h1>/i)
    || html.match(/<span[^>]*class=["'][^"']*job-title[^"']*["'][^>]*>([^<]*)<\/span>/i);
  if (titleMatch) result.title = decodeHtmlEntities(titleMatch[1].trim());

  const companyMatch = html.match(/<span[^>]*class=["'][^"']*employer[^"']*["'][^>]*>([^<]*)<\/span>/i)
    || html.match(/<[^>]+>arbetsgivare[^<]*<\/[^>]+>\s*<[^>]+>([^<]*)</i);
  if (companyMatch) result.company = decodeHtmlEntities(companyMatch[1].trim());

  return result;
}

/**
 * LinkedIn-parser
 */
function parseLinkedIn(html) {
  const result = {};
  // LinkedIn har ofta JSON i script-taggar
  const jsonLd = extractJsonLd(html);
  if (jsonLd) {
    if (jsonLd.title) result.title = jsonLd.title;
    if (jsonLd.hiringOrganization?.name) result.company = jsonLd.hiringOrganization.name;
    if (jsonLd.jobLocation?.address?.addressLocality) result.city = jsonLd.jobLocation.address.addressLocality;
  }
  return result;
}

/**
 * Manpower-parser
 */
function parseManpower(html) {
  const result = {};
  const titleMatch = html.match(/<h1[^>]*>([^<]*(?:tjänst|jobb|uppdrag)[^<]*)<\/h1>/i);
  if (titleMatch) result.title = decodeHtmlEntities(titleMatch[1].trim());
  const companyMatch = html.match(/Manpower/i);
  if (companyMatch) result.company = 'Manpower';
  return result;
}

/**
 * Extrahera JSON-LD strukturerad data
 */
function extractJsonLd(html) {
  const jsonLdRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = jsonLdRegex.exec(html)) !== null) {
    try {
      const data = JSON.parse(match[1].trim());
      // JobPosting-schema
      if (data['@type'] === 'JobPosting' || data['@type']?.includes('JobPosting')) {
        return data;
      }
      // Om det är en array, sök efter JobPosting
      if (Array.isArray(data)) {
        for (const item of data) {
          if (item['@type'] === 'JobPosting' || item['@type']?.includes('JobPosting')) {
            return item;
          }
        }
      }
      // @graph
      if (data['@graph']) {
        for (const item of data['@graph']) {
          if (item['@type'] === 'JobPosting' || item['@type']?.includes('JobPosting')) {
            return item;
          }
        }
      }
    } catch {
      // Ignorera JSON som inte kan parsas
    }
  }
  return null;
}

/**
 * Hjälpfunktioner
 */

function decodeHtmlEntities(text) {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&aring;/g, 'å')
    .replace(/&auml;/g, 'ä')
    .replace(/&ouml;/g, 'ö')
    .replace(/&Aring;/g, 'Å')
    .replace(/&Auml;/g, 'Ä')
    .replace(/&Ouml;/g, 'Ö')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractCompanyFromDescription(description, fallback) {
  if (fallback) return fallback;
  // Försök hitta företagsnamn i beskrivningen
  const patterns = [
    /(?:hos|på|för|till)\s+([A-ZÅÄÖ][a-zåäö]+(?:\s[A-ZÅÄÖ][a-zåäö]+)*)/,
    /(?:företag|company|arbetsgivare)[:\s]+([A-ZÅÄÖ][a-zåäö]+(?:\s[A-ZÅÄÖ][a-zåäö]+)*)/i,
  ];
  for (const pattern of patterns) {
    const match = description.match(pattern);
    if (match) return match[1].trim();
  }
  return 'Okänt företag';
}

function extractCityFromDescription(description, fallback) {
  if (fallback) return fallback;
  // Svenska städer
  const cities = ['Stockholm', 'Göteborg', 'Malmö', 'Uppsala', 'Lund', 'Linköping', 'Västerås', 'Örebro', 'Helsingborg', 'Norrköping', 'Jönköping', 'Umeå', 'Gävle', 'Södertälje', 'Borås', 'Eskilstuna', 'Halmstad', 'Sundsvall', 'Luleå', 'Trollhättan', 'Östersund', 'Karlstad', 'Skellefteå', 'Älmhult', 'Visby', 'Kalmar', 'Karlskrona', 'Kristianstad', 'Falun', 'Mariestad', 'Skövde', 'Landskrona', 'Motala', 'Trelleborg', 'Nyköping', 'Växjö', 'Kiruna'];
  const cityPattern = new RegExp(`(${cities.join('|')})`, 'i');
  const match = description.match(cityPattern);
  if (match) return match[1];
  return 'Okänd stad';
}

/**
 * Validera att URL är en jobbannons (för framtida bruk)
 */
export function isValidJobUrl(url) {
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.toLowerCase();
    const knownDomains = Object.keys(KNOWN_SITES);
    return knownDomains.some(domain => hostname.includes(domain));
  } catch {
    return false;
  }
}

/**
 * Hämta kända sajter för UI
 */
export function getKnownSites() {
  return Object.entries(KNOWN_SITES).map(([domain, info]) => ({
    domain,
    name: info.name,
  }));
}