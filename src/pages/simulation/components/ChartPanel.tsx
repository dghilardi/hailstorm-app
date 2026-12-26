import { useEffect, useMemo } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import { AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useEditorStore } from 'store/editor';
import { STORM } from 'theme/storm';
import { debounce } from "ts-debounce";

// Any two of these can be told apart, also by color-blind people. After the fourth curve the lines are dashed.
const CHART_COLORS = [STORM.ORANGE, STORM.ICE, STORM.PINK, STORM.LIME];
const CHART_DASHES = [undefined, '8 5', '2 4'];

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
                <AreaChart data={data} margin={{ top: 5, right: 38, bottom: 5, left: 0 }}>
                    <CartesianGrid stroke={STORM.MID} vertical={false} />
                    {modelNames.map((name, idx) =>
                        <Area key={`chart-line-${idx}`} isAnimationActive={false} type="monotone" dataKey={name}
                            stroke={CHART_COLORS[idx % CHART_COLORS.length]} strokeDasharray={CHART_DASHES[Math.floor(idx / CHART_COLORS.length)]} strokeWidth={3}
                            fill={STORM.CLOUD} fillOpacity={modelNames.length > 1 ? 0 : 1} />
                    )}
                    <XAxis dataKey="name" stroke={STORM.AXIS} tick={{ fill: STORM.SAGE }} />
                    <YAxis stroke={STORM.AXIS} tick={{ fill: STORM.SAGE }} />
                    <Tooltip contentStyle={{ backgroundColor: STORM.DEEP, border: 0, borderRadius: 8 }} wrapperStyle={{ outline: 0 }} />
                </AreaChart>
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
