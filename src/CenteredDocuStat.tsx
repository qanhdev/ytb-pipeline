type CenteredDocuStatProps = {
	stat?: string;
	headline?: string;
	subline?: string;
	/** Linear reveal progress from 0 to 1. Defaults to fully visible. */
	progress?: number;
};

const STAT_ACCENT = '#A8DDCC';

export const CenteredDocuStat = ({ stat, headline, subline, progress = 1 }: CenteredDocuStatProps) => {
	const remaining = 1 - Math.min(1, Math.max(0, progress));

	return (
		<div style={{ position: 'absolute', inset: '18% 7.5%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
			<div
				style={{
					boxSizing: 'border-box',
					width: '100%',
					maxWidth: 1320,
					maxHeight: '100%',
					overflow: 'hidden',
					padding: '44px 64px',
					display: 'flex',
					flexDirection: 'column',
					gap: 14,
					textAlign: 'center',
					overflowWrap: 'anywhere',
					fontFamily: 'Arial, "Segoe UI", sans-serif',
					color: '#F0F5F3',
					backgroundColor: 'rgba(12,27,34,0.88)',
					borderTop: `2px solid ${STAT_ACCENT}`,
					clipPath: `inset(0 0 ${remaining ** 3 * 100}% 0)`,
				}}
			>
				{stat ? (
					<div style={{ fontSize: 112, lineHeight: 1, fontWeight: 700, color: STAT_ACCENT }}>{stat}</div>
				) : null}
				{headline ? (
					<div style={{ fontSize: 46, lineHeight: 1.16, fontWeight: 700 }}>{headline}</div>
				) : null}
				{subline ? (
					<div style={{ fontSize: 26, lineHeight: 1.25, color: '#B7C2C5' }}>{subline}</div>
				) : null}
			</div>
		</div>
	);
};
