import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { bosses } from '../../src/calendar/timetables';
import { BossPortrait } from '../../src/components/BossPortrait';
import { ToolArt } from '../../src/components/ToolArt';
import { ItemIcon } from '../../src/components/ItemIcon';
import { tools } from '../../src/lib/tools';

function source(element: ReactElement) {
  return renderToStaticMarkup(element).match(/<img [^>]*src="([^"]+)"/)?.[1];
}

function documentedImage(path: string | undefined, subject: string, register: string) {
  assert.ok(path && path.startsWith('/bdo/'), 'Missing local artwork for ' + subject);
  const file = readFileSync(new URL('../../public' + path, import.meta.url));
  const filename = basename(path);
  assert.ok(file.length > 0);
  const row = register.split('\n').find(line => line.startsWith('| ' + subject + ' |'));
  assert.ok(row?.includes(filename), 'Check artwork source for ' + subject);
}

test('scheduled bosses have their own documented local portraits, unknown names stay neutral', () => {
  const register = readFileSync(new URL('../../docs/boss-art.md', import.meta.url), 'utf8');
  const portraits = Object.values(bosses).map(name => {
    const path = source(createElement(BossPortrait, { name }));
    documentedImage(path, name, register);
    return path;
  });
  assert.equal(new Set(portraits).size, portraits.length);
  assert.equal(source(createElement(BossPortrait, { name: 'Unknown Vell' })), undefined);
});

test('each favorite and tool title resolves to the same attributed image', () => {
  const register = readFileSync(new URL('../../docs/tool-art.md', import.meta.url), 'utf8');
  for (const { id, label } of tools) {
    if (id === 'home') continue;
    const title = source(createElement(ToolArt, { id, className: 'title-art' }));
    assert.equal(title, source(createElement(ToolArt, { id, className: 'tool-art' })));
    if (id === 'bosses') assert.equal(title, source(createElement(BossPortrait, { name: 'Garmoth' })));
    else documentedImage(title, label, register);
  }
});

test('market art uses the official item ID and never requests an invalid item or sends a referrer', () => {
  for (const id of [-1, 0, 0.1, NaN, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(source(createElement(ItemIcon, { id })), undefined);
  }
  const caphras = createElement(ItemIcon, { id: 721003 });
  assert.equal(source(caphras), 'https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/721003.png');
  assert.match(renderToStaticMarkup(caphras), /referrerpolicy="no-referrer"/i);
});
