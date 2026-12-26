declare module 'parse-prometheus-text-format' {
	export interface PrometheusMetric {
		value: string;
		labels?: Record<string, string>;
		timestamp_ms?: string;
	}

	export interface PrometheusMetricFamily {
		name: string;
		help: string;
		type: string;
		metrics: PrometheusMetric[];
	}

	export default function parsePrometheusTextFormat(
		text: string,
	): PrometheusMetricFamily[];
}
