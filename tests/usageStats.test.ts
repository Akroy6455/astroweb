import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agentToken, classifySource, eventCounts, safeKey, usageDay } from '@/lib/usageStats';

test('AI sources are read from user agents and MCP client names', () => {
  assert.equal(classifySource('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot'), 'chatgpt');
  assert.equal(classifySource('openai-mcp/1.0.0'), 'chatgpt');
  assert.equal(classifySource('Claude-User (claude-code/2.0; +https://support.anthropic.com/)'), 'claude');
  assert.equal(classifySource('node', 'claude-ai'), 'claude');
  assert.equal(classifySource('Mozilla/5.0 (compatible; Google-Extended)'), 'gemini');
  assert.equal(classifySource('Mozilla/5.0 (compatible; GrokBot/1.0; +https://x.ai)'), 'grok');
  assert.equal(classifySource('Perplexity-User/1.0'), 'perplexity');
  assert.equal(classifySource('Mozilla/5.0 (compatible; bingbot/2.0)'), 'otherAi');
  assert.equal(classifySource('python-httpx/0.27.0'), 'script');
  assert.equal(classifySource('curl/8.4.0'), 'script');
  assert.equal(classifySource('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36'), 'browser');
  assert.equal(classifySource(null), 'browser');
});

test('agent tokens are short Firestore-safe names', () => {
  assert.equal(agentToken('ChatGPT-User/1.0; +https://openai.com/bot'), 'chatgpt-user');
  assert.equal(agentToken('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ChatGPT-User/1.0; +https://openai.com/bot'), 'chatgpt-user');
  assert.equal(agentToken('Mozilla/5.0 (Windows NT 10.0) Chrome/131.0 Safari/537.36'), 'browser');
  assert.equal(agentToken('python-httpx/0.27.0'), 'python-httpx');
  assert.equal(agentToken(''), 'none');
  assert.equal(safeKey('a.b/c d$'), 'a_b_c_d');
  assert.equal(safeKey(''), 'unknown');
  assert.ok(safeKey('x'.repeat(100)).length <= 40);
});

test('event counts: website calls have no source, MCP initialize only counts the client', () => {
  assert.deepEqual(eventCounts({ channel: 'web', tools: ['chart'] }), { total: 1, channel: { web: 1 }, tool: { chart: 1 } });
  const init = eventCounts({ channel: 'mcp', count: 0, tools: [], userAgent: 'openai-mcp/1.0.0', mcpClient: 'openai-mcp' });
  assert.equal(init.total, 0);
  assert.equal(init.source, undefined);
  assert.deepEqual(init.mcpClient, { 'openai-mcp': 1 });
  const batch = eventCounts({ channel: 'mcp', count: 2, tools: ['get_birth_chart', 'get_birth_chart'], userAgent: 'Claude-User' });
  assert.deepEqual(batch.source, { claude: 2 });
  assert.deepEqual(batch.tool, { get_birth_chart: 2 });
  assert.deepEqual(batch.agent, { 'claude-user': 2 });
});

test('days are counted in India time', () => {
  assert.equal(usageDay(new Date('2026-12-05T19:00:00Z')), '2026-12-06');
  assert.equal(usageDay(new Date('2026-12-05T18:00:00Z')), '2026-12-05');
});
