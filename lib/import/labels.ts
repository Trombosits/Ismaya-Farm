export function normalizeLabel(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

export const SEX_LABELS: Record<string, "male" | "female"> = {
  jantan: "male",
  male: "male",
  "laki laki": "male",
  betina: "female",
  female: "female",
  perempuan: "female",
};

export const REPRODUCTION_LABELS: Record<
  string,
  "LAY_EGG" | "GIVE_BIRTH"
> = {
  bertelur: "LAY_EGG",
  "lay egg": "LAY_EGG",
  melahirkan: "GIVE_BIRTH",
  "give birth": "GIVE_BIRTH",
};

export const ACTIVE_LABELS: Record<string, boolean> = {
  aktif: true,
  active: true,
  true: true,
  "1": true,
  ya: true,
  nonaktif: false,
  inactive: false,
  false: false,
  "0": false,
  tidak: false,
};

export const ACQUISITION_LABELS: Record<
  string,
  "born" | "purchased" | "gift"
> = {
  "lahir di peternakan": "born",
  lahir: "born",
  born: "born",
  pembelian: "purchased",
  purchased: "purchased",
  hibah: "gift",
  gift: "gift",
};

export const LIVESTOCK_STATUS_LABELS: Record<
  string,
  "active" | "sold" | "dead" | "transferred"
> = {
  aktif: "active",
  active: "active",
  dijual: "sold",
  sold: "sold",
  mati: "dead",
  dead: "dead",
  dipindahkan: "transferred",
  transferred: "transferred",
};
