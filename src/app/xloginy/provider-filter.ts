export type ProviderFilter = "" | "airalo" | "esimhub";

export function parseProviderParam(search: string): ProviderFilter {
  const value = new URLSearchParams(search).get("provider");
  return value === "airalo" || value === "esimhub" ? value : "";
}

export function purchasesQuery(input: {
  purchasesPage: number;
  usersPage: number;
  otpPage: number;
  month: string;
  search: string;
  customer: string;
  provider: ProviderFilter;
}) {
  const params = new URLSearchParams({
    purchasesPage: String(input.purchasesPage),
    purchasesPageSize: "10",
    usersPage: String(input.usersPage),
    usersPageSize: "10",
    otpPage: String(input.otpPage),
    otpPageSize: "10",
  });
  if (input.month) params.set("month", input.month);
  if (input.search) params.set("q", input.search);
  if (input.customer) params.set("userEmail", input.customer);
  if (input.provider) params.set("provider", input.provider);
  return params;
}
