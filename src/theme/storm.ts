import { createTheme } from '@mui/material/styles';

/** The colors of the website: brand.css there, and code-theme.json for the ones of the scripts. */
export const STORM = {
    BG: '#17302c',
    DEEP: '#0e1f1c',
    CODE: '#112420',
    MID: '#24453f',
    CLOUD: '#2f544c',
    EDGE: '#5d8a7e',
    AXIS: '#7ea699',
    SAGE: '#a9c7bb',
    ICE: '#f3f6f1',
    ORANGE: '#fe8019',
    INK: '#13231f',
    CREAM: '#ebe6d6',
    GREY: '#8fa89f',
    RED: '#ff8f7d',
    LIME: '#d3d96b',
    BLUE: '#8fd0d6',
    GREEN: '#9ccfa0',
    PINK: '#e0a8cb',
};

export const CODE_FONT = "'Red Hat Mono Variable', ui-monospace, monospace";

// Orange is for the main action and for what is selected, as on the website.
const selected = { color: STORM.INK, backgroundColor: STORM.ORANGE };

export default createTheme({
    palette: {
        mode: 'dark',
        // The website makes the button lighter, not darker, under the pointer.
        primary: { main: STORM.ORANGE, dark: '#ff9a47', contrastText: STORM.INK },
        error: { main: STORM.RED },
        warning: { main: STORM.LIME },
        info: { main: STORM.BLUE },
        success: { main: STORM.GREEN },
        background: { default: STORM.BG, paper: STORM.MID },
        text: { primary: STORM.ICE, secondary: STORM.SAGE, disabled: STORM.AXIS },
        action: { active: STORM.ICE, disabled: STORM.AXIS, disabledBackground: STORM.MID },
    },
    breakpoints: {
        values: {
            xs: 0,
            sm: 680,
            md: 900,
            lg: 1200,
            xl: 1536,
        },
    },
    shape: { borderRadius: 8 },
    typography: {
        fontFamily: "'Red Hat Text Variable', system-ui, sans-serif",
        fontWeightRegular: 450,
        button: { fontSize: 16, fontWeight: 700, textTransform: 'none' },
    },
    components: {
        MuiButton: {
            defaultProps: { disableElevation: true },
            styleOverrides: {
                text: { color: STORM.ICE },
                outlined: {
                    color: STORM.ICE,
                    border: '2px solid currentColor',
                    '&:hover': { color: STORM.BG, backgroundColor: STORM.ICE, border: `2px solid ${STORM.ICE}` },
                    '&.Mui-disabled': { border: `2px solid ${STORM.MID}` },
                },
            },
        },
        MuiToggleButton: {
            styleOverrides: {
                root: {
                    border: `2px solid ${STORM.MID}`,
                    '&.Mui-selected, &.Mui-selected:hover': { ...selected, borderColor: STORM.ORANGE },
                },
            },
        },
        MuiMenuItem: {
            styleOverrides: { root: { '&&.Mui-selected': selected } },
        },
        MuiPaper: {
            styleOverrides: { root: { backgroundImage: 'none' } },
        },
        MuiOutlinedInput: {
            styleOverrides: { notchedOutline: { borderColor: STORM.EDGE } },
        },
    },
});
