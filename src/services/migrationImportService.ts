import api from "./api";

export const migrationTypes = [
  { value: "customers", label: "Customers", sheets: "customers" },
  { value: "categories", label: "Product categories", sheets: "categories" },
  { value: "brands", label: "Brands", sheets: "brands" },
  { value: "warehouses", label: "Warehouses / store locations", sheets: "store_locations" },
  { value: "products", label: "Products", sheets: "products and variants" },
  { value: "variants", label: "Variants", sheets: "variants" },
  { value: "attributes", label: "Variant attributes", sheets: "variants" },
  { value: "sales_orders", label: "Sales orders and order items", sheets: "sales_orders and order_items (100K)" },
  { value: "inventory", label: "Inventory levels", sheets: "variants, store_locations and inventory_levels" },
] as const;

export type MigrationType = (typeof migrationTypes)[number]["value"];
export interface MigrationRun {
  name: string;
  status: string;
  import_type: string;
  result?: string | null;
  error_message?: string | null;
}

export async function startImport(file: File, importType: MigrationType, onProgress?: (percent: number) => void) {
  const data = new FormData();
  data.append("file", file);
  data.append("import_type", importType);
  const response = await api.post<MigrationRun>("/api/migrations/imports", data, {
    timeout: 900000, headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (event) => { if (event.total) onProgress?.(Math.round((event.loaded * 100) / event.total)); },
  });
  return response.data;
}

export async function getImportStatus(name: string) {
  const response = await api.get<MigrationRun>("/api/migrations/imports/" + encodeURIComponent(name));
  return response.data;
}


