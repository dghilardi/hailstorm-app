import { editor } from "monaco-editor";
import { STORM } from './storm';

/** Scripts have the same colors here and on the website. */
const storm: editor.IStandaloneThemeData = {
    "base": "vs-dark",
    "inherit": true,
    "rules": [
        { "token": "", "foreground": STORM.CREAM },
        { "token": "delimiter", "foreground": STORM.CREAM },
        { "token": "comment", "foreground": STORM.GREY },
        { "token": "keyword", "foreground": STORM.RED },
        { "token": "keyword.self", "foreground": STORM.CREAM },
        { "token": "keyword.constant", "foreground": STORM.PINK },
        { "token": "number", "foreground": STORM.PINK },
        { "token": "string", "foreground": STORM.GREEN },
        { "token": "string.quote", "foreground": STORM.CREAM },
        { "token": "function", "foreground": STORM.LIME },
        { "token": "type", "foreground": STORM.BLUE },
        { "token": "namespace", "foreground": STORM.BLUE }
    ],
    "colors": {
        "editor.background": STORM.CODE,
        "editor.foreground": STORM.CREAM,
        "editor.selectionBackground": STORM.CLOUD,
        "editor.lineHighlightBackground": STORM.BG,
        "editorCursor.foreground": STORM.ORANGE,
        "editorLineNumber.foreground": STORM.AXIS,
        "editorLineNumber.activeForeground": STORM.ICE,
        "editorIndentGuide.background": STORM.MID,
        "editorIndentGuide.activeBackground": STORM.EDGE,
        "editorBracketMatch.background": STORM.MID,
        "editorBracketMatch.border": STORM.EDGE
    }
};

export default storm;
