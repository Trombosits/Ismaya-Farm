import {
  ACQUISITION_LABELS,
  ACTIVE_LABELS,
  LIVESTOCK_STATUS_LABELS,
  normalizeLabel,
  REPRODUCTION_LABELS,
  SEX_LABELS,
} from "./labels";
import type {
  ImportIssue,
  RawCsvRow,
  ValidationSummary,
} from "./types";

export interface SpeciesLookup {
  code: string;
  name: string;
}

export interface BreedLookup {
  speciesCode: string;
  code: string | null;
  name: string;
}

export interface FeedTypeLookup {
  name: string;
}

export interface CategoryLookup {
  name: string;
}

export interface ProductLookup {
  sku: string | null;
  name: string;
}

export interface LivestockLookup {
  tag_code: string;
  sex: string;
}

export interface BatchLookup {
  batch_code: string;
}

export interface ImportLookups {
  species: SpeciesLookup[];
  breeds: BreedLookup[];
  feedTypes: FeedTypeLookup[];
  productCategories: CategoryLookup[];
  purchaseCategories: CategoryLookup[];
  products: ProductLookup[];
  livestock: LivestockLookup[];
  batches: BatchLookup[];
}

export const EMPTY_LOOKUPS: ImportLookups = {
  species: [],
  breeds: [],
  feedTypes: [],
  productCategories: [],
  purchaseCategories: [],
  products: [],
  livestock: [],
  batches: [],
};

export interface SpeciesImportRow {
  row: number;
  code: string;
  name: string;
  reproduction_types: "LAY_EGG" | "GIVE_BIRTH" | null;
}

export interface BreedImportRow {
  row: number;
  species_code: string;
  species_name: string;
  code: string;
  name: string;
}

export interface FeedTypeImportRow {
  row: number;
  name: string;
  unit: string;
  minimum_stock: number;
  is_active: boolean;
}

export interface CategoryImportRow {
  row: number;
  name: string;
  is_active: boolean;
}

export interface ProductImportRow {
  row: number;
  category: string;
  sku: string;
  name: string;
  unit: string;
  selling_price: number;
  is_active: boolean;
}

export interface LivestockImportRow {
  row: number;
  tag_code: string;
  species_code: string;
  breed_code: string | null;
  breed_name: string | null;
  sex: "male" | "female";
  birth_date: string | null;
  acquisition_date: string | null;
  acquisition_type: "born" | "purchased" | "gift" | null;
  status: "active" | "sold" | "dead" | "transferred";
  mother_tag: string | null;
  father_tag: string | null;
  notes: string | null;
}

export interface BatchImportRow {
  row: number;
  batch_code: string;
  species_code: string;
  breed_code: string | null;
  breed_name: string | null;
  quantity: number;
  acquisition_date: string;
  acquisition_type: "born" | "purchased" | "gift";
  status: "active" | "sold" | "dead" | "transferred";
  notes: string | null;
}

export interface MapResult<T> {
  data: T[];
  issues: ImportIssue[];
  skipped: number;
}

class RowError extends Error {
  constructor(
    public readonly column: string,
    message: string,
  ) {
    super(message);
    this.name = "RowError";
  }
}

function fail(column: string, message: string): never {
  throw new RowError(column, message);
}

function cell(row: RawCsvRow, key: string): string {
  return String(row[key] ?? "").trim();
}

function requireText(
  row: RawCsvRow,
  key: string,
  label: string,
  max: number,
): string {
  const value = cell(row, key);
  if (!value) fail(key, `${label} wajib diisi.`);
  if (value.length > max) {
    fail(key, `${label} maksimal ${max} karakter.`);
  }
  return value;
}

function optionalText(
  row: RawCsvRow,
  key: string,
  max: number,
): string | null {
  const value = cell(row, key);
  if (!value) return null;
  if (value.length > max) {
    fail(key, `Nilai maksimal ${max} karakter.`);
  }
  return value;
}

function requireCode(
  row: RawCsvRow,
  key: string,
  label: string,
  max = 20,
): string {
  const value = requireText(row, key, label, max);
  if (!/^[A-Za-z0-9-]+$/.test(value)) {
    fail(key, `${label} hanya boleh huruf, angka, dan tanda hubung.`);
  }
  return value.toUpperCase();
}

function parseDate(
  row: RawCsvRow,
  key: string,
  label: string,
  required: true,
): string;
function parseDate(
  row: RawCsvRow,
  key: string,
  label: string,
  required: false,
): string | null;
function parseDate(
  row: RawCsvRow,
  key: string,
  label: string,
  required: boolean,
): string | null {
  const value = cell(row, key);
  if (!value) {
    if (required) fail(key, `${label} wajib diisi.`);
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    fail(key, `${label} harus berformat YYYY-MM-DD.`);
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    fail(key, `${label} tidak valid.`);
  }
  return value;
}

function parseNumber(
  row: RawCsvRow,
  key: string,
  label: string,
  options: { required?: boolean; fallback?: number } = {},
): number {
  const value = cell(row, key);
  if (!value) {
    if (options.required) fail(key, `${label} wajib diisi.`);
    return options.fallback ?? 0;
  }
  if (!/^\d+(\.\d+)?$/.test(value)) {
    fail(key, `${label} harus berupa angka non-negatif (titik desimal).`);
  }
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) {
    fail(key, `${label} tidak valid.`);
  }
  return number;
}

function parseInteger(
  row: RawCsvRow,
  key: string,
  label: string,
  options: { required?: boolean; fallback?: number } = {},
): number {
  const value = cell(row, key);
  if (!value) {
    if (options.required) fail(key, `${label} wajib diisi.`);
    return options.fallback ?? 0;
  }
  if (!/^\d+$/.test(value)) {
    fail(key, `${label} harus berupa bilangan bulat non-negatif.`);
  }
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 0) {
    fail(key, `${label} tidak valid.`);
  }
  return number;
}

function parseBoolean(
  row: RawCsvRow,
  key: string,
  label: string,
  fallback: boolean,
): boolean {
  const value = cell(row, key);
  if (!value) return fallback;
  const parsed = ACTIVE_LABELS[normalizeLabel(value)];
  if (parsed === undefined) {
    fail(key, `${label} harus Aktif atau Nonaktif.`);
  }
  return parsed;
}

function parseEnum<T extends string>(
  row: RawCsvRow,
  key: string,
  label: string,
  map: Record<string, T>,
  required: true,
): T;
function parseEnum<T extends string>(
  row: RawCsvRow,
  key: string,
  label: string,
  map: Record<string, T>,
  required: false,
): T | null;
function parseEnum<T extends string>(
  row: RawCsvRow,
  key: string,
  label: string,
  map: Record<string, T>,
  required: boolean,
): T | null {
  const value = cell(row, key);
  if (!value) {
    if (required) fail(key, `${label} wajib diisi.`);
    return null;
  }
  const parsed = map[normalizeLabel(value)];
  if (!parsed) {
    fail(key, `${label} tidak valid: "${value}".`);
  }
  return parsed;
}

function resolveSpecies(
  row: RawCsvRow,
  codeKey: string,
  nameKey: string,
  lookups: ImportLookups,
): SpeciesLookup {
  const code = cell(row, codeKey).toUpperCase();
  if (code) {
    const match = lookups.species.find(
      (entry) => entry.code.toUpperCase() === code,
    );
    if (!match) {
      fail(codeKey, `Jenis ternak dengan kode "${code}" tidak ditemukan.`);
    }
    return match;
  }

  const name = cell(row, nameKey);
  if (!name) fail(codeKey, "Kode jenis ternak wajib diisi.");
  const matches = lookups.species.filter(
    (entry) => entry.name.toLowerCase() === name.toLowerCase(),
  );
  if (matches.length === 0) {
    fail(nameKey, `Jenis ternak "${name}" tidak ditemukan.`);
  }
  if (matches.length > 1) {
    fail(nameKey, `Jenis ternak "${name}" ambigu; gunakan kode.`);
  }
  return matches[0];
}

function resolveBreed(
  row: RawCsvRow,
  speciesCode: string,
  lookups: ImportLookups,
): { code: string | null; name: string | null } {
  const code = cell(row, "kode_ras").toUpperCase();
  const name = cell(row, "ras");
  const list = lookups.breeds.filter(
    (breed) => breed.speciesCode.toUpperCase() === speciesCode.toUpperCase(),
  );

  if (code) {
    const match = list.find(
      (breed) => (breed.code ?? "").toUpperCase() === code,
    );
    if (!match || !match.code) {
      fail("kode_ras", `Ras dengan kode "${code}" tidak ditemukan.`);
    }
    return { code: match.code, name: match.name };
  }

  if (!name) return { code: null, name: null };

  const matches = list.filter(
    (breed) => breed.name.toLowerCase() === name.toLowerCase(),
  );
  if (matches.length === 0) {
    fail("ras", `Ras "${name}" tidak ditemukan untuk jenis ternak ini.`);
  }
  if (matches.length > 1) {
    fail("ras", `Ras "${name}" ambigu; gunakan kode ras.`);
  }
  return { code: matches[0].code, name: matches[0].name };
}

function resolveCategory(
  row: RawCsvRow,
  key: string,
  label: string,
  existing: CategoryLookup[],
): string {
  const name = cell(row, key);
  if (!name) fail(key, `${label} wajib diisi.`);
  const matches = existing.filter(
    (category) => category.name.toLowerCase() === name.toLowerCase(),
  );
  if (matches.length === 0) {
    fail(key, `${label} "${name}" tidak ditemukan.`);
  }
  if (matches.length > 1) {
    fail(key, `${label} "${name}" ambigu; gunakan nama yang unik.`);
  }
  return matches[0].name;
}

function collect<T>(
  rows: RawCsvRow[],
  mapper: (row: RawCsvRow, rowNumber: number) => T,
): { data: T[]; issues: ImportIssue[] } {
  const data: T[] = [];
  const issues: ImportIssue[] = [];

  rows.forEach((row, index) => {
    const rowNumber = index + 2;
    try {
      data.push(mapper(row, rowNumber));
    } catch (error) {
      if (error instanceof RowError) {
        issues.push({
          row: rowNumber,
          column: error.column,
          message: error.message,
        });
        return;
      }
      throw error;
    }
  });

  return { data, issues };
}

function dedupe<T extends { row: number }>(
  data: T[],
  key: (item: T) => string,
  label: string,
  column: string,
): { data: T[]; issues: ImportIssue[] } {
  const seen = new Map<string, number>();
  const result: T[] = [];
  const issues: ImportIssue[] = [];

  for (const item of data) {
    const value = key(item);
    const firstRow = seen.get(value);
    if (firstRow !== undefined) {
      issues.push({
        row: item.row,
        column,
        message: `${label} duplikat dengan baris ${firstRow}.`,
      });
      continue;
    }
    seen.set(value, item.row);
    result.push(item);
  }

  return { data: result, issues };
}

export function mapSpeciesRows(
  rows: RawCsvRow[],
  lookups: ImportLookups = EMPTY_LOOKUPS,
): MapResult<SpeciesImportRow> {
  const mapped = collect(rows, (row, rowNumber) => ({
    row: rowNumber,
    code: requireCode(row, "kode", "Kode jenis ternak", 20),
    name: requireText(row, "nama", "Nama jenis ternak", 100),
    reproduction_types: parseEnum(
      row,
      "reproduksi",
      "Cara reproduksi",
      REPRODUCTION_LABELS,
      false,
    ),
  }));

  const deduped = dedupe(
    mapped.data,
    (item) => item.code,
    "Kode jenis ternak",
    "kode",
  );

  const skipped = deduped.data.filter((item) =>
    lookups.species.some(
      (entry) => entry.code.toUpperCase() === item.code.toUpperCase(),
    ),
  ).length;

  return {
    data: deduped.data,
    issues: [...mapped.issues, ...deduped.issues],
    skipped,
  };
}

export function mapBreedRows(
  rows: RawCsvRow[],
  lookups: ImportLookups,
): MapResult<BreedImportRow> {
  const mapped = collect(rows, (row, rowNumber) => {
    const species = resolveSpecies(
      row,
      "kode_jenis_ternak",
      "jenis_ternak",
      lookups,
    );
    return {
      row: rowNumber,
      species_code: species.code,
      species_name: species.name,
      code: requireCode(row, "kode", "Kode ras", 20),
      name: requireText(row, "nama", "Nama ras", 100),
    };
  });

  const deduped = dedupe(
    mapped.data,
    (item) => `${item.species_code}::${item.code}`,
    "Ras",
    "kode",
  );

  const skipped = deduped.data.filter((item) =>
    lookups.breeds.some(
      (breed) =>
        breed.speciesCode.toUpperCase() === item.species_code.toUpperCase() &&
        (breed.code ?? "").toUpperCase() === item.code,
    ),
  ).length;

  return {
    data: deduped.data,
    issues: [...mapped.issues, ...deduped.issues],
    skipped,
  };
}

export function mapFeedTypeRows(
  rows: RawCsvRow[],
  lookups: ImportLookups,
): MapResult<FeedTypeImportRow> {
  const mapped = collect(rows, (row, rowNumber) => ({
    row: rowNumber,
    name: requireText(row, "nama", "Nama jenis pakan", 120),
    unit: requireText(row, "satuan", "Satuan", 20),
    minimum_stock: parseNumber(row, "minimum_stok", "Minimum stok"),
    is_active: parseBoolean(row, "status_aktif", "Status aktif", true),
  }));

  const deduped = dedupe(
    mapped.data,
    (item) => item.name.toLowerCase(),
    "Nama jenis pakan",
    "nama",
  );

  const skipped = deduped.data.filter((item) =>
    lookups.feedTypes.some(
      (entry) => entry.name.toLowerCase() === item.name.toLowerCase(),
    ),
  ).length;

  return {
    data: deduped.data,
    issues: [...mapped.issues, ...deduped.issues],
    skipped,
  };
}

function mapCategoryRows(
  rows: RawCsvRow[],
  existing: CategoryLookup[],
): MapResult<CategoryImportRow> {
  const mapped = collect(rows, (row, rowNumber) => ({
    row: rowNumber,
    name: requireText(row, "nama", "Nama kategori", 100),
    is_active: parseBoolean(row, "status_aktif", "Status aktif", true),
  }));

  const deduped = dedupe(
    mapped.data,
    (item) => item.name.toLowerCase(),
    "Nama kategori",
    "nama",
  );

  const skipped = deduped.data.filter((item) =>
    existing.some(
      (entry) => entry.name.toLowerCase() === item.name.toLowerCase(),
    ),
  ).length;

  return {
    data: deduped.data,
    issues: [...mapped.issues, ...deduped.issues],
    skipped,
  };
}

export function mapProductCategoryRows(
  rows: RawCsvRow[],
  lookups: ImportLookups,
): MapResult<CategoryImportRow> {
  return mapCategoryRows(rows, lookups.productCategories);
}

export function mapPurchaseCategoryRows(
  rows: RawCsvRow[],
  lookups: ImportLookups,
): MapResult<CategoryImportRow> {
  return mapCategoryRows(rows, lookups.purchaseCategories);
}

export function mapProductRows(
  rows: RawCsvRow[],
  lookups: ImportLookups,
): MapResult<ProductImportRow> {
  const mapped = collect(rows, (row, rowNumber) => ({
    row: rowNumber,
    category: resolveCategory(
      row,
      "kategori",
      "Kategori produk",
      lookups.productCategories,
    ),
    sku: requireCode(row, "sku", "SKU", 50),
    name: requireText(row, "nama", "Nama produk", 150),
    unit: requireText(row, "satuan", "Satuan", 20),
    selling_price: parseNumber(row, "harga_jual", "Harga jual"),
    is_active: parseBoolean(row, "status_aktif", "Status aktif", true),
  }));

  const deduped = dedupe(
    mapped.data,
    (item) => item.sku,
    "Produk",
    "sku",
  );

  const skipped = deduped.data.filter((item) =>
    lookups.products.some(
      (product) => (product.sku ?? "").toUpperCase() === item.sku,
    ),
  ).length;

  return {
    data: deduped.data,
    issues: [...mapped.issues, ...deduped.issues],
    skipped,
  };
}

export function mapLivestockRows(
  rows: RawCsvRow[],
  lookups: ImportLookups,
): MapResult<LivestockImportRow> {
  const mapped = collect(rows, (row, rowNumber) => {
    const tagCode = requireText(row, "tag_code", "Tag code", 30);
    if (!/^[A-Za-z0-9-]+$/.test(tagCode)) {
      fail(
        "tag_code",
        "Tag code hanya boleh huruf, angka, dan tanda hubung.",
      );
    }
    const species = resolveSpecies(
      row,
      "kode_jenis_ternak",
      "jenis_ternak",
      lookups,
    );
    const breed = resolveBreed(row, species.code, lookups);
    return {
      row: rowNumber,
      tag_code: tagCode,
      species_code: species.code,
      breed_code: breed.code,
      breed_name: breed.name,
      sex: parseEnum(
        row,
        "jenis_kelamin",
        "Jenis kelamin",
        SEX_LABELS,
        true,
      ),
      birth_date: parseDate(row, "tanggal_lahir", "Tanggal lahir", false),
      acquisition_date: parseDate(
        row,
        "tanggal_perolehan",
        "Tanggal perolehan",
        false,
      ),
      acquisition_type: parseEnum(
        row,
        "cara_perolehan",
        "Cara perolehan",
        ACQUISITION_LABELS,
        false,
      ),
      status:
        parseEnum(
          row,
          "status",
          "Status ternak",
          LIVESTOCK_STATUS_LABELS,
          false,
        ) ?? "active",
      mother_tag: optionalText(row, "induk_betina", 30),
      father_tag: optionalText(row, "induk_jantan", 30),
      notes: optionalText(row, "catatan", 5000),
    };
  });

  const deduped = dedupe(
    mapped.data,
    (item) => item.tag_code.toUpperCase(),
    "Tag code",
    "tag_code",
  );

  const issues = [...mapped.issues, ...deduped.issues];
  const tagCanonical = new Map<string, string>();
  const tagSex = new Map<string, string>();

  for (const animal of lookups.livestock) {
    const key = animal.tag_code.toUpperCase();
    tagCanonical.set(key, animal.tag_code);
    tagSex.set(key, animal.sex);
  }
  for (const animal of deduped.data) {
    const key = animal.tag_code.toUpperCase();
    tagCanonical.set(key, animal.tag_code);
    tagSex.set(key, animal.sex);
  }

  for (const animal of deduped.data) {
    if (animal.mother_tag) {
      const canonical = tagCanonical.get(animal.mother_tag.toUpperCase());
      if (canonical) animal.mother_tag = canonical;
    }
    if (animal.father_tag) {
      const canonical = tagCanonical.get(animal.father_tag.toUpperCase());
      if (canonical) animal.father_tag = canonical;
    }

    const parentChecks = [
      {
        tag: animal.mother_tag,
        role: "Induk betina",
        expected: "female",
        column: "induk_betina",
      },
      {
        tag: animal.father_tag,
        role: "Induk jantan",
        expected: "male",
        column: "induk_jantan",
      },
    ] as const;

    for (const check of parentChecks) {
      if (!check.tag) continue;
      const key = check.tag.toUpperCase();

      if (key === animal.tag_code.toUpperCase()) {
        issues.push({
          row: animal.row,
          column: check.column,
          message: `${check.role} tidak boleh sama dengan ternak itu sendiri.`,
        });
        continue;
      }

      const sex = tagSex.get(key);
      if (!sex) {
        issues.push({
          row: animal.row,
          column: check.column,
          message: `${check.role} "${check.tag}" tidak ditemukan. Sertakan induk di file yang sama atau import terlebih dahulu.`,
        });
        continue;
      }

      if (sex !== check.expected) {
        issues.push({
          row: animal.row,
          column: check.column,
          message: `${check.role} "${check.tag}" harus berjenis kelamin ${
            check.expected === "female" ? "betina" : "jantan"
          }.`,
        });
      }
    }
  }

  const skipped = deduped.data.filter((item) =>
    lookups.livestock.some(
      (entry) =>
        entry.tag_code.toUpperCase() === item.tag_code.toUpperCase(),
    ),
  ).length;

  return { data: deduped.data, issues, skipped };
}

export function mapBatchRows(
  rows: RawCsvRow[],
  lookups: ImportLookups,
): MapResult<BatchImportRow> {
  const mapped = collect(rows, (row, rowNumber) => {
    const batchCode = requireText(row, "kode_batch", "Kode batch", 30);
    if (!/^[A-Za-z0-9-]+$/.test(batchCode)) {
      fail(
        "kode_batch",
        "Kode batch hanya boleh huruf, angka, dan tanda hubung.",
      );
    }
    const species = resolveSpecies(
      row,
      "kode_jenis_ternak",
      "jenis_ternak",
      lookups,
    );
    const breed = resolveBreed(row, species.code, lookups);
    return {
      row: rowNumber,
      batch_code: batchCode,
      species_code: species.code,
      breed_code: breed.code,
      breed_name: breed.name,
      quantity: parseInteger(row, "jumlah", "Jumlah"),
      acquisition_date: parseDate(
        row,
        "tanggal_perolehan",
        "Tanggal perolehan",
        true,
      ),
      acquisition_type: parseEnum(
        row,
        "cara_perolehan",
        "Cara perolehan",
        ACQUISITION_LABELS,
        true,
      ),
      status:
        parseEnum(
          row,
          "status",
          "Status batch",
          LIVESTOCK_STATUS_LABELS,
          false,
        ) ?? "active",
      notes: optionalText(row, "catatan", 5000),
    };
  });

  const deduped = dedupe(
    mapped.data,
    (item) => item.batch_code.toUpperCase(),
    "Kode batch",
    "kode_batch",
  );

  const skipped = deduped.data.filter((item) =>
    lookups.batches.some(
      (entry) =>
        entry.batch_code.toUpperCase() === item.batch_code.toUpperCase(),
    ),
  ).length;

  return {
    data: deduped.data,
    issues: [...mapped.issues, ...deduped.issues],
    skipped,
  };
}

export function summarize(
  rows: RawCsvRow[],
  result: MapResult<unknown>,
): ValidationSummary {
  return {
    total: rows.length,
    valid: result.data.length,
    skipped: result.skipped,
    issues: result.issues,
  };
}
