// Starting data: your TKIET CSBS Sem-I subjects.
// A small helper builds each unit or topic so the data stays short and tidy.

function mk(id, title, formula, imp, notes, topics) {
  return {
    id, title, formula: formula || '', imp: !!imp, notes: notes || '',
    photos: [], pdfs: [], comments: [],
    topics: topics || []
  };
}
// a sub-topic is the same thing without its own topics
function tp(id, title, formula, imp, notes) {
  const t = mk(id, title, formula, imp, notes);
  delete t.topics;
  return t;
}

const DEFAULT_SYLLABUS = [
  {
    id: 'PSC', code: 'PSC', name: 'Physics for Computing Science', color: '#00f0ff',
    units: [
      mk('psc-u1', 'Unit 1: Quantum Mechanics', 'Eₙ = n²h² / 8mL²', true,
        'Wave-particle duality, de Broglie wavelength λ = h/p, Heisenberg Uncertainty Principle Δx·Δp ≥ ħ/2, Schrödinger wave equation.', [
          tp('psc-u1-t1', 'de Broglie Matter Waves', 'λ = h / mv', true, 'Every moving particle exhibits wave properties.'),
          tp('psc-u1-t2', '1D Infinite Potential Box', 'ψₙ(x) = √(2/L) sin(nπx/L)', true, 'Discrete energy eigenvalues for confined particles.')
        ]),
      mk('psc-u2', 'Unit 2: Semiconductor Physics', 'n · p = nᵢ²', true, 'Fermi-Dirac statistics, Hall Effect & carrier density.'),
      mk('psc-u3', 'Unit 3: Lasers & Optical Fibers', 'NA = √(n₁² - n₂²)', false, 'Population inversion, He-Ne laser, acceptance angle.'),
      mk('psc-u4', 'Unit 4: Crystallography', '2d sinθ = nλ', false, 'Miller indices (hkl), Bragg X-ray diffraction.'),
      mk('psc-u5', 'Unit 5: Electromagnetism', '∇ × E = -∂B/∂t', false, 'Maxwell\u2019s 4 equations & EM wave propagation.'),
      mk('psc-u6', 'Unit 6: Quantum Computing', '|ψ⟩ = α|0⟩ + β|1⟩', true, 'Qubits, superposition, Hadamard & CNOT gates.')
    ]
  },
  {
    id: 'FCS', code: 'FCS', name: 'Fundamentals of Computer Science', color: '#a855f7',
    units: [
      mk('fcs-u1', 'Unit 1: Algorithms & Flowcharts', 'O(1) < O(log n) < O(n)', true,
        'Pseudocode, flowchart symbols, binary/octal/hex conversions & 2\u2019s complement.', [
          tp('fcs-u1-t1', '2\u2019s Complement Representation', '~N + 1', true, 'Signed integer arithmetic in C.')
        ]),
      mk('fcs-u2', 'Unit 2: C Control Structures', 'for(init; cond; step)', false, 'Operators, if-else, switch, loops, break & continue.'),
      mk('fcs-u3', 'Unit 3: Arrays & Strings', 'addr = Base + i * sizeof(T)', true, '1D/2D arrays and string.h functions.'),
      mk('fcs-u4', 'Unit 4: Functions & Recursion', 'T(n) = T(n-1) + O(1)', true, 'Recursion stack frames & storage classes.'),
      mk('fcs-u5', 'Unit 5: Pointers & Dynamic Memory', 'int *p = malloc(n * sizeof(int))', true, 'Pointer arithmetic, malloc, calloc, realloc, free.'),
      mk('fcs-u6', 'Unit 6: Structures & File I/O', 'FILE *fp = fopen("a.txt","r")', false, 'struct vs union & file handling.')
    ]
  },
  {
    id: 'BEE', code: 'BEE', name: 'Basic Electrical Engineering', color: '#10b981',
    units: [
      mk('bee-u1', 'Unit 1: DC Circuits & Theorems', 'V_th = V_oc, R_th = V_oc/I_sc', true, 'KCL, KVL, Superposition, Thevenin & Norton theorems.'),
      mk('bee-u2', 'Unit 2: Single-Phase AC Circuits', 'Z = R + j(X_L - X_C)', true, 'RMS values, phasors, RLC series resonance.'),
      mk('bee-u3', 'Unit 3: Three-Phase AC Systems', 'P = √3 · V_L · I_L · cosφ', false, 'Star & Delta connections.'),
      mk('bee-u4', 'Unit 4: Single-Phase Transformers', 'E = 4.44 · f · N · Φₘ', true, 'EMF equation, efficiency & OC/SC tests.'),
      mk('bee-u5', 'Unit 5: Electrical Machines & Safety', 'N_s = 120f / P', false, 'DC motors, induction motor slip, MCB & earthing.')
    ]
  },
  {
    id: 'BCV', code: 'BCV', name: 'Business Communication & Value Science', color: '#f59e0b',
    units: [
      mk('bcv-u1', 'Unit 1: Essentials of Communication', '7 Cs of Communication', false, 'Clear, Concise, Concrete, Correct, Coherent, Complete, Courteous.'),
      mk('bcv-u2', 'Unit 2: Verbal & Non-Verbal Skills', 'Kinesics + Proxemics', false, 'Body language & active listening.'),
      mk('bcv-u3', 'Unit 3: Business Writing & Emails', 'AIDA Writing Model', true, 'Formal emails, reports & proposals.'),
      mk('bcv-u4', 'Unit 4: Presentations & Interviews', 'STAR Method', true, 'Situation, Task, Action, Result.'),
      mk('bcv-u5', 'Unit 5: Human Values & Ethics', 'Integrity + Empathy', false, 'Professional ethics & teamwork.'),
      mk('bcv-u6', 'Unit 6: Corporate Etiquette', 'Cross-Cultural Synergy', false, 'Workplace etiquette & negotiation.')
    ]
  },
  {
    id: 'SPC', code: 'SPC', name: 'Statistics, Probability & Calculus', color: '#38bdf8',
    units: [
      mk('spc-u1', 'Unit 1: Differential Calculus', 'Taylor: f(a) + f′(a)(x-a) + ...', true, 'Mean Value Theorems & Taylor series.'),
      mk('spc-u2', 'Unit 2: Integral Calculus', '∬_R f(x,y) dA', false, 'Beta & Gamma functions, double integrals.'),
      mk('spc-u3', 'Unit 3: Descriptive Statistics', 'σ² = Σ(xᵢ - μ)² / N', false, 'Mean, variance, skewness & kurtosis.'),
      mk('spc-u4', 'Unit 4: Probability & Bayes Theorem', 'P(A|B) = P(B|A)P(A) / P(B)', true, 'Conditional probability & random variables.'),
      mk('spc-u5', 'Unit 5: Probability Distributions', 'P(X=k) = e⁻λ λᵏ / k!', true, 'Binomial, Poisson & Normal distributions.'),
      mk('spc-u6', 'Unit 6: Curve Fitting & Correlation', 'r = Cov(X,Y) / (σ_x · σ_y)', false, 'Least squares regression & Pearson correlation.')
    ]
  },
  {
    id: 'DM', code: 'DM', name: 'Discrete Mathematics', color: '#f43f5e',
    units: [
      mk('dm-u1', 'Unit 1: Propositional & Predicate Logic', 'p → q ≡ ¬p ∨ q', true, 'Truth tables, tautologies, quantifiers ∀ & ∃.'),
      mk('dm-u2', 'Unit 2: Sets, Relations & Functions', '|A ∪ B| = |A| + |B| - |A ∩ B|', false, 'POSET, Hasse diagrams & equivalence relations.'),
      mk('dm-u3', 'Unit 3: Combinatorics & Recurrence', 'C(n,r) = n! / r!(n-r)!', true, 'Pigeonhole principle & linear recurrences.'),
      mk('dm-u4', 'Unit 4: Graph Theory', 'V - E + F = 2', true, 'Euler/Hamilton paths, planar graphs & Dijkstra.'),
      mk('dm-u5', 'Unit 5: Trees & Algebraic Structures', 'Edges = n - 1', false, 'MST (Kruskal/Prim), Groups & Boolean Algebra.')
    ]
  }
];

// One sample tree so Tree Studio is not empty the first time.
const DEFAULT_CUSTOM_TREES = [
  {
    id: 'tree-fcs-ch1',
    name: 'FCS Unit-1 Revision Tree',
    nodes: [
      { id: 'n-root', parentId: null, x: 50, y: 150, shape: 'box', title: 'FCS Unit 1: Algorithms', formula: 'Time vs Space', imp: true, notes: 'Core C programming foundations.', photos: [], pdfs: [], comments: [] },
      { id: 'n-1', parentId: 'n-root', x: 310, y: 60, shape: 'circle', title: 'Flowcharts', formula: 'Start → End', imp: false, notes: 'Decision diamond & process box.', photos: [], pdfs: [], comments: [] },
      { id: 'n-2', parentId: 'n-root', x: 310, y: 240, shape: 'box', title: 'Number Systems', formula: '(1010)₂ = (10)₁₀', imp: true, notes: 'Binary, Octal & Hex conversions.', photos: [], pdfs: [], comments: [] }
    ]
  }
];
