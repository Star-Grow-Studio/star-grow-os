import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';

let registered = false;

/**
 * Registra una sola vez los elementos de Chart.js que usa la aplicación.
 *
 * El registro es explícito (tree-shaking): una gráfica nueva que necesite otro
 * controlador debe añadirlo aquí, no importar el bundle completo.
 */
export function registerCharts(): void {
  if (registered) {
    return;
  }

  Chart.register(
    LineController,
    BarController,
    DoughnutController,
    LineElement,
    BarElement,
    PointElement,
    ArcElement,
    CategoryScale,
    LinearScale,
    Filler,
    Tooltip,
    Legend,
  );
  registered = true;
}
