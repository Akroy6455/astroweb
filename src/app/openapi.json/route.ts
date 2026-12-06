// OpenAPI 3.1 spec for the REST tools at /api/v1/*, generated from the tool
// definitions in src/lib/aiTools.ts. Import it into a ChatGPT Custom GPT
// (Actions → Import from URL: https://taranirnay.com/openapi.json).

import { z } from 'zod';
import { AI_TOOLS } from '@/lib/aiTools';
import { SITE_URL } from '@/lib/seo';

export const dynamic = 'force-static';

type JsonSchema = { properties?: Record<string, Record<string, unknown>>; required?: string[] };

function buildSpec() {
  const paths: Record<string, unknown> = {};
  for (const tool of AI_TOOLS) {
    const schema = z.toJSONSchema(tool.input, { io: 'input' }) as JsonSchema & Record<string, unknown>;
    const required = new Set(schema.required ?? []);
    // Tools with nested inputs (the custom question) take a JSON body; the rest use query parameters
    // (a plain list of numbers, like houses, still fits a query string: houses=7,2,11)
    const nested = Object.values(schema.properties ?? {}).some((p) =>
      p.type === 'object' || (p.type === 'array' && (p.items as { type?: string } | undefined)?.type !== 'integer' && (p.items as { type?: string } | undefined)?.type !== 'number'));
    const parameters = Object.entries(schema.properties ?? {}).map(([name, prop]) => {
      const { description, ...rest } = prop;
      return { name, in: 'query', required: required.has(name), description, schema: rest, ...(rest.type === 'array' ? { style: 'form', explode: false } : {}) };
    });
    const { $schema: _ignored, ...bodySchema } = schema;
    void _ignored;
    const { $schema: _ignored2, ...resultSchema } = z.toJSONSchema(tool.output, { io: 'output' }) as Record<string, unknown>;
    void _ignored2;
    paths[`/api/v1/${tool.path}`] = {
      [nested ? 'post' : 'get']: {
        operationId: tool.name,
        summary: tool.title,
        description: tool.description,
        ...(nested
          ? { requestBody: { required: true, content: { 'application/json': { schema: bodySchema } } } }
          : { parameters }),
        responses: {
          '200': { description: 'Result', content: { 'application/json': { schema: resultSchema } } },
          '400': { description: 'Invalid input', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          '422': {
            description: 'The request could not be answered as given, e.g. an ambiguous or unknown place. The message says what to ask the user.',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
          },
          '429': { description: 'Too many requests', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        },
      },
    };
  }

  return {
    openapi: '3.1.0',
    info: {
      title: 'Tara Nirnay Vedic Astrology API',
      version: '1.4.0',
      description:
        'Free, read-only Vedic astrology calculations from taranirnay.com: birth charts, Vimshottari dashas, Panchang, Tara Dasha Nirnay (Net Dasha Flow) and Timing of Events. Every chart result includes a chartLink that opens the full chart on taranirnay.com.',
    },
    servers: [{ url: SITE_URL }],
    paths,
    components: {
      schemas: {
        Error: { type: 'object', properties: { error: { type: 'string' } }, required: ['error'] },
      },
    },
  };
}

export function GET() {
  return new Response(JSON.stringify(buildSpec(), null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
