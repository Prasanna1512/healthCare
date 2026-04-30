import { Router } from 'express';
import { AgentOrchestrator } from '../agents/AgentOrchestrator.js';
import { validatePatientRecord, validatePatientRecords, validateWhatIfParams } from '../utils/validator.js';
import { logger } from '../utils/logger.js';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const orchestrator = new AgentOrchestrator();

// Load sample data for convenience
const syntheticPatients = JSON.parse(
  readFileSync(join(__dirname, '..', 'data', 'synthetic-patients.json'), 'utf-8')
);

const router = Router();

/**
 * POST /api/aggregate-records
 * Aggregate multiple patient records into a unified view.
 */
router.post('/aggregate-records', async (req, res) => {
  try {
    const { records } = req.body;
    const validation = validatePatientRecords(records || []);

    if (!validation.valid) {
      return res.status(400).json({
        error: 'Validation failed',
        details: validation.errors,
        warnings: validation.warnings
      });
    }

    const result = await orchestrator.aggregateRecords(records);
    if (result.error) {
      return res.status(500).json({ error: result.error });
    }

    res.json({
      success: true,
      data: result.result,
      metadata: { agent: result.agent, traceId: result.traceId, elapsedMs: result.elapsedMs },
      warnings: validation.warnings
    });
  } catch (error) {
    logger.error('API', '/aggregate-records failed', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/detect-conflicts
 * Detect drug-drug interactions, drug-condition conflicts, and dosage anomalies.
 */
router.post('/detect-conflicts', async (req, res) => {
  try {
    const { patientRecord } = req.body;
    const validation = validatePatientRecord(patientRecord);

    if (!validation.valid) {
      return res.status(400).json({
        error: 'Validation failed',
        details: validation.errors,
        warnings: validation.warnings
      });
    }

    const result = await orchestrator.detectConflicts(patientRecord);
    if (result.error) {
      return res.status(500).json({ error: result.error });
    }

    res.json({
      success: true,
      data: result.result,
      metadata: { agent: result.agent, traceId: result.traceId, elapsedMs: result.elapsedMs },
      warnings: validation.warnings
    });
  } catch (error) {
    logger.error('API', '/detect-conflicts failed', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/run-clinical-debate
 * Simulate multi-agent clinical debate on detected conflicts.
 */
router.post('/run-clinical-debate', async (req, res) => {
  try {
    const { patientRecord, conflicts } = req.body;

    if (!patientRecord) {
      return res.status(400).json({ error: 'patientRecord is required' });
    }
    if (!conflicts || !Array.isArray(conflicts)) {
      return res.status(400).json({ error: 'conflicts array is required' });
    }

    const result = await orchestrator.runDebate(patientRecord, conflicts);
    if (result.error) {
      return res.status(500).json({ error: result.error });
    }

    res.json({
      success: true,
      data: result.result,
      metadata: { agent: result.agent, traceId: result.traceId, elapsedMs: result.elapsedMs }
    });
  } catch (error) {
    logger.error('API', '/run-clinical-debate failed', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/generate-risk-score
 * Generate risk score from conflicts and patient data.
 */
router.post('/generate-risk-score', async (req, res) => {
  try {
    const { patientRecord, conflicts, reasoning } = req.body;

    if (!patientRecord) {
      return res.status(400).json({ error: 'patientRecord is required' });
    }

    const result = await orchestrator.generateRiskScore(patientRecord, conflicts, reasoning);
    if (result.error) {
      return res.status(500).json({ error: result.error });
    }

    res.json({
      success: true,
      data: result.result,
      metadata: { agent: result.agent, traceId: result.traceId, elapsedMs: result.elapsedMs }
    });
  } catch (error) {
    logger.error('API', '/generate-risk-score failed', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/explain-decision
 * Run full pipeline and return detailed explanation.
 */
router.post('/explain-decision', async (req, res) => {
  try {
    const { patientRecords, patientRecord } = req.body;
    const records = patientRecords || (patientRecord ? [patientRecord] : null);

    if (!records) {
      return res.status(400).json({ error: 'patientRecords or patientRecord is required' });
    }

    const result = await orchestrator.explainDecision(records);
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('API', '/explain-decision failed', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/simulate-what-if
 * Simulate medication changes and compare risk outcomes.
 */
router.post('/simulate-what-if', async (req, res) => {
  try {
    const { patientRecord, modification } = req.body;
    const validation = validateWhatIfParams(req.body);

    if (!validation.valid) {
      return res.status(400).json({ error: 'Validation failed', details: validation.errors });
    }

    const result = await orchestrator.simulateWhatIf(patientRecord, modification);
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('API', '/simulate-what-if failed', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/full-pipeline
 * Run the complete analysis pipeline on patient record(s).
 */
router.post('/full-pipeline', async (req, res) => {
  try {
    const { patientRecords, patientRecord } = req.body;
    const records = patientRecords || (patientRecord ? [patientRecord] : null);

    if (!records) {
      return res.status(400).json({ error: 'patientRecords or patientRecord is required' });
    }

    const result = await orchestrator.runFullPipeline(records);
    res.json({ success: true, data: result });
  } catch (error) {
    logger.error('API', '/full-pipeline failed', { error: error.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/sample-patients
 * Return available synthetic patient data for demo.
 */
router.get('/sample-patients', (req, res) => {
  res.json({
    success: true,
    data: syntheticPatients.map(p => ({
      id: p.id,
      name: p.demographics?.name,
      age: p.demographics?.age,
      conditions: p.conditions?.length || 0,
      medications: p.medications?.length || 0,
      notes: p.notes
    })),
    count: syntheticPatients.length
  });
});

/**
 * GET /api/sample-patients/:id
 * Return a specific synthetic patient record.
 */
router.get('/sample-patients/:id', (req, res) => {
  const patient = syntheticPatients.find(p => p.id === req.params.id);
  if (!patient) {
    return res.status(404).json({ error: 'Patient not found' });
  }
  res.json({ success: true, data: patient });
});

/**
 * GET /api/health
 * Health check endpoint.
 */
router.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'MedChain AI',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    disclaimer: 'SYNTHETIC DATA ONLY — NOT MEDICAL ADVICE'
  });
});

export default router;
