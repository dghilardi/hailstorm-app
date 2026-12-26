import { render, waitFor } from '@testing-library/react';
import { loader } from '@monaco-editor/react';
import Editor from './Editor';
import { useEditorStore } from 'store/editor';

test('a project opened while the editor is being created ends up in the only editor', async () => {
    let text = '';
    const create = jest.fn((_container, { model }) => {
        text = model.text;
        // As slow as the real one, so that React pauses before it marks the editor as ready.
        const end = performance.now() + 20;
        while (performance.now() < end);
        Promise.resolve().then(() => useEditorStore.getState().updateScript('from the file'));
        return {
            getValue: () => text,
            setValue: (value: string) => { text = value; },
            getModel: () => ({ dispose: jest.fn() }),
            onDidChangeModelContent: jest.fn(),
            restoreViewState: jest.fn(),
            dispose: jest.fn(),
        };
    });
    const monaco = {
        Uri: { parse: (path: string) => path },
        editor: {
            create, createModel: (value: string) => ({ text: value }), getModel: () => null,
            defineTheme: jest.fn(), setTheme: jest.fn(), onDidChangeMarkers: jest.fn(),
        },
        languages: { register: jest.fn(), setLanguageConfiguration: jest.fn(), setMonarchTokensProvider: jest.fn() },
    };
    jest.spyOn(loader, 'init').mockImplementation(() => Object.assign(Promise.resolve(monaco), { cancel: jest.fn() }) as any);
    render(<Editor />);
    await waitFor(() => expect(text).toBe('from the file'));
    expect(create).toHaveBeenCalledTimes(1);
});
