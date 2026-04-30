import { BaseAgent } from './BaseAgent.js';
import { calculateRiskScore, assessDataCompleteness, calculateConfidence } from '../utils/scoring.js';

/**
 * DecisionAgent — Synthesizes all agent outputs into a final clinical decision.
 * Produces a recommendation, risk score, explanation, and complete audit trail.
 */
export class DecisionAgent extends BaseAgent {
  constructor() {
    super('DecisionAgent');
  }

  async process(input) {
    const { patientRecord, conflicts, reasoning, debate } = input;

    // Calculate risk score from conflicts
    const risk = calculateRiskScore(conflicts?.conflicts || conflicts || []);

    // Assess data quality
    const dataCompleteness = assessDataCompleteness(patientRecord);

    // Calculate confidence from available data
    const rulesCoverage = this.estimateRulesCoverage(patientRecord);
    const conflictClarity = this.assessConflictClarity(conflicts);
    const confidence = calculateConfidence(dataCompleteness, rulesCoverage, conflictClarity);

    // Generate decision components
    const recommendation = this.generateRecommendation(risk, conflicts, reasoning, debate, patientRecord);
    const explanation = this.generateExplanation(risk, conflicts, reasoning, debate, patientRecord);
    const actionItems = this.generateActionItems(conflicts, reasoning, risk);
    const auditTrail = this.buildAuditTrail(input, risk, recommendation);

    this.log('decision_complete', {
      riskScore: risk.score,
      riskLevel: risk.level,
      confidence,
      actionItemCount: actionItems.length
    });

    return {
      patientId: patientRecord.id || 'unknown',
      patientName: patientRecord.demographics?.name || 'Unknown Patient',
      recommendation: recommendation.text,
      urgency: recommendation.urgency,
      riskScore: risk.score,
      riskLevel: risk.level,
      confidence,
      explanation,
      actionItems,
      riskFactors: risk.factors,
      dataQuality: {
        completeness: dataCompleteness,
        warnings: patientRecord.dataQuality?.issues || []
      },
      auditTrail,
      disclaimer: 'DISCLAIMER: This analysis uses SYNTHETIC DATA only and is NOT medical advice. All outputs are for demonstration and educational purposes. Always consult qualified healthcare professionals for medical decisions.'
    };
  }

  generateRecommendation(risk, conflicts, reasoning, debate, record) {
    const conflictList = conflicts?.conflicts || conflicts || [];
    const criticalConflicts = conflictList.filter(c => c.severity === 'critical');
    const highConflicts = conflictList.filter(c => c.severity === 'high');

    if (criticalConflicts.length > 0) {
      return {
        text: `IMMEDIATE ACTION REQUIRED: ${criticalConflicts.length} critical safety issue(s) detected for ${record.demographics?.name || 'patient'}. ` +
          `${criticalConflicts.map(c => c.description).join('; ')}. ` +
          `Urgent medication review and potential discontinuation needed.`,
        urgency: 'immediate'
      };
    }

    if (highConflicts.length > 0 || risk.score >= 50) {
      return {
        text: `PRIORITY REVIEW NEEDED: ${highConflicts.length} high-severity conflict(s) detected. ` +
          `Risk score ${risk.score}/100 (${risk.level}). ` +
          `${debate?.consensus || 'Clinical team review recommended to assess risk-benefit balance.'}`,
        urgency: 'urgent'
      };
    }

    if (risk.score >= 25) {
      return {
        text: `MONITORING RECOMMENDED: ${conflictList.length} conflict(s) with moderate overall risk (${risk.score}/100). ` +
          `Enhanced monitoring and periodic reassessment advised.`,
        urgency: 'routine'
      };
    }

    return {
      text: `LOW RISK: Treatment plan appears appropriate for ${record.demographics?.name || 'patient'}. ` +
        `${conflictList.length === 0 ? 'No conflicts detected.' : `${conflictList.length} minor issue(s) noted — standard monitoring sufficient.`}`,
      urgency: 'routine'
    };
  }

  generateExplanation(risk, conflicts, reasoning, debate, record) {
    const conflictList = conflicts?.conflicts || conflicts || [];
    const patientName = record.demographics?.name || 'the patient';
    const sections = [];

    // Patient summary
    sections.push(`**Patient Summary**: ${patientName}, ${record.demographics?.age || '?'}-year-old ${record.demographics?.sex || 'patient'}, ` +
      `with ${record.conditions?.length || 0} active condition(s) on ${record.medications?.length || 0} medication(s).`);

    // Conflict overview
    if (conflictList.length > 0) {
      sections.push(`**Conflicts Found**: ${conflictList.length} issue(s) identified:`);
      for (const conflict of conflictList.slice(0, 5)) {
        const icon = conflict.severity === 'critical' ? '🔴' : conflict.severity === 'high' ? '🟠' : '🟡';
        sections.push(`  ${icon} ${conflict.description} (${conflict.severity})`);
      }
      if (conflictList.length > 5) {
        sections.push(`  ... and ${conflictList.length - 5} more`);
      }
    } else {
      sections.push('**Conflicts Found**: None identified in current analysis.');
    }

    // Clinical reasoning summary
    if (reasoning?.summary) {
      sections.push(`**Clinical Analysis**: ${reasoning.summary}`);
    }

    // Debate outcome
    if (debate?.consensus) {
      sections.push(`**Multi-Agent Consensus**: ${debate.consensus}`);
    }

    // Risk explanation
    sections.push(`**Risk Assessment**: Score ${risk.score}/100 (${risk.level.toUpperCase()}). ` +
      `Based on ${risk.conflictCount} conflict(s) weighted by severity and type.`);

    // WHY explanation (mandatory)
    sections.push(this.explainWhy(risk, conflictList, record));

    return sections.join('\n\n');
  }

  explainWhy(risk, conflicts, record) {
    const reasons = [];

    if (risk.score === 0) {
      return '**Why this assessment**: No drug-drug interactions, drug-condition conflicts, or dosage anomalies were detected in the current medication list against our clinical knowledge base.';
    }

    reasons.push('**Why this assessment**:');

    for (const factor of risk.factors.slice(0, 4)) {
      reasons.push(`- ${factor.source}: severity ${factor.severity}/10 (weight ${factor.weight}x)`);
    }

    if (record.demographics?.age >= 75) {
      reasons.push('- Advanced age (≥75) increases vulnerability to adverse drug events');
    }

    if ((record.medications?.length || 0) >= 5) {
      reasons.push(`- Polypharmacy (${record.medications.length} medications) compounds interaction risk`);
    }

    return reasons.join('\n');
  }

  generateActionItems(conflicts, reasoning, risk) {
    const items = [];
    const conflictList = conflicts?.conflicts || conflicts || [];

    // Action items from conflicts
    for (const conflict of conflictList) {
      if (conflict.severity === 'critical' || conflict.severity === 'high') {
        items.push({
          priority: conflict.severity === 'critical' ? 1 : 2,
          action: conflict.recommendation || `Review ${conflict.drug1} in current regimen`,
          reason: conflict.description,
          urgency: conflict.severity === 'critical' ? 'immediate' : '24-48 hours'
        });
      }
    }

    // Action items from reasoning
    if (reasoning?.criticalFindings) {
      for (const finding of reasoning.criticalFindings) {
        items.push({
          priority: 1,
          action: finding.detail || finding.message,
          reason: finding.message,
          urgency: 'immediate'
        });
      }
    }

    // General action items based on risk
    if (risk.level === 'high' || risk.level === 'critical') {
      items.push({
        priority: 2,
        action: 'Schedule comprehensive medication reconciliation',
        reason: `Overall risk level: ${risk.level}`,
        urgency: 'within 1 week'
      });
    }

    // Sort by priority
    items.sort((a, b) => a.priority - b.priority);
    return items;
  }

  buildAuditTrail(input, risk, recommendation) {
    return [
      {
        step: 'record_aggregation',
        agent: 'RecordAggregatorAgent',
        timestamp: new Date().toISOString(),
        summary: `Processed ${input.patientRecord?.sources?.length || 1} source(s), quality score: ${input.patientRecord?.dataQuality?.completenessScore || 'N/A'}`
      },
      {
        step: 'conflict_detection',
        agent: 'ConflictDetectionAgent',
        timestamp: new Date().toISOString(),
        summary: `Found ${(input.conflicts?.conflicts || input.conflicts || []).length} conflict(s)`
      },
      {
        step: 'clinical_reasoning',
        agent: 'ClinicalReasoningAgent',
        timestamp: new Date().toISOString(),
        summary: input.reasoning?.summary || 'Reasoning analysis completed'
      },
      {
        step: 'multi_agent_debate',
        agent: 'DebateAgent',
        timestamp: new Date().toISOString(),
        summary: input.debate?.consensus || 'No debate required (no conflicts)'
      },
      {
        step: 'final_decision',
        agent: 'DecisionAgent',
        timestamp: new Date().toISOString(),
        summary: `Risk: ${risk.score}/100 (${risk.level}), Urgency: ${recommendation.urgency}`
      }
    ];
  }

  estimateRulesCoverage(record) {
    const medCount = record.medications?.length || 0;
    if (medCount === 0) return 1.0;
    // Heuristic: our knowledge base covers common medications well
    return Math.min(1.0, 0.6 + (medCount <= 5 ? 0.3 : 0.1));
  }

  assessConflictClarity(conflicts) {
    const conflictList = conflicts?.conflicts || conflicts || [];
    if (conflictList.length === 0) return 0.95;
    // Higher severity conflicts are more clearly defined in our rules
    const avgSeverity = conflictList.reduce((sum, c) => sum + (c.severityScore || 5), 0) / conflictList.length;
    return Math.min(1.0, avgSeverity / 10);
  }
}
