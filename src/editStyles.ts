export type EditStyleId = 'logically_hybrid' | 'vox_paper' | 'cinema_split' | 'noir_dossier';

export type EditStyleConfig = {
	id: EditStyleId;
	letterboxPx: number;
	accent: string;
	secondary: string;
	paperBg: string;
	paperCard: string;
	paperInk: string;
	paperAccent: string;
	highlightBg: string;
	transition: 'fade' | 'slide_up' | 'slide_left';
	titleFont: string;
	vignetteScale: number;
};

const EDIT_STYLES: Record<EditStyleId, EditStyleConfig> = {
	logically_hybrid: {
		id: 'logically_hybrid',
		letterboxPx: 48,
		accent: '#ef4444',
		secondary: '#38bdf8',
		paperBg: '#F4EFE6',
		paperCard: '#FAF7F0',
		paperInk: '#171614',
		paperAccent: '#B83227',
		highlightBg: '#F3D34A',
		transition: 'fade',
		titleFont: "'Inter', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif",
		vignetteScale: 1.0,
	},
	vox_paper: {
		id: 'vox_paper',
		letterboxPx: 0,
		accent: '#FACC15',
		secondary: '#1D4ED8',
		paperBg: '#F8F7F2',
		paperCard: '#FFFFFF',
		paperInk: '#111827',
		paperAccent: '#1D4ED8',
		highlightBg: '#FDE047',
		transition: 'slide_up',
		titleFont: "'Georgia', 'Times New Roman', serif",
		vignetteScale: 0.45,
	},
	cinema_split: {
		id: 'cinema_split',
		letterboxPx: 0,
		accent: '#10B981',
		secondary: '#F59E0B',
		paperBg: '#F1F5F9',
		paperCard: '#FFFFFF',
		paperInk: '#0F172A',
		paperAccent: '#0F766E',
		highlightBg: '#FDE68A',
		transition: 'slide_left',
		titleFont: "'Inter', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif",
		vignetteScale: 0.55,
	},
	noir_dossier: {
		id: 'noir_dossier',
		letterboxPx: 64,
		accent: '#38BDF8',
		secondary: '#EA580C',
		paperBg: '#EDE7DC',
		paperCard: '#F7F3EA',
		paperInk: '#1C1917',
		paperAccent: '#C2410C',
		highlightBg: '#FDBA74',
		transition: 'fade',
		titleFont: "'Georgia', 'Times New Roman', serif",
		vignetteScale: 1.15,
	},
};

export const getEditStyle = (id?: EditStyleId): EditStyleConfig =>
	(id && EDIT_STYLES[id]) || EDIT_STYLES.logically_hybrid;
