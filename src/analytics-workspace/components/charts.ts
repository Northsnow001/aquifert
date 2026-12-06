import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Filler, Tooltip, Legend } from 'chart.js'
import annotationPlugin from 'chartjs-plugin-annotation'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Filler, Tooltip, Legend, annotationPlugin)

export { Line, Bar, Doughnut, Bubble } from 'react-chartjs-2'

export const chartFont = { family: "'Segoe UI', system-ui, sans-serif", size: 11 }

export const chartGrid = {
  color: () => typeof document !== 'undefined' && document.querySelector('.aq-workspace.dark') ? '#33434f' : '#e5eaf0',
  drawBorder: false,
}

export function applyChartTheme(theme: 'light' | 'dark') {
  ChartJS.defaults.color = theme === 'dark' ? '#b8c4cc' : '#59636e'
  ChartJS.defaults.borderColor = theme === 'dark' ? '#33434f' : '#e5eaf0'
}

export const noLegend = { display: false }
