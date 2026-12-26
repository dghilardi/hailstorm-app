import { BaseDirectory, mkdir, readTextFile, writeTextFile } from '@tauri-apps/plugin-fs';
import YAML from 'yaml';
import * as t from 'io-ts';
import { HailstormBackend } from 'services/hailstorm';
import { isDesktop } from 'services/platform';
import { fold } from 'fp-ts/lib/Either';
import { pipe } from 'fp-ts/lib/function';

export const HailstormConfig = t.type({
    backends: t.array(HailstormBackend),
});
export type HailstormConfigType = t.TypeOf<typeof HailstormConfig>;

const CONFIG_DIR_PATH = "hailstorm-app";
const CONFIG_FILE_PATH = `${CONFIG_DIR_PATH}/config.yml`;

export async function loadConfig(): Promise<HailstormConfigType> {
    if (!isDesktop()) return defaultConfig();
    let configStr;
    try {
        configStr = await readTextFile(CONFIG_FILE_PATH, { baseDir: BaseDirectory.Config });
    } catch (err) {
        console.warn('Config file not found, creating a new one!');
        await mkdir(CONFIG_DIR_PATH, { baseDir: BaseDirectory.Config, recursive: true });
        const defaultConfigStr = YAML.stringify(defaultConfig());
        await writeTextFile(CONFIG_FILE_PATH, defaultConfigStr, { baseDir: BaseDirectory.Config });
        configStr = defaultConfigStr;
    }
    try {
        return pipe(HailstormConfig.decode(YAML.parse(configStr)), fold(e => defaultConfig(), ok => ok.backends.length ? updateEmbedded(ok) : defaultConfig()));
    } catch {
        return defaultConfig();
    }
}

/** Up to 0.4.0 the settings had the address of the embedded engine, which is now on the first free port. */
function updateEmbedded({ backends }: HailstormConfigType): HailstormConfigType {
    return {
        backends: backends.map(backend => 'port' in backend && backend.name.toLowerCase() === 'embedded' && backend.hostname === 'localhost' && backend.port === 54321
            ? { name: backend.name, baseUrl: 'self' }
            : backend),
    };
}

export function defaultConfig(): HailstormConfigType {
    return {
        // The controller serves the bundle at <REST base path>/ui/, so its APIs are one level up from the page.
        backends: isDesktop() ? [{ name: 'Embedded', baseUrl: 'self' }] : [{ name: 'Controller', baseUrl: '..' }],
    };
}
