/** Import Center: form values suggested from what a game package says about itself. */
import { describe, expect, it } from 'vitest';
import yazl from 'yazl';
import { inspectArchive } from '../src/imports/archive';
import { copyrightHolder, detectLicenses, readMarkdown, repoUrl, slugifyTitle, suggestMetadata } from '../src/imports/suggest';

const LIMITS = { maxFiles: 100, maxUnpackedBytes: 20 * 1024 * 1024, maxRatio: 200 };
const MIT = 'The MIT License (MIT)\n\nCopyright (c) 2014-2020 Jane Doe <jane@example.com>\n\nPermission is hereby granted, free of charge, to any person obtaining a copy...';
const PNG = Buffer.alloc(2048, 1);

function zip(files: Record<string, string | Buffer>): Promise<Buffer> {
  const z = new yazl.ZipFile();
  for (const [name, v] of Object.entries(files)) z.addBuffer(Buffer.isBuffer(v) ? v : Buffer.from(v), name);
  z.end();
  return new Promise((ok) => { const c: Buffer[] = []; z.outputStream.on('data', (b: Buffer) => c.push(b)); z.outputStream.on('end', () => ok(Buffer.concat(c))); });
}

describe('import suggestions', () => {
  it('fills the form from package.json, README, LICENSE and the start page', async () => {
    const buf = await zip({
      'space-pong/index.html': '<!doctype html><html><head><title>Space Pong – a tiny game</title><meta name="viewport" content="width=device-width"><meta name="description" content="Bounce the ball past the alien paddle in this tiny space-themed pong game for one player."></head><body><script src="game.js"></script></body></html>',
      'space-pong/game.js': 'addEventListener("keydown", (e) => { if (e.key === "ArrowUp") up(); }); addEventListener("touchstart", tap);',
      'space-pong/package.json': JSON.stringify({ name: 'space-pong', version: '1.2.0', license: 'MIT', author: 'Jane Doe <jane@example.com> (https://jane.example.com)', repository: 'git+https://github.com/jane/space-pong.git', keywords: ['pong', 'arcade', 'html5', 'space'] }),
      'space-pong/README.md': '# Space Pong\n\n[![build](https://x/badge.svg)](https://x)\n\nSpace Pong is a small **arcade** game where you defend your side of the galaxy with a paddle.\n\n## How to play\n\n- Move the paddle up and down.\n- Do not let the ball pass.\n\n## Install\n\nRun npm install and then open the page in your browser to start.\n',
      'space-pong/LICENSE': MIT,
      'space-pong/img/thumbnail.png': PNG,
      'space-pong/img/sprite.png': PNG,
    });
    const r = await inspectArchive(buf, 'index.html', LIMITS);
    expect(r.ok).toBe(true);
    const s = r.suggested!;
    expect(s).toMatchObject({
      title: 'Space Pong', slug: 'space-pong', version: '1.2.0', thumbnail: 'img/thumbnail.png',
      shortDescription: 'Bounce the ball past the alien paddle in this tiny space-themed pong game for one player.',
      description: 'Space Pong is a small arcade game where you defend your side of the galaxy with a paddle.',
      howToPlay: ['Move the paddle up and down.', 'Do not let the ball pass.'],
      tags: ['pong', 'arcade', 'space'], mobileFriendly: true,
      developerName: 'Jane Doe', developerWebsite: 'https://jane.example.com', sourceUrl: 'https://github.com/jane/space-pong',
      codeLicense: 'MIT', assetLicense: 'MIT', copyrightOwner: 'Jane Doe',
    });
    expect(s.inputs).toEqual({ keys: ['arrows'], mouse: false, touch: true });
    expect(s.attribution).toContain('Jane Doe');
    expect(s.categoryHints).toEqual(expect.arrayContaining(['arcade', 'pong']));
    expect(s.sources).toEqual(expect.arrayContaining(['index.html', 'package.json', 'README.md', 'LICENSE']));
  });

  it('uses magic-games.json as given and ignores values the form would refuse', () => {
    const mg = { title: 'Gem Rush', slug: 'gem-rush', categories: ['puzzle', 'Not A Slug'], codeLicense: 'mit', assetLicense: 'CC-BY-NC-4.0', sourceUrl: 'http://insecure.example.com', thumbnail: 'missing.png' };
    const s = suggestMetadata([{ path: 'magic-games.json', text: JSON.stringify(mg) }], [{ path: 'index.html', size: 10 }], 'index.html');
    expect(s).toMatchObject({ title: 'Gem Rush', slug: 'gem-rush', categories: ['puzzle'], codeLicense: 'MIT' });
    expect(s.assetLicense).toBeUndefined();
    expect(s.sourceUrl).toBeUndefined();
    expect(s.thumbnail).toBeUndefined();
  });

  it('flags packages with several licenses and does not guess the asset license', () => {
    const files = [{ path: 'index.html', size: 10 }];
    const s = suggestMetadata([
      { path: 'LICENSE', text: MIT },
      { path: 'audio/LICENSE', text: 'boom.ogg is distributed under Creative Commons Attribution 3.0 Unported.' },
    ], files, 'index.html');
    expect(s.codeLicense).toBe('MIT');
    expect(s.assetLicense).toBeUndefined();
    expect(s.licenseMixed).toBe(true);
    const nc = suggestMetadata([{ path: 'LICENSE', text: `${MIT}\n\nArt: Attribution-NonCommercial 4.0 International` }], files, 'index.html');
    expect(nc.licenseMixed).toBe(true);
    // The Unlicense mentions "non-commercial" in its own text, and MPL mentions the GPL: neither is mixed.
    const un = suggestMetadata([{ path: 'LICENSE', text: 'This is free and unencumbered software released into the public domain. ... for any purpose, commercial or non-commercial' }], files, 'index.html');
    expect(un).toMatchObject({ codeLicense: 'Unlicense', assetLicense: 'Unlicense' });
    expect(un.licenseMixed).toBeUndefined();
  });

  it('never fails an upload and never suggests a refused license', async () => {
    const buf = await zip({ 'index.html': '<title>x</title>', 'package.json': '{ not json', 'LICENSE': 'GNU GENERAL PUBLIC LICENSE Version 3' });
    const r = await inspectArchive(buf, 'index.html', LIMITS);
    expect(r.ok).toBe(true);
    expect(r.suggested?.codeLicense).toBeUndefined();
  });

  it('helpers', () => {
    expect(slugifyTitle('Đường Đua Tốc Độ!')).toBe('duong-dua-toc-do');
    expect(repoUrl({ type: 'git', url: 'git@github.com:jane/game.git' })).toBe('https://github.com/jane/game');
    expect(repoUrl('jane/game')).toBe('https://github.com/jane/game');
    expect(copyrightHolder('Copyright (c) <year> <copyright holders>\nCopyright © 2019 ACME Games, Inc. All rights reserved.')).toBe('ACME Games, Inc.');
    expect(detectLicenses('Redistribution and use in source and binary forms ... Neither the name of')).toEqual(['BSD-3-Clause']);
    const md = readMarkdown('Title\n=====\n\nIntro paragraph that is long enough.\n\n```\ncode block text\n```\n\n## Controls\n\n* Arrow keys to move\n');
    expect(md.title).toBe('Title');
    expect(md.paragraphs).toEqual(['Intro paragraph that is long enough.']);
    expect(md.sections.get('controls')).toEqual(['Arrow keys to move']);
  });
});
