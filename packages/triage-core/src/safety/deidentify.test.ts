import { describe, expect, it } from 'vitest';
import { deidentify } from './deidentify';

describe('deidentify', () => {
  it('removes names, dates, phone numbers, emails, ids and addresses', () => {
    const r = deidentify(
      'Frau Anna Schmidt, born 03.04.1950, tel +49 170 1234567, anna@example.org, MRN 4482913, lives Hauptstraße 12. Patient name is John Doe.',
    );
    expect(r.text).toBe('[name], born [date], tel [phone], [email], [id], lives [address]. [name].');
    expect(r.redactions).toEqual({ name: 2, date: 1, phone: 1, email: 1, 'id-number': 1, address: 1 });
    expect(r.count).toBe(7);
  });

  it('removes insurance-number style ids and ISO dates', () => {
    expect(deidentify('KVNR A123456789 seen 2026-12-01').text).toBe('[id] seen [date]');
  });

  it('keeps clinical numbers intact', () => {
    const text = '58 y/o, BP 120/80, HR 112, SpO2 88%, temp 38.4, GCS 14, pain 7/10, RR 22';
    expect(deidentify(text)).toEqual({ text, redactions: {}, count: 0 });
  });
});
