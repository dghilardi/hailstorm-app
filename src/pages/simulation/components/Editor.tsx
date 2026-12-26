import Editor, { loader, Monaco, useMonaco } from "@monaco-editor/react";

import { editor, languages } from "monaco-editor";
import { useEffect } from "react";
import { useEditorStore } from "store/editor";

import storm from 'theme/monaco-storm';
import { CODE_FONT } from 'theme/storm';

loader.config({ paths: { vs: `${process.env.PUBLIC_URL || '.'}/monaco/vs` } });

export const runeConf: languages.LanguageConfiguration = {
	"comments": {
		"lineComment": "//",
		"blockComment": ["/*", "*/"]
	},
	"brackets": [
		["{", "}"],
		["[", "]"],
		["(", ")"]
	],
	"autoClosingPairs": [
		{ open: '[', close: ']' },
		{ open: '{', close: '}' },
		{ open: '(', close: ')' },
		{ open: '"', close: '"', notIn: ['string'] }
	],
	"surroundingPairs": [
		{ open: '{', close: '}' },
		{ open: '[', close: ']' },
		{ open: '(', close: ')' },
		{ open: '"', close: '"' },
		{ open: "'", close: "'" }
	],
	"indentationRules": {
		increaseIndentPattern: new RegExp("^.*\\{[^}\"']*$|^.*\\([^\\)\"']*$"),
		decreaseIndentPattern: new RegExp("^\\s*(\\s*\\/[*].*[*]\\/\\s*)*[})]")
	},
	"folding": {
		"markers": {
			start: new RegExp("^\\s*//\\s*#?region\\b"),
			end: new RegExp("^\\s*//\\s*#?endregion\\b")
		}
	}
};

export const runeLanguage: languages.IMonarchLanguage = {
	tokenPostfix: '.rune',
	defaultToken: 'invalid',

	// The words that the Rune lexer reserves, apart from self, Self, true and false.
	keywords: [
		'abstract', 'alignof', 'as', 'async', 'await', 'become', 'break', 'const', 'continue', 'crate', 'default', 'do',
		'else', 'enum', 'extern', 'final', 'fn', 'for', 'if', 'impl', 'in', 'is', 'let', 'loop', 'macro', 'match', 'mod',
		'move', 'mut', 'not', 'offsetof', 'override', 'priv', 'proc', 'pub', 'pure', 'ref', 'return', 'select', 'sizeof',
		'static', 'struct', 'super', 'typeof', 'unsafe', 'use', 'virtual', 'while', 'yield'
	],

	identifier: /[a-zA-Z_\u0080-\uffff][\w\u0080-\uffff]*/,

	tokenizer: {
		root: [
			[/\s+/, 'white'],
			[/\/\/.*/, 'comment'],
			[/\/\*/, 'comment', '@comment'],
			[/`/, 'string.quote', '@template'],
			[/b?"/, 'string.quote', '@string'],
			[/b?'(?:\\.[^']*|[^\\'])'/, 'string'],
			// The label of a loop
			[/'\w+/, 'type'],
			[/0[box]\w+/, 'number'],
			// Not the dot of 1..5 and of 1.max(5)
			[/\d[\d_]*(?:\.(?![.a-zA-Z_])[\d_]*)?(?:e[+-]?\d[\d_]*)?\w*/, 'number'],
			[/@identifier/, {
				cases: {
					'true|false': 'keyword.constant',
					'self|Self': 'keyword.self',
					'@keywords': 'keyword',
					'[A-Z].*': 'type',
					'@default': { token: '@rematch', next: '@name' }
				}
			}],
			[/[{}()[\]]/, '@brackets'],
			[/[#!$%&*+\-./:;,<=>?@^|~]/, 'delimiter']
		],

		// What follows a name says what it is.
		name: [
			[/@identifier(?=::)/, 'namespace', '@pop'],
			[/@identifier!?(?=\()/, 'function', '@pop'],
			[/@identifier!(?=[[{])/, 'function', '@pop'],
			[/@identifier/, 'identifier', '@pop']
		],

		comment: [
			[/\*\//, 'comment', '@pop'],
			[/[^*]+|\*/, 'comment']
		],

		string: [
			[/"/, 'string.quote', '@pop'],
			[/[^\\"]+|\\.?/, 'string']
		],

		template: [
			[/`/, 'string.quote', '@pop'],
			[/\$\{/, 'delimiter', '@code'],
			[/[^\\`$]+|\\.?|\$/, 'string']
		],

		// The code inside ${ } ends at the brace that closes it, after the braces of its own.
		code: [
			[/\{/, '@brackets', '@push'],
			[/\}/, '@brackets', '@pop'],
			{ include: 'root' }
		]
	}
};

function configureMonaco(monaco: Monaco) {
	monaco.editor.defineTheme('storm', storm);
	monaco.editor.setTheme('storm');
	// The editor measures the letters once, maybe before their font is there, and draws the indent guides by those measures.
	document.fonts.load(`500 14px ${CODE_FONT}`).then(() => monaco.editor.remeasureFonts());

	monaco.languages.register({
		id: 'rune'
	});
	monaco.languages.setLanguageConfiguration('rune', runeConf);
	monaco.languages.setMonarchTokensProvider('rune', runeLanguage);
}

const opts: editor.IStandaloneEditorConstructionOptions = {
	automaticLayout: true,
	theme: 'storm',
	fontFamily: CODE_FONT,
	fontWeight: '500',
	minimap: {
		enabled: false,
	}
};

export default function RuneEditor() {
	const monaco = useMonaco();
	useEffect(() => {
		if (monaco) {
			configureMonaco(monaco);
		}
	}, [monaco]);

	let script = useEditorStore((store) => store.script);
	let updateScript = useEditorStore((state) => state.updateScript);
	return (
		<Editor
			height="99%" // check out https://github.com/react-monaco-editor/react-monaco-editor/issues/53
			language="rune"
			options={opts}
			theme="storm"
			value={script}
			// The script can change while the editor is being created, and the component ignores it.
			onMount={(created) => created.setValue(useEditorStore.getState().script)}
			onChange={(updatedScript) => updateScript(updatedScript || '')}
		/>
	);
}
