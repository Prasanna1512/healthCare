import { RecordAggregatorAgent } from './RecordAggregatorAgent.js';
import { ConflictDetectionAgent } from './ConflictDetectionAgent.js';
import { ClinicalReasoningAgent } from './ClinicalReasoningAgent.js';
import { DebateAgent } from './DebateAgent.js';
import { DecisionAgent } from './DecisionAgent.js';
import { logger } from '../utils/logger.js';

/**
 * AgentOrchestrator — Coordinates the full clinical analysis pipeline.
 * Pipeline: Aggregate → Detect Conflicts → Reason → Debate → Decide
 *
 * Also supports partial execution and what-if simulation.
 */
export class AgentOrchestrator {
  constructor() {
    this.aggregator = new RecordAggregatorAgent();
    this.conflictDetector = new ConflictDetectionAgent();
    this.reasoner = new ClinicalReasoningAgent();
    this.debater = new DebateAgent();
    this.decider = new DecisionAgent();
  }

  /**
   * Run the full pipeline from raw patient records to final decision.
   */
  async runFullPipeline(patientRecords) {
    const pipelineStart = Date.now();
    const pipelineLog = [];

    logger.audit('Orchestrator', 'pipeline_start', { recordCount: patientRecords.length || 1 });

    // Step 1: Aggregate records
    const aggregateResult = await this.aggregator.execute(patientRecords);
    pipelineLog.push(aggregateResult);
    if (aggregateResult.error) {
      return this.buildErrorResponse('Record aggregation failed', aggregateResult, pipelineLog);
    }
    const unifiedRecord = aggregateResult.result;

    // Step 2: Detect conflicts
    const conflictResult = await this.conflictDetector.execute(unifiedRecord);
    pipelineLog.push(conflictResult);
    if (conflictResult.error) {
      return this.buildErrorResponse('Conflict detection failed', conflictResult, pipelineLog);
    }

    // Step 3: Clinical reasoning
    const reasoningResult = await this.reasoner.execute({
      patientRecord: unifiedRecord,
      conflicts: conflictResult.result.conflicts
    });
    pipelineLog.push(reasoningResult);

    // Step 4: Multi-agent debate
    const debateResult = await this.debater.execute({
      patientRecord: unifiedRecord,
      conflicts: conflictResult.result.conflicts,
      reasoning: reasoningResult.result
    });
    pipelineLog.push(debateResult);

    // Step 5: Final decision
    const decisionResult = await this.decider.execute({
      patientRecord: unifiedRecord,
      conflicts: conflictResult.result,
      reasoning: reasoningResult.result,
      debate: debateResult.result
    });
    pipelineLog.push(decisionResult);

    const totalElapsed = Date.now() - pipelineStart;
    logger.audit('Orchestrator', 'pipeline_complete', { totalElapsedMs: totalElapsed });

    return {
      success: true,
      pipeline: {
        aggregation: aggregateResult.result,
        conflicts: conflictResult.result,
        reasoning: reasoningResult.result,
        debate: debateResult.result,
        decision: decisionResult.result
      },
      pipelineLog: pipelineLog.map(p => ({
        agent: p.agent,
        traceId: p.traceId,
        elapsedMs: p.elapsedMs,
        logEntries: p.logs?.length || 0
      })),
      totalElapsedMs: totalElapsed
    };
  }

  /**
   * Run only the aggregation step.
   */
  async aggregateRecords(records) {
    return this.aggregator.execute(records);
  }

  /**
   * Run only the conflict detection step on a unified record.
   */
  async detectConflicts(patientRecord) {
    return this.conflictDetector.execute(patientRecord);
  }

  /**
   * Run the clinical debate on detected conflicts.
   */
  async runDebate(patientRecord, conflicts) {
    return this.debater.execute({ patientRecord, conflicts });
  }

  /**
   * Generate risk score from conflicts.
   */
  async generateRiskScore(patientRecord, conflicts, reasoning) {
    return this.decider.execute({
      patientRecord,
      conflicts,
      reasoning,
      debate: null
    });
  }

  /**
   * Explain a decision — run full pipeline and return detailed explanation.
   */
  async explainDecision(patientRecords) {
    const result = await this.runFullPipeline(patientRecords);
    if (!result.success) return result;

    return {
      success: true,
      explanation: result.pipeline.decision.explanation,
      recommendation: result.pipeline.decision.recommendation,
      riskScore: result.pipeline.decision.riskScore,
      riskLevel: result.pipeline.decision.riskLevel,
      confidence: result.pipeline.decision.confidence,
      actionItems: result.pipeline.decision.actionItems,
      auditTrail: result.pipeline.decision.auditTrail,
      disclaimer: result.pipeline.decision.disclaimer
    };
  }

  /**
   * What-If Simulator — modify a patient's medications and re-run the pipeline.
   * Compares before and after to show impact of the change.
   */
  async simulateWhatIf(patientRecord, modification) {
    // Run pipeline on original record
    const beforeResult = await this.runFullPipeline(patientRecord);
    if (!beforeResult.success) return { success: false, error: 'Failed to analyze original record' };

    // Apply modification to create modified record
    const modifiedRecord = this.applyModification(
      JSON.parse(JSON.stringify(patientRecord)),
      modification
    );

    // Run pipeline on modified record
    const afterResult = await this.runFullPipeline(modifiedRecord);
    if (!afterResult.success) return { success: false, error: 'Failed to analyze modified record' };

    // Calculate delta
    const delta = this.calculateDelta(beforeResult.pipeline, afterResult.pipeline);

    logger.audit('Orchestrator', 'what_if_simulation', {
      modification,
      riskBefore: beforeResult.pipeline.decision.riskScore,
      riskAfter: afterResult.pipeline.decision.riskScore
    });

    return {
      success: true,
      modification,
      before: {
        riskScore: beforeResult.pipeline.decision.riskScore,
        riskLevel: beforeResult.pipeline.decision.riskLevel,
        conflictCount: beforeResult.pipeline.conflicts.summary.total,
        recommendation: beforeResult.pipeline.decision.recommendation
      },
      after: {
        riskScore: afterResult.pipeline.decision.riskScore,
        riskLevel: afterResult.pipeline.decision.riskLevel,
        conflictCount: afterResult.pipeline.conflicts.summary.total,
        recommendation: afterResult.pipeline.decision.recommendation
      },
      delta,
      fullBefore: beforeResult.pipeline,
      fullAfter: afterResult.pipeline
    };
  }

  applyModification(records, modification) {
    // Handle both single record and array
    const record = Array.isArray(records) ? records[0] : records;

    switch (modification.action) {
      case 'add':
        record.medications = record.medications || [];
        record.medications.push({
          name: modification.medication.name.toLowerCase(),
          dose: modification.medication.dose || null,
          unit: modification.medication.unit || null,
          frequency: modification.medication.frequency || null,
          dailyDose: modification.medication.dailyDose || null,
          prescriber: modification.medication.prescriber || 'What-If Simulation'
        });
        break;

      case 'remove':
        record.medications = (record.medications || []).filter(
          m => m.name.toLowerCase() !== modification.medication.name.toLowerCase()
        );
        break;

      case 'modify':
        record.medications = (record.medications || []).map(m => {
          if (m.name.toLowerCase() === modification.medication.name.toLowerCase()) {
            return { ...m, ...modification.medication, name: m.name };
          }
          return m;
        });
        break;
    }

    return Array.isArray(records) ? [record] : record;
  }

  calculateDelta(before, after) {
    const riskDelta = after.decision.riskScore - before.decision.riskScore;
    const conflictDelta = after.conflicts.summary.total - before.conflicts.summary.total;

    const resolvedConflicts = (before.conflicts.conflicts || []).filter(bc =>
      !(after.conflicts.conflicts || []).some(ac =>
        ac.drug1 === bc.drug1 && ac.drug2 === bc.drug2 && ac.type === bc.type
      )
    );

    const newConflicts = (after.conflicts.conflicts || []).filter(ac =>
      !(before.conflicts.conflicts || []).some(bc =>
        bc.drug1 === ac.drug1 && bc.drug2 === ac.drug2 && bc.type === ac.type
      )
    );

    return {
      riskScoreChange: Math.round(riskDelta * 10) / 10,
      riskDirection: riskDelta > 0 ? 'increased' : riskDelta < 0 ? 'decreased' : 'unchanged',
      conflictCountChange: conflictDelta,
      resolvedConflicts: resolvedConflicts.map(c => c.description),
      newConflicts: newConflicts.map(c => c.description),
      summary: riskDelta < -10
        ? 'Significant risk reduction — this change appears beneficial.'
        : riskDelta > 10
        ? 'Significant risk increase — this change may introduce new dangers.'
        : 'Minimal impact on overall risk profile.'
    };
  }

  buildErrorResponse(message, agentResult, pipelineLog) {
    return {
      success: false,
      error: message,
      details: agentResult.error,
      pipelineLog: pipelineLog.map(p => ({
        agent: p.agent,
        traceId: p.traceId,
        elapsedMs: p.elapsedMs,
        error: p.error || null
      }))
    };
  }
}
