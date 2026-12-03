import { nextId, type PlannerData, type Product, type StepDetails } from "./routines";

export function storeProduct(data: PlannerData, details: Omit<Product, "id">, existingId?: string) {
  const id = existingId ?? nextId(data);
  data.products = [...data.products.filter(item => item.id !== id), { ...details, id }];
  return id;
}

export function removeProduct(data: PlannerData, id: string) {
  data.products = data.products.filter(item => item.id !== id);
}

export function fromProduct(product: Product, note: string): StepDetails {
  return { name: product.name, brand: product.brand, type: product.type, note };
}
