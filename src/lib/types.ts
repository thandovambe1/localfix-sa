export type CustomerStatus = "active" | "blocked";

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  status: CustomerStatus;
  createdAt: string; // ISO
}

export interface CustomersResponse {
  customers: Customer[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface CustomerQuery {
  q?: string;
  status?: CustomerStatus | "";
  page?: number;
}
