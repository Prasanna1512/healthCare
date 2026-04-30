import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { AgentOrchestrator } from '../agents/AgentOrchestrator.js';
import { logger } from '../utils/logger.js';

const orchestrator = new AgentOrchestrator();

const server = new McpServer({
  name: 'medchain-ai',
  version: '1.0.0',
  description: 'MedChain AI — Multi-Agent Clinical Conflict Resolver (MCP Server)'
});

// Shared Zod schemas for tool parameters
const MedicationSchema = z.object({
  name: z.string().describe('Medication name'),
  dose: z.number().optional().describe('Single dose amount'),
  unit: z.string().optional().describe('Dose unit (mg, mcg, etc.)'),
  frequency: z.string().optional().describe('Dosing frequency'),
  dailyDose: z.number().optional().describe('Total daily dose'),
  prescriber: z.string().optional().describe('Prescribing physician')
});

const ConditionSchema = z.object({
  code: z.string().optional().describe('ICD-10 code'),
  name: z.string().describe('Condition name'),
  status: z.enum(['active', 'resolved', 'suspected']).optional().default('active'),
  diagnosedDate: z.string().optional()
});

const LabResultSchema = z.object({
  test: z.string().describe('Lab test name'),
  value: z.union([z.number(), z.string()]).describe('Test value'),
  unit: z.string().optional(),
  date: z.string().optional(),
  referenceRange: z.string().optional()
});

const PatientRecordSchema = z.object({
  id: z.string().optional(),
  source: z.string().optional(),
  demographics: z.object({
    name: z.string().optional(),
    age: z.number().optional(),
    sex: z.enum(['male', 'female', 'other']).optional(),
    weight: z.number().optional(),
    height: z.number().optional(),
    ethnicity: z.string().optional()
  }).optional(),
  conditions: z.array(ConditionSchema).optional().default([]),
  medications: z.array(MedicationSchema).default([]),
  labResults: z.array(LabResultSchema).optional().default([]),
  allergies: z.array(z.string()).optional().default([])
});

// ──────────────────────────────────────────────
// Tool 1: aggregate-records
// ──────────────────────────────────────────────
server.tool(
  'aggregate-records',
  'Aggregate multiple fragmented patient records into a unified structured patient record. Handles missing fields, deduplication, and normalization.',
  {
    records: z.array(PatientRecordSchema).min(1).describe('Array of patient records to merge')
  },
  async ({ records }) => {
    try {
      const result = await orchestrator.aggregateRecords(records);
      return {
        content: [{ type: 'text', text: JSON.stringify(result.result, null, 2) }]
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: JSON.stringify({ error: error.message }) }],
        isError: true
      };
    }
  }
);

// ──────────────────────────────────────────────
// Tool 2: detect-conflicts
// ──────────────────────────────────────────────
server.tool(
  'detect-conflicts',
  'Detect drug-drug interactions, drug-condition conflicts, and dosage anomalies in a patient record. Returns list of conflicts with severity scores.',
  {
    patientRecord: PatientRecordSchema.describe('Unified patient record to analyze')
  },
  async ({ patientRecord }) => {
    try {
      const result = await orchestrator.detectConflicts(patientRecord);
      return {
        content: [{ type: 'text', text: JSON.stringify(result.result, null, 2) }]
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: JSON.stringify({ error: error.message }) }],
        isError: true
      };
    }
  }
);

// ──────────────────────────────────────────────
// Tool 3: run-clinical-debate
// ──────────────────────────────────────────────
server.tool(
  'run-clinical-debate',
  'Simulate a multi-agent clinical debate between specialist perspectives (pharmacist, specialist, generalist, patient advocate) on detected medication conflicts.',
  {
    patientRecord: PatientRecordSchema.describe('Patient record for context'),
    conflicts: z.array(z.object({
      type: z.string(),
      severity: z.string(),
      severityScore: z.number().optional(),
      drug1: z.string().optional(),
      drug2: z.string().optional(),
      condition: z.string().optional(),
      description: z.string(),
      mechanism: z.string().optional(),
      effect: z.string().optional(),
      recommendation: z.string().optional()
    })).describe('List of detected conflicts to debate')
  },
  async ({ patientRecord, conflicts }) => {
    try {
      const result = await orchestrator.runDebate(patientRecord, conflicts);
      return {
        content: [{ type: 'text', text: JSON.stringify(result.result, null, 2) }]
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: JSON.stringify({ error: error.message }) }],
        isError: true
      };
    }
  }
);

// ──────────────────────────────────────────────
// Tool 4: generate-risk-score
// ──────────────────────────────────────────────
server.tool(
  'generate-risk-score',
  'Generate a comprehensive risk score with confidence level, explanation, and action items from patient data and detected conflicts.',
  {
    patientRecord: PatientRecordSchema.describe('Patient record'),
    conflicts: z.array(z.any()).optional().describe('Detected conflicts'),
    reasoning: z.any().optional().describe('Clinical reasoning output')
  },
  async ({ patientRecord, conflicts, reasoning }) => {
    try {
      const result = await orchestrator.generateRiskScore(patientRecord, conflicts, reasoning);
      return {
        content: [{ type: 'text', text: JSON.stringify(result.result, null, 2) }]
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: JSON.stringify({ error: error.message }) }],
        isError: true
      };
    }
  }
);

// ──────────────────────────────────────────────
// Tool 5: explain-decision
// ──────────────────────────────────────────────
server.tool(
  'explain-decision',
  'Run the complete analysis pipeline and return a detailed, explainable clinical decision with full audit trail.',
  {
    patientRecord: PatientRecordSchema.describe('Patient record to analyze')
  },
  async ({ patientRecord }) => {
    try {
      const result = await orchestrator.explainDecision([patientRecord]);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }]
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: JSON.stringify({ error: error.message }) }],
        isError: true
      };
    }
  }
);

// ──────────────────────────────────────────────
// Tool 6: simulate-what-if
// ──────────────────────────────────────────────
server.tool(
  'simulate-what-if',
  'What-If Simulator: modify a medication (add, remove, or change dose) and compare the risk assessment before and after the change.',
  {
    patientRecord: PatientRecordSchema.describe('Current patient record'),
    modification: z.object({
      action: z.enum(['add', 'remove', 'modify']).describe('Type of medication change'),
      medication: MedicationSchema.describe('Medication to add, remove, or modify')
    }).describe('The medication modification to simulate')
  },
  async ({ patientRecord, modification }) => {
    try {
      const result = await orchestrator.simulateWhatIf(patientRecord, modification);
      // Return a summary rather than full pipeline data to keep response manageable
      const summary = {
        modification: result.modification,
        before: result.before,
        after: result.after,
        delta: result.delta,
        success: result.success
      };
      return {
        content: [{ type: 'text', text: JSON.stringify(summary, null, 2) }]
      };
    } catch (error) {
      return {
        content: [{ type: 'text', text: JSON.stringify({ error: error.message }) }],
        isError: true
      };
    }
  }
);

// ──────────────────────────────────────────────
// Start MCP Server
// ──────────────────────────────────────────────
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  logger.info('MCP', 'MedChain AI MCP server started on stdio transport');
}

main().catch(error => {
  logger.error('MCP', 'Failed to start MCP server', { error: error.message });
  process.exit(1);
});
