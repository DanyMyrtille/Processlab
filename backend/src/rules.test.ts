import { describe,it,expect } from 'vitest';
import { RuleError } from './rules';

describe('ProcessLab business rules',()=>{
  it('exposes a structured rule error for validation failures',()=>{
    const error=new RuleError(422,'PHASE_VALIDATION_REJECTED',['RG05','RG06']);
    expect(error.status).toBe(422);
    expect(error.details).toEqual(['RG05','RG06']);
  });
});
