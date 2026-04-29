import { BaseAgent } from './BaseAgent.js';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Load knowledge bases at module level (immutable reference data)
const drugInteractions = JSON.parse(readFileSync(join(__dirname, '..', 'data', 'drug-interactions.json'), 'utf-8'));
const conditionConflicts = JSON.parse(readFileSync(join(__dirname, '..', 'data', 'condition-conflicts.json'), 'utf-8'));
const dosageRanges = JSON.parse(readFileSync(join(__dirname, '..', 'data', 'dosage-ranges.json'), 'utf-8'));

/**
 * ConflictDetectionAgent — Detects drug-drug interactions, drug-condition
 * conflicts, and dosage anomalies using rule-based knowledge base matching.
 */
export class ConflictDetectionAgent extends BaseAgent {
  constructor() {
    super('ConflictDetectionAgent');
  }

  async process(input) {
    const record = input;
    const conflicts = [];

    this.log('scanning', {
      medicationCount: record.medications?.length || 0,
      conditionCount: record.conditions?.length || 0
    });

    // 1. Drug-Drug Interactions
    const drugConflicts = this.detectDrugDrugInteractions(record.medications || []);
    conflicts.push(...drugConflicts);
    this.log('drug_drug_scan_complete', { found: drugConflicts.length });

    // 2. Drug-Condition Conflicts
    const condConflicts = this.detectDrugConditionConflicts(
      record.medications || [],
      record.conditions || []
    );
    conflicts.push(...condConflicts);
    this.log('drug_condition_scan_complete', { found: condConflicts.length });

    // 3. Dosage Anomalies
    const dosageConflicts = this.detectDosageAnomalies(record.medications || []);
    conflicts.push(...dosageConflicts);
    this.log('dosage_scan_complete', { found: dosageConflicts.length });

    // 4. Duplicate Therapy Detection
    const dupeConflicts = this.detectDuplicateTherapy(record.medications || []);
    conflicts.push(...dupeConflicts);
    this.log('duplicate_scan_complete', { found: dupeConflicts.length });

    // Sort by severity score descending
    conflicts.sort((a, b) => (b.severityScore || 0) - (a.severityScore || 0));

    return {
      conflicts,
      summary: {
        total: conflicts.length,
        critical: conflicts.filter(c => c.severity === 'critical').length,
        high: conflicts.filter(c => c.severity === 'high').length,
        moderate: conflicts.filter(c => c.severity === 'moderate').length,
        low: conflicts.filter(c => c.severity === 'low').length
      }
    };
  }

  detectDrugDrugInteractions(medications) {
    const conflicts = [];
    const medNames = medications.map(m => m.name.toLowerCase());

    // Check individual drug interactions
    for (const interaction of drugInteractions.interactions) {
      const d1 = interaction.drug1.toLowerCase();
      const d2 = interaction.drug2.toLowerCase();

      if (medNames.includes(d1) && medNames.includes(d2)) {
        conflicts.push({
          type: 'drug-drug',
          severity: interaction.severity,
          severityScore: interaction.severityScore,
          drug1: d1,
          drug2: d2,
          description: `Interaction between ${d1} and ${d2}`,
          mechanism: interaction.mechanism,
          effect: interaction.effect,
          recommendation: interaction.recommendation,
          evidence: interaction.evidence || null
        });
      }
    }

    // Check class-level interactions
    for (const classInt of drugInteractions.classInteractions) {
      const class1Drugs = drugInteractions.drugClasses[classInt.class1] || [];
      const class2Drugs = drugInteractions.drugClasses[classInt.class2] || [];

      const matchedDrug1 = medNames.find(m => class1Drugs.includes(m));
      const matchedDrug2 = medNames.find(m => class2Drugs.includes(m));

      if (matchedDrug1 && matchedDrug2) {
        // Skip if already caught by specific drug interaction
        const alreadyCaught = conflicts.some(c =>
          (c.drug1 === matchedDrug1 && c.drug2 === matchedDrug2) ||
          (c.drug1 === matchedDrug2 && c.drug2 === matchedDrug1)
        );
        if (alreadyCaught) continue;

        conflicts.push({
          type: 'drug-drug',
          severity: classInt.severity,
          severityScore: classInt.severityScore,
          drug1: matchedDrug1,
          drug2: matchedDrug2,
          drugClass1: classInt.class1,
          drugClass2: classInt.class2,
          description: `Class interaction: ${classInt.class1} (${matchedDrug1}) + ${classInt.class2} (${matchedDrug2})`,
          mechanism: classInt.mechanism,
          effect: classInt.effect,
          recommendation: classInt.recommendation
        });
      }
    }

    return conflicts;
  }

  detectDrugConditionConflicts(medications, conditions) {
    const conflicts = [];
    const medNames = medications.map(m => m.name.toLowerCase());
    const condNames = conditions.map(c => c.name.toLowerCase().replace(/\s+/g, '_'));

    for (const conflict of conditionConflicts.conflicts) {
      const drugMatch = medNames.includes(conflict.drug.toLowerCase());
      const classMatch = conflict.drugClass
        ? medNames.some(m => (drugInteractions.drugClasses[conflict.drugClass] || []).includes(m))
        : false;

      if (!drugMatch && !classMatch) continue;

      const matchedDrug = drugMatch
        ? conflict.drug.toLowerCase()
        : medNames.find(m => (drugInteractions.drugClasses[conflict.drugClass] || []).includes(m));

      // Check condition and aliases
      const conditionMatch = condNames.includes(conflict.condition.toLowerCase()) ||
        (conflict.conditionAliases || []).some(alias =>
          condNames.some(cn => cn.includes(alias.toLowerCase().replace(/\s+/g, '_')))
        );

      if (conditionMatch) {
        // Deduplicate: skip if same drug+condition pair already recorded
        const alreadyCaught = conflicts.some(c =>
          c.drug1 === matchedDrug && c.condition === conflict.condition
        );
        if (alreadyCaught) continue;

        conflicts.push({
          type: 'drug-condition',
          severity: conflict.severity,
          severityScore: conflict.severityScore,
          drug1: matchedDrug,
          condition: conflict.condition,
          description: `${matchedDrug} contraindicated with ${conflict.condition}`,
          mechanism: conflict.mechanism,
          effect: conflict.effect,
          recommendation: conflict.recommendation
        });
      }
    }

    return conflicts;
  }

  detectDosageAnomalies(medications) {
    const conflicts = [];

    for (const med of medications) {
      const name = med.name.toLowerCase();
      const range = dosageRanges.ranges[name];

      if (!range || med.dailyDose == null) continue;

      if (med.dailyDose > range.max) {
        const overagePercent = Math.round(((med.dailyDose - range.max) / range.max) * 100);
        const severity = overagePercent > 100 ? 'high' : overagePercent > 50 ? 'moderate' : 'low';
        const severityScore = overagePercent > 100 ? 8 : overagePercent > 50 ? 5 : 3;

        conflicts.push({
          type: 'dosage-anomaly',
          severity,
          severityScore,
          drug1: name,
          description: `${name} dose ${med.dailyDose}${range.unit.split('/')[0]} exceeds maximum ${range.max}${range.unit.split('/')[0]} (${overagePercent}% over)`,
          currentDose: med.dailyDose,
          maxDose: range.max,
          unit: range.unit,
          recommendation: `Reduce ${name} to maximum recommended dose of ${range.max} ${range.unit}. ${range.notes || ''}`
        });
      } else if (med.dailyDose < range.min) {
        conflicts.push({
          type: 'dosage-anomaly',
          severity: 'low',
          severityScore: 2,
          drug1: name,
          description: `${name} dose ${med.dailyDose}${range.unit.split('/')[0]} is below minimum therapeutic dose ${range.min}${range.unit.split('/')[0]}`,
          currentDose: med.dailyDose,
          minDose: range.min,
          unit: range.unit,
          recommendation: `Consider increasing ${name} to at least ${range.min} ${range.unit} for therapeutic effect. ${range.notes || ''}`
        });
      }
    }

    return conflicts;
  }

  detectDuplicateTherapy(medications) {
    const conflicts = [];
    const medNames = medications.map(m => m.name.toLowerCase());

    // Check for multiple drugs from the same class
    for (const [className, drugs] of Object.entries(drugInteractions.drugClasses)) {
      const matches = medNames.filter(m => drugs.includes(m));
      if (matches.length > 1) {
        conflicts.push({
          type: 'duplicate-therapy',
          severity: 'moderate',
          severityScore: 4,
          drug1: matches[0],
          drug2: matches[1],
          drugClass: className,
          description: `Duplicate ${className} therapy: ${matches.join(', ')}`,
          recommendation: `Review need for multiple ${className}. Consider consolidating to a single agent to reduce side effect burden and improve adherence.`
        });
      }
    }

    return conflicts;
  }
}
