import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { BaseAgent } from './BaseAgent.js';
import { assessDataCompleteness, calculateConfidence } from '../utils/scoring.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * ClinicalReasoningAgent — Analyzes whether a treatment plan is logically valid.
 * Uses rule-based reasoning with contextual scoring.
 */
export class ClinicalReasoningAgent extends BaseAgent {
  constructor() {
    super('ClinicalReasoningAgent');
  }

  async process(input) {
    const { patientRecord, conflicts } = input;

    const analyses = [];

    // 1. Assess treatment appropriateness
    const appropriateness = this.assessTreatmentAppropriateness(patientRecord);
    analyses.push(appropriateness);

    // 2. Evaluate polypharmacy risk
    const polypharmacy = this.evaluatePolypharmacy(patientRecord);
    analyses.push(polypharmacy);

    // 3. Check lab-medication alignment
    const labAlignment = this.checkLabMedicationAlignment(patientRecord);
    analyses.push(labAlignment);

    // 4. Evaluate conflict severity in context
    const contextualRisk = this.evaluateConflictContext(patientRecord, conflicts || []);
    analyses.push(contextualRisk);

    // Calculate overall confidence
    const dataCompleteness = assessDataCompleteness(patientRecord);
    const rulesCoverage = this.estimateRulesCoverage(patientRecord, conflicts);
    const conflictClarity = conflicts?.length > 0 ? 0.85 : 0.95;
    const confidence = calculateConfidence(dataCompleteness, rulesCoverage, conflictClarity);

    const overallValid = analyses.every(a => a.valid !== false);
    const criticalFindings = analyses.flatMap(a => a.findings?.filter(f => f.level === 'critical') || []);

    this.log('reasoning_complete', {
      analysisCount: analyses.length,
      overallValid,
      criticalFindings: criticalFindings.length,
      confidence
    });

    return {
      overallValid,
      confidence,
      analyses,
      summary: this.generateSummary(analyses, confidence, patientRecord),
      criticalFindings
    };
  }

  assessTreatmentAppropriateness(record) {
    const findings = [];
    const conditions = (record.conditions || []).map(c => c.name?.toLowerCase());
    const meds = (record.medications || []).map(m => m.name?.toLowerCase());

    // Check if conditions have appropriate medications
    const conditionTreatments = {
      'type_2_diabetes': ['metformin', 'insulin_glargine', 'pioglitazone', 'glipizide', 'sitagliptin'],
      'hypertension': ['lisinopril', 'enalapril', 'losartan', 'amlodipine', 'metoprolol', 'hydrochlorothiazide'],
      'atrial_fibrillation': ['warfarin', 'rivaroxaban', 'apixaban', 'dabigatran', 'digoxin', 'amiodarone', 'metoprolol'],
      'heart_failure': ['lisinopril', 'enalapril', 'carvedilol', 'metoprolol', 'spironolactone', 'furosemide', 'digoxin'],
      'hyperlipidemia': ['atorvastatin', 'simvastatin', 'rosuvastatin', 'pravastatin'],
      'major_depressive_disorder': ['sertraline', 'fluoxetine', 'citalopram', 'escitalopram', 'paroxetine'],
      'gastroesophageal_reflux': ['omeprazole', 'pantoprazole', 'lansoprazole', 'esomeprazole']
    };

    for (const condition of conditions) {
      const expectedMeds = conditionTreatments[condition];
      if (!expectedMeds) continue;

      const hasTreatment = expectedMeds.some(em => meds.includes(em));
      if (!hasTreatment) {
        findings.push({
          level: 'info',
          message: `No recognized treatment found for ${condition}`,
          detail: `Expected one of: ${expectedMeds.slice(0, 3).join(', ')}...`
        });
      }
    }

    // Check for medications without matching conditions
    const allTreatedConditions = Object.keys(conditionTreatments);
    for (const med of meds) {
      const treatsConditions = allTreatedConditions.filter(cond =>
        conditionTreatments[cond].includes(med)
      );
      if (treatsConditions.length > 0) {
        const hasMatchingCondition = treatsConditions.some(tc => conditions.includes(tc));
        if (!hasMatchingCondition) {
          findings.push({
            level: 'warning',
            message: `${med} prescribed but no matching condition documented`,
            detail: `${med} typically treats: ${treatsConditions.join(', ')}`
          });
        }
      }
    }

    return {
      analysis: 'treatment_appropriateness',
      valid: !findings.some(f => f.level === 'critical'),
      findings
    };
  }

  evaluatePolypharmacy(record) {
    const findings = [];
    const medCount = record.medications?.length || 0;

    if (medCount >= 10) {
      findings.push({
        level: 'critical',
        message: `Severe polypharmacy: ${medCount} concurrent medications`,
        detail: 'Patients on 10+ medications have exponentially higher risk of adverse drug events, falls, cognitive decline, and non-adherence. Comprehensive medication review strongly recommended.'
      });
    } else if (medCount >= 5) {
      findings.push({
        level: 'warning',
        message: `Polypharmacy: ${medCount} concurrent medications`,
        detail: 'Consider deprescribing review to identify medications that can be discontinued or consolidated.'
      });
    }

    // Check for multiple prescribers (coordination risk)
    const prescribers = new Set(
      (record.medications || []).map(m => m.prescriber).filter(Boolean)
    );
    if (prescribers.size >= 3) {
      findings.push({
        level: 'warning',
        message: `${prescribers.size} different prescribers detected`,
        detail: `Prescribers: ${[...prescribers].join(', ')}. Multiple prescribers increases risk of uncoordinated care and undetected interactions.`
      });
    }

    return {
      analysis: 'polypharmacy_assessment',
      valid: !findings.some(f => f.level === 'critical'),
      medicationCount: medCount,
      prescriberCount: prescribers.size,
      findings
    };
  }

  checkLabMedicationAlignment(record) {
    const findings = [];
    const labs = {};
    for (const lab of (record.labResults || [])) {
      labs[lab.test?.toLowerCase()] = lab;
    }
    const meds = (record.medications || []).map(m => m.name?.toLowerCase());

    // INR check for warfarin patients
    if (meds.includes('warfarin') && labs['inr']) {
      const inr = parseFloat(labs['inr'].value);
      if (!isNaN(inr)) {
        if (inr > 3.5) {
          findings.push({
            level: 'critical',
            message: `INR elevated at ${inr} (target 2.0-3.0) while on warfarin`,
            detail: 'Supratherapeutic INR significantly increases bleeding risk. Consider holding warfarin dose and rechecking INR in 24-48 hours.'
          });
        } else if (inr > 3.0) {
          findings.push({
            level: 'warning',
            message: `INR slightly elevated at ${inr} (target 2.0-3.0)`,
            detail: 'Consider warfarin dose reduction.'
          });
        }
      }
    }

    // eGFR check for renally-cleared drugs
    const renalDrugs = ['metformin', 'digoxin', 'lithium', 'gabapentin'];
    if (labs['egfr']) {
      const egfr = parseFloat(labs['egfr'].value);
      if (!isNaN(egfr) && egfr < 45) {
        const affectedDrugs = meds.filter(m => renalDrugs.includes(m));
        if (affectedDrugs.length > 0) {
          findings.push({
            level: egfr < 30 ? 'critical' : 'warning',
            message: `Reduced renal function (eGFR ${egfr}) with renally-cleared medications: ${affectedDrugs.join(', ')}`,
            detail: 'Dose adjustment or discontinuation may be required.'
          });
        }
      }
    }

    // Potassium check for drugs affecting K+
    const kDrugs = ['lisinopril', 'enalapril', 'ramipril', 'spironolactone', 'eplerenone', 'losartan', 'valsartan'];
    if (labs['potassium']) {
      const k = parseFloat(labs['potassium'].value);
      if (!isNaN(k) && k > 5.0) {
        const affectedDrugs = meds.filter(m => kDrugs.includes(m));
        if (affectedDrugs.length > 0) {
          findings.push({
            level: k > 5.5 ? 'critical' : 'warning',
            message: `Hyperkalemia (K+ ${k} mEq/L) with potassium-elevating medications: ${affectedDrugs.join(', ')}`,
            detail: 'Consider reducing or stopping potassium-sparing agents. Check ECG for cardiac effects.'
          });
        }
      }
    }

    // Digoxin level check
    if (meds.includes('digoxin') && labs['digoxin_level']) {
      const level = parseFloat(labs['digoxin_level'].value);
      if (!isNaN(level) && level > 2.0) {
        findings.push({
          level: 'critical',
          message: `Digoxin level toxic at ${level} ng/mL (target 0.5-2.0)`,
          detail: 'Hold digoxin, check potassium and renal function. Consider Digibind if symptomatic.'
        });
      }
    }

    // HbA1c alignment
    if (labs['hba1c']) {
      const hba1c = parseFloat(labs['hba1c'].value);
      if (!isNaN(hba1c) && hba1c > 9.0 && meds.includes('metformin')) {
        findings.push({
          level: 'warning',
          message: `HbA1c ${hba1c}% despite metformin therapy`,
          detail: 'Consider intensifying glucose-lowering therapy or adding second agent.'
        });
      }
    }

    return {
      analysis: 'lab_medication_alignment',
      valid: !findings.some(f => f.level === 'critical'),
      findings
    };
  }

  evaluateConflictContext(record, conflicts) {
    const findings = [];
    const age = record.demographics?.age;

    // Age-based risk amplification
    if (age && age >= 75 && conflicts.length > 0) {
      findings.push({
        level: 'warning',
        message: `Patient age ${age} amplifies risk of all detected conflicts`,
        detail: 'Elderly patients have reduced hepatic/renal clearance, increased sensitivity to drugs, and higher risk of adverse events. Consider conservative dosing for all medications.'
      });
    }

    // Multiple conflict interaction
    if (conflicts.length >= 3) {
      findings.push({
        level: 'warning',
        message: `${conflicts.length} concurrent conflicts create compounding risk`,
        detail: 'Multiple simultaneous drug conflicts can interact in unpredictable ways. Individual risk assessment may underestimate true danger.'
      });
    }

    return {
      analysis: 'conflict_context',
      valid: !findings.some(f => f.level === 'critical'),
      findings
    };
  }

  estimateRulesCoverage(record, conflicts) {
    const meds = (record.medications || []).length;
    if (meds === 0) return 1.0;
    // Estimate what fraction of medications are in our knowledge base
    const knownMeds = (record.medications || []).filter(m => {
      const name = m.name?.toLowerCase();
      const allKnownDrugs = Object.values(drugInteractionsClasses()).flat();
      return allKnownDrugs.includes(name);
    }).length;
    return Math.min(1.0, knownMeds / meds);
  }

  generateSummary(analyses, confidence, record) {
    const allFindings = analyses.flatMap(a => a.findings || []);
    const criticalCount = allFindings.filter(f => f.level === 'critical').length;
    const warningCount = allFindings.filter(f => f.level === 'warning').length;

    const patientName = record.demographics?.name || 'Unknown';

    if (criticalCount > 0) {
      return `URGENT: ${criticalCount} critical finding(s) detected for ${patientName}. ` +
        `${warningCount} additional warning(s). Immediate clinical review required. ` +
        `Analysis confidence: ${Math.round(confidence * 100)}%.`;
    }
    if (warningCount > 0) {
      return `${warningCount} warning(s) detected for ${patientName}. ` +
        `Treatment plan review recommended. Analysis confidence: ${Math.round(confidence * 100)}%.`;
    }
    return `No significant concerns detected for ${patientName}. ` +
      `Treatment plan appears appropriate. Analysis confidence: ${Math.round(confidence * 100)}%.`;
  }
}

// Helper to get all known drug names
function drugInteractionsClasses() {
  try {
    const data = JSON.parse(readFileSync(join(__dirname, '..', 'data', 'drug-interactions.json'), 'utf-8'));
    return data.drugClasses;
  } catch {
    return {};
  }
}

