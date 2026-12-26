import { render, waitFor } from '@testing-library/react';
import { loader } from '@monaco-editor/react';
import Editor, { runeLanguage } from './Editor';
import { useEditorStore } from 'store/editor';

const { compile } = require('monaco-editor/esm/vs/editor/standalone/common/monarch/monarchCompile');
const { MonarchTokenizer } = require('monaco-editor/esm/vs/editor/standalone/common/monarch/monarchLexer');

/** The pieces of a script with their type, from the engine that colors them in the editor. */
function pieces(script: string): string[] {
    const tokenizer = new MonarchTokenizer(null, null, 'rune', compile('rune', runeLanguage));
    let state = tokenizer.getInitialState();
    return script.split('\n').flatMap(line => {
        const { tokens, endState } = tokenizer.tokenize(line, true, state);
        state = endState;
        return tokens.map(({ offset, type }: any, i: number) => `${type.split('.')[0]} ${line.slice(offset, tokens[i + 1]?.offset)}`);
    }).filter(piece => /\S/.test(piece.slice(piece.indexOf(' '))));
}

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
            defineTheme: jest.fn(), setTheme: jest.fn(), onDidChangeMarkers: jest.fn(), remeasureFonts: jest.fn(),
        },
        languages: { register: jest.fn(), setLanguageConfiguration: jest.fn(), setMonarchTokensProvider: jest.fn() },
    };
    Object.defineProperty(document, 'fonts', { value: { load: async () => [] } });
    jest.spyOn(loader, 'init').mockImplementation(() => Object.assign(Promise.resolve(monaco), { cancel: jest.fn() }) as any);
    render(<Editor />);
    await waitFor(() => expect(text).toBe('from the file'));
    expect(create).toHaveBeenCalledTimes(1);
});

test('a template is a string with code inside, and does not end at a brace or at the slashes of an address', () => {
    expect(pieces('get(`http://host/${#{ id: 7 }.id}/it\'s`) // done')).toEqual([
        'function get', 'delimiter (', 'string `', 'string http://host/',
        'delimiter ${#', 'delimiter {', 'identifier id', 'delimiter :', 'number 7', 'delimiter }', 'delimiter .', 'identifier id', 'delimiter }',
        "string /it's", 'string `', 'delimiter )', 'comment // done',
    ]);
});

test('valid Rune never looks like a mistake, and its own keywords are colored', () => {
    const script = pieces(`
if città is not String { "one \\
  line" }
select { a = b'\\n' => 1..5, _ = 'x' => 1.5e-3 }
/* one /* comment */ 'outer: loop { break 'outer }`);
    expect(script.filter(piece => piece.startsWith('invalid'))).toEqual([]);
    expect(script.filter(piece => piece.startsWith('keyword')).map(piece => piece.slice(8))).toEqual(['if', 'is', 'not', 'select', 'loop', 'break']);
    expect(script.filter(piece => piece.startsWith('number')).map(piece => piece.slice(7))).toEqual(['1', '5', '1.5e-3']);
});
