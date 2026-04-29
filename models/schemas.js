/**
 * JSON Schemas for all MedChain AI endpoints.
 * Used for both documentation and runtime validation.
 */

export const PatientRecordSchema = {
  type: 'object',
  required: ['demographics', 'medications'],
  properties: {
    id: { type: 'string' },
    source: { type: 'string' },
    demographics: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        age: { type: 'number', minimum: 0, maximum: 150 },
        sex: { type: 'string', enum: ['male', 'female', 'other'] },
        weight: { type: ['number', 'null'], description: 'Weight in kg' },
        height: { type: ['number', 'null'], description: 'Height in cm' },
        ethnicity: { type: 'string' }
      }
    },
    conditions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          code: { type: ['string', 'null'], description: 'ICD-10 code' },
          name: { type: 'string' },
          status: { type: 'string', enum: ['active', 'resolved', 'suspected'] },
          diagnosedDate: { type: ['string', 'null'] }
        }
      }
    },
    medications: {
      type: 'array',
      items: {
        type: 'object',
        required: ['name'],
        properties: {
          name: { type: 'string' },
          dose: { type: ['number', 'null'] },
          unit: { type: ['string', 'null'] },
          frequency: { type: ['string', 'null'] },
          dailyDose: { type: ['number', 'null'] },
          prescriber: { type: ['string', 'null'] }
        }
      }
    },
    labResults: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          test: { type: 'string' },
          value: { type: ['number', 'string'] },
          unit: { type: 'string' },
          date: { type: 'string' },
          referenceRange: { type: 'string' }
        }
      }
    },
    allergies: { type: ['array', 'null'], items: { type: 'string' } }
  }
};

export const AggregateRequestSchema = {
  type: 'object',
  required: ['records'],
  properties: {
    records: {
      type: 'array',
      minItems: 1,
      items: PatientRecordSchema,
      description: 'Array of patient records from various sources to merge'
    }
  }
};

export const ConflictDetectionRequestSchema = {
  type: 'object',
  required: ['patientRecord'],
  properties: {
    patientRecord: PatientRecordSchema
  }
};

export const DebateRequestSchema = {
  type: 'object',
  required: ['patientRecord', 'conflicts'],
  properties: {
    patientRecord: PatientRecordSchema,
    conflicts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string' },
          severity: { type: 'string' },
          severityScore: { type: 'number' },
          description: { type: 'string' }
        }
      }
    }
  }
};

export const RiskScoreRequestSchema = {
  type: 'object',
  required: ['conflicts'],
  properties: {
    conflicts: { type: 'array' },
    patientRecord: PatientRecordSchema,
    reasoning: { type: 'object' }
  }
};

export const WhatIfRequestSchema = {
  type: 'object',
  required: ['patientRecord', 'modification'],
  properties: {
    patientRecord: PatientRecordSchema,
    modification: {
      type: 'object',
      required: ['action', 'medication'],
      properties: {
        action: { type: 'string', enum: ['add', 'remove', 'modify'] },
        medication: {
          type: 'object',
          required: ['name'],
          properties: {
            name: { type: 'string' },
            dose: { type: 'number' },
            unit: { type: 'string' },
            frequency: { type: 'string' },
            dailyDose: { type: 'number' }
          }
        }
      }
    }
  }
};

export const ConflictResponseSchema = {
  type: 'object',
  properties: {
    type: { type: 'string', enum: ['drug-drug', 'drug-condition', 'dosage-anomaly', 'duplicate-therapy'] },
    severity: { type: 'string', enum: ['critical', 'high', 'moderate', 'low', 'info'] },
    severityScore: { type: 'number', minimum: 1, maximum: 10 },
    drug1: { type: 'string' },
    drug2: { type: 'string' },
    description: { type: 'string' },
    mechanism: { type: 'string' },
    recommendation: { type: 'string' },
    evidence: { type: 'string' }
  }
};

export const DecisionResponseSchema = {
  type: 'object',
  properties: {
    recommendation: { type: 'string' },
    riskScore: { type: 'number' },
    riskLevel: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
    confidence: { type: 'number', minimum: 0, maximum: 1 },
    explanation: { type: 'string' },
    actionItems: { type: 'array', items: { type: 'string' } },
    auditTrail: { type: 'array' },
    disclaimer: { type: 'string' }
  }
};
