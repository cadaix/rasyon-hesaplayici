/**
 * Saf TypeScript Simplex Doğrusal Programlama Çözücüsü (Minimize c^T x).
 * Tüm kısıtlar başlangıçta fizibil bazlı kanonik formda verilmelidir:
 *   A * x = b,  x >= 0,  b >= 0
 *   Her satır i için başlangıç temel değişkeni basis[i] tanımlanır (birim sütunu I).
 * Bland kuralı + iterasyon limiti ile döngü (cycling) koruması sağlar.
 */

export interface CanonicalLP {
  numVars: number;
  /** Minimize c^T x */
  c: number[];
  /** Satır sayısı = kısıt sayısı, sütun sayısı = numVars */
  A: number[][];
  /** RHS >= 0 */
  b: number[];
  /** Her satırın başlangıç temel sütun indeksi (A[i][basis[i]] === 1, diğer satırlarda 0) */
  basis: number[];
}

export interface SimplexSolution {
  optimal: boolean;
  unbounded: boolean;
  iterations: number;
  objectiveValue: number;
  x: number[];
}

const EPS = 1e-8;
const MAX_ITERATIONS = 1500;

export function solveCanonicalLP(lp: CanonicalLP): SimplexSolution {
  const m = lp.A.length;
  const n = lp.numVars;

  // Tableau: m satır + 1 maliyet satırı, n sütun + 1 RHS sütunu
  const tab: number[][] = new Array(m + 1);
  for (let i = 0; i < m; i++) {
    const row = new Array<number>(n + 1);
    for (let j = 0; j < n; j++) row[j] = lp.A[i][j];
    row[n] = Math.max(0, lp.b[i]);
    tab[i] = row;
  }

  const basis = [...lp.basis];

  // Amaç satırı: minimize c^T x  =>  reduced cost r_j = c_j - c_B^T * A_j
  // En negatif r_j girer; r_j >= -EPS ise optimal.
  const objRow = new Array<number>(n + 1).fill(0);
  for (let j = 0; j < n; j++) {
    objRow[j] = lp.c[j];
  }
  for (let i = 0; i < m; i++) {
    const cb = lp.c[basis[i]];
    if (Math.abs(cb) > EPS) {
      const r = tab[i];
      for (let j = 0; j <= n; j++) {
        objRow[j] -= cb * r[j];
      }
    }
  }
  tab[m] = objRow;

  let iterations = 0;
  let stallCount = 0;
  let useBland = false;

  while (iterations < MAX_ITERATIONS) {
    iterations++;

    // Entering variable selection
    let enterCol = -1;
    if (useBland) {
      for (let j = 0; j < n; j++) {
        if (objRow[j] < -EPS) {
          enterCol = j;
          break;
        }
      }
    } else {
      let minRc = -EPS;
      for (let j = 0; j < n; j++) {
        if (objRow[j] < minRc) {
          minRc = objRow[j];
          enterCol = j;
        }
      }
    }

    if (enterCol === -1) {
      // Optimal!
      const x = new Array<number>(n).fill(0);
      for (let i = 0; i < m; i++) {
        x[basis[i]] = Math.max(0, tab[i][n]);
      }
      return {
        optimal: true,
        unbounded: false,
        iterations,
        objectiveValue: -objRow[n],
        x,
      };
    }

    // Leaving variable selection (Minimum ratio test)
    let leaveRow = -1;
    let minRatio = Infinity;
    for (let i = 0; i < m; i++) {
      const aij = tab[i][enterCol];
      if (aij > 1e-9) {
        const ratio = tab[i][n] / aij;
        if (ratio < minRatio - 1e-11) {
          minRatio = ratio;
          leaveRow = i;
        } else if (Math.abs(ratio - minRatio) <= 1e-11 && leaveRow !== -1) {
          // Bland tie-breaking by smallest basis variable index
          if (basis[i] < basis[leaveRow]) {
            leaveRow = i;
          }
        }
      }
    }

    if (leaveRow === -1) {
      const x = new Array<number>(n).fill(0);
      for (let i = 0; i < m; i++) {
        x[basis[i]] = Math.max(0, tab[i][n]);
      }
      return {
        optimal: false,
        unbounded: true,
        iterations,
        objectiveValue: -objRow[n],
        x,
      };
    }

    // Detect degenerate pivots and switch to Bland's rule
    if (minRatio < 1e-9) {
      stallCount++;
      if (stallCount > 25) useBland = true;
    } else {
      stallCount = 0;
    }

    // Gauss-Jordan pivot
    const pRow = tab[leaveRow];
    const pivot = pRow[enterCol];
    for (let j = 0; j <= n; j++) {
      pRow[j] /= pivot;
    }
    for (let i = 0; i <= m; i++) {
      if (i === leaveRow) continue;
      const row = tab[i];
      const factor = row[enterCol];
      if (Math.abs(factor) > 1e-12) {
        for (let j = 0; j <= n; j++) {
          row[j] -= factor * pRow[j];
        }
      }
      row[enterCol] = 0;
    }
    basis[leaveRow] = enterCol;
  }

  // Max iteration fallback: return best feasible basic solution found
  const x = new Array<number>(n).fill(0);
  for (let i = 0; i < m; i++) {
    x[basis[i]] = Math.max(0, tab[i][n]);
  }
  return {
    optimal: false,
    unbounded: false,
    iterations,
    objectiveValue: -objRow[n],
    x,
  };
}
