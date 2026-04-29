import { BaseAgent } from './BaseAgent.js';

/**
 * RecordAggregatorAgent — Merges fragmented patient records into a unified view.
 * Handles missing fields, deduplication, normalization, and conflict resolution.
 */
export class RecordAggregatorAgent extends BaseAgent {
  constructor() {
    super('RecordAggregatorAgent');
  }

  async process(input) {
    const records = Array.isArray(input) ? input : [input];
    this.log('aggregating', { recordCount: records.length });

    if (records.length === 1) {
      return this.normalizeRecord(records[0]);
    }

    return this.mergeRecords(records);
  }

  mergeRecords(records) {
    const merged = {
      id: records[0]?.id || `MERGED-${Date.now()}`,
      sources: records.map(r => r.source || 'unknown'),
      demographics: this.mergeDemographics(records),
      conditions: this.mergeConditions(records),
      medications: this.mergeMedications(records),
      labResults: this.mergeLabResults(records),
      allergies: this.mergeAllergies(records),
      dataQuality: {}
    };

    merged.dataQuality = this.assessQuality(merged);
    this.log('merged', { sources: merged.sources, quality: merged.dataQuality });
    return merged;
  }

  normalizeRecord(record) {
    const normalized = {
      id: record.id || `PT-${Date.now()}`,
      sources: [record.source || 'unknown'],
      demographics: this.normalizeDemographics(record.demographics || {}),
      conditions: this.normalizeConditions(record.conditions || []),
      medications: this.normalizeMedications(record.medications || []),
      labResults: this.normalizeLabResults(record.labResults || []),
      allergies: this.normalizeAllergies(record.allergies),
      dataQuality: {}
    };

    normalized.dataQuality = this.assessQuality(normalized);
    this.log('normalized', { quality: normalized.dataQuality });
    return normalized;
  }

  mergeDemographics(records) {
    const demo = {};
    const fields = ['name', 'age', 'sex', 'weight', 'height', 'ethnicity'];

    for (const field of fields) {
      // Take the first non-null value across records
      for (const record of records) {
        const val = record.demographics?.[field];
        if (val != null && val !== '') {
          demo[field] = val;
          break;
        }
      }
    }

    return this.normalizeDemographics(demo);
  }

  normalizeDemographics(demo) {
    return {
      name: demo.name || 'Unknown Patient',
      age: demo.age ?? null,
      sex: demo.sex ? demo.sex.toLowerCase() : null,
      weight: demo.weight ?? null,
      height: demo.height ?? null,
      ethnicity: demo.ethnicity || null
    };
  }

  mergeConditions(records) {
    const conditionMap = new Map();

    for (const record of records) {
      for (const cond of (record.conditions || [])) {
        const key = (cond.name || cond.code || '').toLowerCase().replace(/\s+/g, '_');
        if (!key) continue;

        if (!conditionMap.has(key)) {
          conditionMap.set(key, { ...cond, name: key });
        } else {
          // Merge: prefer 'active' status over 'resolved', keep earliest diagnosis date
          const existing = conditionMap.get(key);
          if (cond.status === 'active') existing.status = 'active';
          if (cond.diagnosedDate && (!existing.diagnosedDate || cond.diagnosedDate < existing.diagnosedDate)) {
            existing.diagnosedDate = cond.diagnosedDate;
          }
        }
      }
    }

    return this.normalizeConditions([...conditionMap.values()]);
  }

  normalizeConditions(conditions) {
    return conditions.map(c => ({
      code: c.code || null,
      name: (c.name || 'unknown').toLowerCase().replace(/\s+/g, '_'),
      status: c.status || 'active',
      diagnosedDate: c.diagnosedDate || null
    }));
  }

  mergeMedications(records) {
    const medMap = new Map();

    for (const record of records) {
      for (const med of (record.medications || [])) {
        const key = (med.name || '').toLowerCase().trim();
        if (!key || key === 'unknown_medication') continue;

        if (!medMap.has(key)) {
          medMap.set(key, { ...med, name: key });
        } else {
          // If dose differs between sources, keep the most recent or most complete
          const existing = medMap.get(key);
          if (med.dailyDose != null && existing.dailyDose == null) {
            Object.assign(existing, med, { name: key });
          }
        }
      }
    }

    return this.normalizeMedications([...medMap.values()]);
  }

  normalizeMedications(meds) {
    return meds.map(m => ({
      name: (m.name || 'unknown').toLowerCase().trim(),
      dose: m.dose ?? null,
      unit: m.unit || null,
      frequency: m.frequency || null,
      dailyDose: m.dailyDose ?? null,
      prescriber: m.prescriber || null
    }));
  }

  mergeLabResults(records) {
    const labMap = new Map();

    for (const record of records) {
      for (const lab of (record.labResults || [])) {
        const key = (lab.test || '').toLowerCase();
        if (!key) continue;

        // Keep the most recent result for each test
        if (!labMap.has(key) || (lab.date && lab.date > (labMap.get(key).date || ''))) {
          labMap.set(key, lab);
        }
      }
    }

    return this.normalizeLabResults([...labMap.values()]);
  }

  normalizeLabResults(labs) {
    return labs.map(l => ({
      test: (l.test || '').toLowerCase(),
      value: l.value ?? null,
      unit: l.unit || '',
      date: l.date || null,
      referenceRange: l.referenceRange || null
    }));
  }

  mergeAllergies(records) {
    const allAllergies = new Set();
    for (const record of records) {
      if (Array.isArray(record.allergies)) {
        record.allergies.forEach(a => allAllergies.add(a.toLowerCase()));
      }
    }
    return [...allAllergies];
  }

  normalizeAllergies(allergies) {
    if (!Array.isArray(allergies)) return [];
    return allergies.map(a => a.toLowerCase());
  }

  assessQuality(record) {
    const issues = [];
    let completenessScore = 1.0;

    if (!record.demographics?.age) { issues.push('Missing age'); completenessScore -= 0.1; }
    if (!record.demographics?.weight) { issues.push('Missing weight'); completenessScore -= 0.05; }
    if (!record.demographics?.sex) { issues.push('Missing sex'); completenessScore -= 0.05; }
    if (!record.conditions?.length) { issues.push('No conditions listed'); completenessScore -= 0.15; }
    if (!record.medications?.length) { issues.push('No medications listed'); completenessScore -= 0.15; }
    if (!record.labResults?.length) { issues.push('No lab results'); completenessScore -= 0.1; }

    const medsWithMissingDose = record.medications?.filter(m => m.dailyDose == null) || [];
    if (medsWithMissingDose.length > 0) {
      issues.push(`${medsWithMissingDose.length} medication(s) missing daily dose`);
      completenessScore -= 0.05 * medsWithMissingDose.length;
    }

    return {
      completenessScore: Math.max(0, Math.round(completenessScore * 100) / 100),
      issues,
      recordCount: record.sources?.length || 1
    };
  }
}
