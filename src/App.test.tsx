import { act, render, screen, waitFor, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import App from './App';
import { useEditorStore } from 'store/editor';
import { listen } from '@tauri-apps/api/event';
import { invoke } from '@tauri-apps/api/core';
import { ask } from '@tauri-apps/plugin-dialog';
import { readTextFile } from '@tauri-apps/plugin-fs';

jest.mock('@tauri-apps/api/event', () => ({ listen: jest.fn() }));
jest.mock('./pages/simulation/components/Editor', () => () => <div>Rune editor</div>);
jest.mock('./pages/simulation/components/ChartPanel', () => ({ ChartPanel: () => <div>Load curve</div> }));
const initial = useEditorStore.getState();

beforeEach(() => {
    useEditorStore.setState(initial, true);
    (window as any).hailstormEnginePort = 18515;
    global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, text: async () => JSON.stringify({ outcome: 'idle', simulation_id: null, start_ts_ms: null, agents: [] }) });
});

afterEach(() => { delete (window as any).isTauri; });

test('browser startup exposes project actions and waits for a loaded project', async () => {
    render(<App />);
    expect(screen.getByRole('button', { name: 'Import' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Load' })).toBeEnabled());
    expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Stop' })).toBeDisabled();
    expect(listen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'editor' }));
    expect(screen.getByText('Rune editor')).toBeInTheDocument();
});

test('agent compilation failures remain visible and keep Start disabled', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, text: async () => JSON.stringify({
        outcome: 'failed', simulation_id: 'run-1', start_ts_ms: null,
        agents: [{ agent_id: 7, state: 'idle', simulation_id: 'run-1', error: 'Missing mqtt module', last_update_ms: 1000 }],
    }) });
    render(<App />);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Failed'));
    expect(screen.getByRole('alert')).toHaveTextContent('Agent 7: Missing mqtt module');
    fireEvent.click(screen.getByText('1 agent · 0 ready'));
    expect(screen.getAllByText(/Missing mqtt module/)).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled();
});

test('during a run the summary counts the agents that are running', async () => {
    const agent = { simulation_id: 'run-1', error: null, last_update_ms: 1000 };
    global.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, text: async () => JSON.stringify({
        outcome: 'running', simulation_id: 'run-1', start_ts_ms: 1000,
        agents: [{ ...agent, agent_id: 1, state: 'running' }, { ...agent, agent_id: 2, state: 'waiting' }],
    }) });
    render(<App />);
    expect(await screen.findByText('2 agents · 1 running')).toBeInTheDocument();
});

test('desktop startup retains native menus, configuration and listener cleanup', async () => {
    (window as any).isTauri = true;
    const unlisten = jest.fn();
    (listen as jest.Mock).mockResolvedValue(unlisten);
    (readTextFile as jest.Mock).mockResolvedValue('backends:\n  - name: Embedded\n    hostname: localhost\n    port: 54321');
    (invoke as jest.Mock).mockResolvedValue(null);
    const { unmount } = render(<App />);
    await waitFor(() => expect(listen).toHaveBeenCalledWith('menu_event', expect.any(Function)));
    expect(screen.queryByRole('button', { name: 'Import' })).not.toBeInTheDocument();
    await waitFor(() => expect(useEditorStore.getState().backends[0].name).toBe('Embedded'));
    expect(useEditorStore.getState().filePath).toBeNull();
    unmount();
    await waitFor(() => expect(unlisten).toHaveBeenCalledTimes(2));
});

test('the page explains that the engine of the app did not start', async () => {
    (window as any).isTauri = true;
    (window as any).hailstormEnginePort = null;
    (listen as jest.Mock).mockResolvedValue(jest.fn());
    (readTextFile as jest.Mock).mockResolvedValue('backends:\n  - name: Embedded\n    baseUrl: self');
    (invoke as jest.Mock).mockResolvedValue(null);
    render(<App />);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('hailstorm program that comes with this app did not start'));
});

test('a project opened from the system replaces the editor, asking to save only while the app is in use', async () => {
    (window as any).isTauri = true;
    const handlers: Record<string, (event: { payload: string }) => void> = {};
    (listen as jest.Mock).mockImplementation(async (name, handler) => { handlers[name] = handler; return jest.fn(); });
    (readTextFile as jest.Mock).mockImplementation(async (path: string) => path.endsWith('.hsp') ? `script: ${path}\nbehaviour: []` : 'backends: []');
    (invoke as jest.Mock).mockResolvedValue('/first.hsp');
    (ask as jest.Mock).mockResolvedValue(false);
    render(<App />);
    await waitFor(() => {
        expect(useEditorStore.getState().filePath).toBe('/first.hsp');
        expect(screen.getByRole('button', { name: 'Load' })).toBeEnabled();
    });
    expect(invoke).toHaveBeenCalledWith('project_to_open');
    expect(ask).not.toHaveBeenCalled();
    await act(async () => handlers['open_project']({ payload: '/second.hsp' }));
    expect(useEditorStore.getState().script).toBe('/second.hsp');
    expect(ask).toHaveBeenCalledTimes(1);
});

test('desktop command-line project errors are shown instead of becoming unhandled rejections', async () => {
    (window as any).isTauri = true;
    (listen as jest.Mock).mockResolvedValue(jest.fn());
    (invoke as jest.Mock).mockResolvedValue('/missing.hsp');
    (readTextFile as jest.Mock).mockImplementation((path: string) => path === '/missing.hsp'
        ? Promise.reject(new Error('Project file is missing'))
        : Promise.resolve('backends:\n  - name: Embedded\n    hostname: localhost\n    port: 54321'));
    render(<App />);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Project file is missing'));
});
