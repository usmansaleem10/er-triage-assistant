export const BRANDS = [
  { id: 'clinical', label: 'Clinical' },
  { id: 'teal', label: 'Teal' },
  { id: 'plum', label: 'Plum' },
] as const;

export type BrandId = (typeof BRANDS)[number]['id'];
