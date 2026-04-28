/**
 * Input validation utilities for MedChain AI.
 * Validates all incoming data at system boundaries.
 */

export function validatePatientRecord(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Input must be a non-null object'], warnings: [] };
  }

  // Demographics validation
  if (!record.demographics) {
    errors.push('Missing required field: demographics');
  } else {
    if (!record.demographics.name) warnings.push('Missing patient name');
    if (record.demographics.age != null) {
      if (typeof record.demographics.age !== 'number' || record.demographics.age < 0 || record.demographics.age > 150) {
        errors.push('Invalid age: must be a number between 0 and 150');
      }
    } else {
      warnings.push('Missing patient age');
    }
    if (record.demographics.sex && !['male', 'female', 'other'].includes(record.demographics.sex.toLowerCase())) {
      warnings.push('Unrecognized sex value');
    }
  }

  // Conditions validation
  if (!record.conditions || !Array.isArray(record.conditions)) {
    warnings.push('Missing or invalid conditions array');
  } else if (record.conditions.length === 0) {
    warnings.push('Empty conditions list');
  } else {
    record.conditions.forEach((cond, i) => {
      if (!cond.name) warnings.push(`Condition at index ${i} missing name`);
    });
  }

  // Medications validation
  if (!record.medications || !Array.isArray(record.medications)) {
    errors.push('Missing required field: medications (array)');
  } else if (record.medications.length === 0) {
    warnings.push('Empty medications list');
  } else {
    record.medications.forEach((med, i) => {
      if (!med.name) errors.push(`Medication at index ${i} missing name`);
      if (med.dailyDose != null && (typeof med.dailyDose !== 'number' || med.dailyDose < 0)) {
        errors.push(`Medication "${med.name || i}" has invalid dailyDose`);
      }
    });
  }

  // Lab results validation (optional but checked if present)
  if (record.labResults && !Array.isArray(record.labResults)) {
    warnings.push('labResults should be an array');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}

export function validatePatientRecords(records) {
  if (!Array.isArray(records)) {
    return { valid: false, errors: ['Input must be an array of patient records'], warnings: [] };
  }
  if (records.length === 0) {
    return { valid: false, errors: ['At least one patient record is required'], warnings: [] };
  }

  const allErrors = [];
  const allWarnings = [];

  records.forEach((record, i) => {
    const result = validatePatientRecord(record);
    result.errors.forEach(e => allErrors.push(`Record ${i}: ${e}`));
    result.warnings.forEach(w => allWarnings.push(`Record ${i}: ${w}`));
  });

  return { valid: allErrors.length === 0, errors: allErrors, warnings: allWarnings };
}

export function validateWhatIfParams(params) {
  const errors = [];

  if (!params || typeof params !== 'object') {
    return { valid: false, errors: ['Input must be a non-null object'] };
  }
  if (!params.patientRecord) {
    errors.push('Missing required field: patientRecord');
  }
  if (!params.modification) {
    errors.push('Missing required field: modification');
  } else {
    const validActions = ['add', 'remove', 'modify'];
    if (!validActions.includes(params.modification.action)) {
      errors.push(`modification.action must be one of: ${validActions.join(', ')}`);
    }
    if (!params.modification.medication) {
      errors.push('modification.medication is required');
    }
  }

  return { valid: errors.length === 0, errors };
}

export function sanitizeString(str) {
  if (typeof str !== 'string') return str;
  return str.replace(/[<>]/g, '').trim().substring(0, 1000);
}
