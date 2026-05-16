import axios from 'axios';
import * as cheerio from 'cheerio';

export async function webFetchTool(args: { url: string; selector?: string }): Promise<string> {
  const response = await axios.get(args.url, {
    timeout: 30000,
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.0',
    },
  });

  const html = response.data;

  if (args.selector) {
    const $ = cheerio.load(html);
    const elements = $(args.selector);
    return elements.map((_, el) => $(el).text()).get().join('\n');
  }

  const $ = cheerio.load(html);
  $('script, style, nav, footer, header').remove();
  return $('body').text().replace(/\s+/g, ' ').trim().slice(0, 10000);
}

export async function httpRequestTool(args: {
  method?: string;
  url: string;
  headers?: Record<string, string>;
  body?: string;
}): Promise<string> {
  const method = (args.method || 'GET').toUpperCase();
  const response = await axios({
    method,
    url: args.url,
    headers: args.headers,
    data: args.body ? JSON.parse(args.body) : undefined,
    timeout: 30000,
  });

  return JSON.stringify({
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
    data: response.data,
  });
}
