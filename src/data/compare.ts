import { data, getHospital, getPackage, getTreatment, meta } from "./index";
import type { Hospital, Package, Treatment } from "./schema";

export interface CompareColumn {
  pkg: Package;
  hospital: Hospital;
  treatment: Treatment;
}

/**
 * Resolves two package ids into compare columns. Values are the data objects
 * themselves (no copies), so the Compare page always matches the data file.
 * Unknown ids fall back to the demo pair in meta.demo.comparePackageIds.
 */
export function resolveComparison(a?: string, b?: string): [CompareColumn, CompareColumn] {
  const [defA, defB] = meta.demo.comparePackageIds;
  const pa = ((a && getPackage(a)) || getPackage(defA) || data.packages[0])!;
  let pb = ((b && getPackage(b)) || getPackage(defB) || data.packages[1])!;
  if (pb.id === pa.id) pb = data.packages.find((p) => p.id !== pa.id) ?? pb;
  return [toColumn(pa), toColumn(pb)];
}

function toColumn(pkg: Package): CompareColumn {
  const hospital = getHospital(pkg.hospitalId);
  const treatment = getTreatment(pkg.treatmentId);
  if (!hospital || !treatment) throw new Error(`Package ${pkg.id} points to a missing hospital or treatment`);
  return { pkg, hospital, treatment };
}

/** Cheapest package price for a treatment, or undefined when it has none. */
export function lowestPrice(treatmentId: string): number | undefined {
  const prices = data.packages.filter((p) => p.treatmentId === treatmentId).map((p) => p.priceUSD);
  return prices.length ? Math.min(...prices) : undefined;
}
