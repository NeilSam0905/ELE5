export interface PlantingRow {
  id: string;
  date: string;
  site: string;
  region: string;
  ecosystem: string;
  speciesGroup: string;
  species: string;
  planted: number;
  hectares: number;
  volunteers: number;
  volunteerHours: number;
  partnerType: string;
  seedlingCost: number;
  sitePrepCost: number;
  auditId: string | null;
  auditDate: string | null;
  surviving: number | null;
  lossCause: string | null;
  manager: string;
  nursery: 'Yes' | 'No';
}

export interface EnrichedRow extends PlantingRow {
  year: number;
  month: number;
  isDrySeason: boolean;
  isAudited: boolean;
  totalCost: number;
}

export const REGIONS = [
  'Central Luzon',
  'CALABARZON',
  'Bicol',
  'Eastern Visayas',
  'Northern Mindanao',
  'Caraga',
] as const;

export const YEARS = [2022, 2023, 2024, 2025] as const;
