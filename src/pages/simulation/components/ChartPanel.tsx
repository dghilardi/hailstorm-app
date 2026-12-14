import { useEffect, useMemo } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import { LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useEditorStore } from 'store/editor';
import { GRUVBOX } from 'theme/gruvbox';
import { debounce } from "ts-debounce";

const CHART_COLORS = [
    GRUVBOX.RED_1,
    GRUVBOX.GREEN_2,
    GRUVBOX.YELLOW_3,
    GRUVBOX.BLUE_4,
    GRUVBOX.PURPLE_5,
    GRUVBOX.AQUA_6,
    GRUVBOX.RED_9,
    GRUVBOX.GREEN_10,
    GRUVBOX.YELLOW_11,
    GRUVBOX.BLUE_12,
    GRUVBOX.PURPLE_13,
    GRUVBOX.AQUA_14,
    GRUVBOX.ORANGE,
    GRUVBOX.ORANGE_BRIGHT,
];

export function ChartPanel() {
    const expressions = useEditorStore(store => store.expressions);
    const fetchChartData = useEditorStore(store => store.fetchChartData);
    const backendEpoch = useEditorStore(store => store.backendEpoch);
    const openSnackbar = useEditorStore(store => store.openSnackbar);
    const debouncer = useMemo(() => {
        return debounce((callback: () => void) => callback(), 500, { isImmediate: true, maxWait: 1500 });
    }, []);
    const chartData = useEditorStore(store => store.chartData);
    useEffect(() => { 
        debouncer(() => fetchChartData().catch(error => openSnackbar(error instanceof Error ? error.message : 'Could not compute the load curve', 'error')));
        return () => debouncer.cancel();
    }, [expressions, fetchChartData, debouncer, backendEpoch, openSnackbar]);

    const data = chartData.xs.map((v, idx) => ({
        name: fmtTimestamp(v),
        ...chartData.models.reduce((acc, model) => ({ ...acc, [model.name]: model.ys[idx] }), {}),
    }));

    const modelNames = chartData.models.map(model => model.name);

    return <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        {Object.entries(chartData.errors).map(([model, error]) =>
            <Alert key={`chart-error-${model}`} severity="warning" sx={{ mx: 2, mb: 1 }}>{model || 'Unnamed model'}: {error}</Alert>)}
        <Box sx={{ flex: 1, minHeight: 0 }}>
            <ResponsiveContainer width="100%" height="99%">
                <LineChart data={data} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                    {modelNames.map((name, idx) =>
                        <Line key={`chart-line-${idx}`} dot={false} isAnimationActive={false} type="monotone" dataKey={name} stroke={CHART_COLORS[idx]} />
                    )}
                    <CartesianGrid stroke={GRUVBOX.GRAY_7} strokeDasharray="5 5" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip contentStyle={{ backgroundColor: GRUVBOX.BG0_H }} />
                </LineChart>
            </ResponsiveContainer>
        </Box>
    </Box>;
}

function fmtTimestamp(sec_num: number) {
    var hours = Math.floor(sec_num / 3600);
    var minutes = Math.floor((sec_num - (hours * 3600)) / 60);
    var seconds = sec_num - (hours * 3600) - (minutes * 60);

    if (hours > 0) {
        return `${padded(hours)}:${padded(minutes)}:${padded(seconds)}`;
    } else {
        return `${padded(minutes)}:${padded(seconds)}`;
    }
}

function padded(num: number): string {
    if (num < 10) {
        return `0${num}`;
    } else {
        return `${num}`;
    }
}
