/**
 * Risk Scoring Engine for MedChain AI
 * Aggregates conflict severities into an overall risk assessment.
 * Uses RMS-based aggregation to properly penalize multiple high-severity conflicts.
 */

const RISK_THRESHOLDS = { LOW: 25, MEDIUM: 50, HIGH: 75 };

export function calculateRiskScore(conflicts) {
  if (!conflicts || conflicts.length === 0) {
    return { score: 0, level: 'low', factors: [], conflictCount: 0 };
  }

  const factors = conflicts.map(c => ({
    source: c.description || `${c.type}: ${c.drug1 || c.drug || '?'}`,
    severity: c.severityScore ?? severityToScore(c.severity),
    weight: getTypeWeight(c.type)
  }));

  // RMS aggregation penalizes multiple high-severity conflicts more than simple average
  const weightedScores = factors.map(f => f.severity * f.weight);
  const sumOfSquares = weightedScores.reduce((sum, s) => sum + s * s, 0);
  const rms = Math.sqrt(sumOfSquares / weightedScores.length);

  // Scale to 0-100 range
  let score = Math.min(100, rms * 10);

  // Polypharmacy multiplier — multiple simultaneous conflicts compound risk
  if (conflicts.length >= 4) score = Math.min(100, score * 1.15);
  else if (conflicts.length >= 3) score = Math.min(100, score * 1.1);

  // Critical severity override — any critical conflict floors risk at 70
  if (conflicts.some(c => (c.severity === 'critical' || c.severityScore >= 9))) {
    score = Math.max(score, 70);
  }

  const level = scoreToLevel(score);
  return {
    score: Math.round(score * 10) / 10,
    level,
    factors,
    conflictCount: conflicts.length
  };
}

export function calculateConfidence(dataCompleteness, rulesCoverage, conflictClarity) {
  // Weighted combination of three confidence dimensions
  const weights = { data: 0.4, rules: 0.35, clarity: 0.25 };
  const score = (
    dataCompleteness * weights.data +
    rulesCoverage * weights.rules +
    conflictClarity * weights.clarity
  );
  return Math.round(score * 100) / 100;
}

export function assessDataCompleteness(record) {
  const requiredFields = ['demographics', 'conditions', 'medications'];
  const optionalFields = ['labResults', 'allergies', 'vitalSigns'];
  const demographicFields = ['name', 'age', 'sex', 'weight'];

  let present = 0;
  let total = 0;

  // Check top-level required fields
  for (const field of requiredFields) {
    total++;
    if (record[field] && (Array.isArray(record[field]) ? record[field].length > 0 : Object.keys(record[field]).length > 0)) {
      present++;
    }
  }

  // Check optional fields
  for (const field of optionalFields) {
    total++;
    if (record[field] && (Array.isArray(record[field]) ? record[field].length > 0 : true)) {
      present++;
    }
  }

  // Check demographic completeness
  if (record.demographics) {
    for (const field of demographicFields) {
      total++;
      if (record.demographics[field] != null) present++;
    }
  }

  // Check medication completeness
  if (record.medications && Array.isArray(record.medications)) {
    for (const med of record.medications) {
      total += 3;
      if (med.name && med.name !== 'unknown_medication') present++;
      if (med.dailyDose != null) present++;
      if (med.frequency) present++;
    }
  }

  return total > 0 ? Math.round((present / total) * 100) / 100 : 0;
}

function severityToScore(severity) {
  const map = { critical: 10, high: 8, moderate: 5, low: 2, info: 1 };
  return map[severity?.toLowerCase()] ?? 3;
}

function getTypeWeight(type) {
  const weights = {
    'drug-drug': 1.0,
    'drug-condition': 1.2,
    'dosage-anomaly': 0.8,
    'duplicate-therapy': 0.6,
    'missing-data': 0.3
  };
  return weights[type] ?? 1.0;
}

function scoreToLevel(score) {
  if (score <= RISK_THRESHOLDS.LOW) return 'low';
  if (score <= RISK_THRESHOLDS.MEDIUM) return 'medium';
  if (score <= RISK_THRESHOLDS.HIGH) return 'high';
  return 'critical';
}
