import {execFileSync} from 'node:child_process';
import {describe,expect,it} from 'vitest';

// V2.1: the Unity C# room state must be generated from the server's own schema (rooms.ts), never kept by hand.
describe('Unity shared contract',() => {
  it('committed Unity schema classes match the server room state',() => {
    const out=execFileSync('tools/contracts/generate-unity-schema.sh',['--check'],{encoding:'utf8'});
    expect(out).toContain('up to date');
  },60_000);
});
