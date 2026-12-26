import { defaultConfig, loadConfig } from './config';
import { isDesktop, saveProject } from './platform';
import { readTextFile, writeTextFile } from '@tauri-apps/plugin-fs';
import { save } from '@tauri-apps/plugin-dialog';
import { stringify } from 'yaml';

jest.mock('@tauri-apps/plugin-fs', () => ({
    BaseDirectory: { Config: 11 }, readTextFile: jest.fn(), writeTextFile: jest.fn(), mkdir: jest.fn(),
}));
jest.mock('@tauri-apps/plugin-dialog', () => ({ save: jest.fn() }));

afterEach(() => {
    delete (window as any).isTauri;
    jest.clearAllMocks();
});

test('browser startup uses the controller serving the page without native calls', async () => {
    expect(isDesktop()).toBe(false);
    await expect(loadConfig()).resolves.toEqual({ backends: [{ name: 'Controller', baseUrl: '..' }] });
    expect(readTextFile).not.toHaveBeenCalled();
});

test('desktop startup reads existing backend configuration', async () => {
    (window as any).isTauri = true;
    (readTextFile as jest.Mock).mockResolvedValue('backends:\n  - name: Remote\n    hostname: host\n    port: 8080');
    expect(isDesktop()).toBe(true);
    expect(defaultConfig().backends[0].name).toBe('Embedded');
    await expect(loadConfig()).resolves.toEqual({ backends: [{ name: 'Remote', hostname: 'host', port: 8080 }] });
});

test('desktop invalid or empty configuration falls back to embedded', async () => {
    (window as any).isTauri = true;
    (readTextFile as jest.Mock).mockResolvedValue('backends: []');
    await expect(loadConfig()).resolves.toEqual(defaultConfig());
    (readTextFile as jest.Mock).mockResolvedValue('backends: [');
    await expect(loadConfig()).resolves.toEqual(defaultConfig());
});

test('the embedded engine is "self", also in older settings, and other backends keep their address', async () => {
    (window as any).isTauri = true;
    const byHand = { name: 'started by hand', hostname: 'localhost', port: 54321 };
    (readTextFile as jest.Mock).mockResolvedValue(stringify({ backends: [{ name: 'embedded', hostname: 'localhost', port: 54321 }, byHand] }));
    await expect(loadConfig()).resolves.toEqual({ backends: [{ name: 'embedded', baseUrl: 'self' }, byHand] });
    (readTextFile as jest.Mock).mockRejectedValue(new Error('no file yet'));
    await expect(loadConfig()).resolves.toEqual({ backends: [{ name: 'Embedded', baseUrl: 'self' }] });
    expect((writeTextFile as jest.Mock).mock.calls[0][1]).toContain('baseUrl: self');
});

test('canceling the desktop save dialog does not write a file', async () => {
    (window as any).isTauri = true;
    (save as jest.Mock).mockResolvedValue(null);
    await expect(saveProject('script: test', null)).resolves.toBeNull();
    expect(writeTextFile).not.toHaveBeenCalled();
});

test('desktop save preserves direct writes to an already opened file', async () => {
    (window as any).isTauri = true;
    await expect(saveProject('script: test', '/tmp/test.hsp')).resolves.toBe('/tmp/test.hsp');
    expect(writeTextFile).toHaveBeenCalledWith('/tmp/test.hsp', 'script: test');
    expect(save).not.toHaveBeenCalled();
});
